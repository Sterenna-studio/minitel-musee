// Prepare le Terminatel 255 pour le musee : du modele dessine dans 3D Builds
// d'apres les photos de reference (docs/ASSETS.md) a un GLB brut, a compresser
// ensuite avec tools/optimize_glb.mjs.
//
// La source est locale (sources/06_MODEL/terminatel-255/) : `project/`, les
// pieces du modele, et `built.json`, ses maillages assembles, ecrits par
// l'outil de 3D Builds (option --built : positions, normales et indices de
// chaque piece, sa couleur, sa place).
//
// Usage :
//   node tools/prepare_terminatel.mjs sources/06_MODEL/terminatel-255/built.json brut.glb
//   node tools/optimize_glb.mjs brut.glb public/models/terminatel-255.glb
//
// Ce que fait le script :
//   - passe du repere CAO (mm, z en haut, face avant vers -y) a celui du musee
//     (1 m = 8 unites, y en haut, face avant vers +z, base a y = 0) ;
//   - separe les 73 touches moulees en une piece et la touche Envoi : un noeud
//     Key_* par touche, sa legende comprise, avec un extra `key` (vide pour
//     les touches sans role dans le site : telephone, fleches, Ctrl...) ;
//   - remplace la vitre par Minitel_Screen : la meme calotte spherique, avec
//     des UV planes pour l'image du terminal ;
//   - ne garde que le dessus des marbrures et des textes, pellicules de 0,1 mm ;
//   - met les couleurs dans les sommets : ni texture ni image, un materiau.
import { Document, NodeIO } from "@gltf-transform/core";
import { readFileSync } from "node:fs";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("usage : node tools/prepare_terminatel.mjs <built.json> <sortie.glb>");
  process.exit(1);
}

/** Unites du musee par millimetre. */
const UNIT = 0.008;
/** Avance (mm) : l'ensemble, long de 48 cm, est centre sur les tables (src/scene/furniture.ts). */
const FORWARD = 134;
/** Les pellicules sont relevees d'autant (mm) : pas de scintillement de loin. */
const LIFT = 0.12;

// --- Touches : centre dans le repere du clavier (mm), nom, role --------------
const row = (y, x0, step, keys) => keys.map((key, i) => [x0 + i * step, y, key]);
const SIGNS = { " ": "Espace", ",": "Virgule", ".": "Point", "'": "Apostrophe", ";": "Point_virgule", "-": "Tiret", ":": "Deux_points", "?": "Interrogation", "*": "Etoile", "#": "Diese" };
const typed = (keys) => keys.map(([x, y, key]) => [x, y, SIGNS[key] ?? key, key]);
const KEYS = [
  ...typed([
    ...row(73.9, -69.47, 15.985, [",", ".", "'", ";", "-", ":", "?"]),
    ...row(59.5, -93.51, 15.985, [..."AZERTYUIOP"]),
    ...row(45.4, -89.62, 15.985, [..."QSDFGHJKLM"]),
    ...row(31.2, -81.83, 15.985, [..."WXCVBN"]),
    ...row(59.5, 75.66, 15.4, ["1", "2", "3"]),
    ...row(45.4, 75.66, 15.4, ["4", "5", "6"]),
    ...row(31.2, 75.66, 15.4, ["7", "8", "9"]),
    ...row(16.9, 75.66, 15.4, ["*", "0", "#"]),
    [-41.8, 16.9, " "],
    [-41.29, 104.7, "Sommaire"],
    [-17.2, 104.7, "Annulation"],
    [6.89, 104.7, "Retour"],
    [30.98, 104.7, "Repetition"],
    [-41.74, 90.8, "Guide"],
    [-17.65, 90.8, "Correction"],
    [6.44, 90.8, "Suite"],
    [-101.52, 90.8, "ConnexionFin"],
  ]),
  [50.47, 16.9, "Entree", "Enter"],
  // Sans role dans le site.
  [-85.45, 73.9, "Esc", ""],
  [-105.83, 45.4, "Ctrl", ""],
  [-98.04, 31.2, "Majuscule_gauche", ""],
  [15.62, 31.2, "Majuscule_droite", ""],
  [-105.92, 16.9, "Fleche_haut", ""],
  [-89.94, 16.9, "Fleche_bas", ""],
  [6.56, 16.9, "Fleche_gauche", ""],
  [22.55, 16.9, "Fleche_droite", ""],
  [-61.18, 90.8, "Fnct", ""],
  [58.91, 104.7, "Ecran", ""],
  [75.39, 104.7, "Secret", ""],
  [75.85, 90.8, "Page", ""],
  [91.51, 90.8, "Bis", ""],
  [107.18, 90.8, "Prise", ""],
  [102.53, 104.7, "Haut_parleur", ""],
  [75.66, 73.9, "Volume_plus", ""],
  [91.06, 73.9, "Volume_moins", ""],
  [106.46, 73.9, "Mem", ""],
];

// --- Pellicules : direction du dessus de chaque dessin ------------------------
const unit = (v) => v.map((c) => c / Math.hypot(...v));
const UP = [0, 0, 1];
const FILMS = {
  veines_facade: [0, -1, 0],
  veines_cote: [1, 0, 0],
  veines_dessus: UP,
  veines_panhaut: unit([0, 0.5892, 0.808]),
  veines_encoche: UP,
  veines_bas: unit([0, -0.4234, 0.9059]),
  veines_droite: unit([-0.8944, -0.4472, 0]),
  veines_pont: UP,
  veines_comb: UP,
  nom: [0, -1, 0],
  logo: [0, -1, 0],
  textes: unit([0, 34, -48]),
  marquages: UP,
  caracteres: UP,
  mot: UP,
};

// --- Lecture ------------------------------------------------------------------
const built = JSON.parse(readFileSync(input, "utf8"));
if (built.up !== "z") throw new Error(`axe vertical inattendu : ${built.up}`);
const buffer = (text, Type) => {
  const bytes = Uint8Array.from(Buffer.from(text, "base64"));
  return new Type(bytes.buffer);
};
const shapes = new Map(
  Object.entries(built.shapes).map(([id, shape]) => [
    id,
    { faces: shape.faces, positions: buffer(shape.positions, Float32Array), normals: buffer(shape.normals, Float32Array), indices: buffer(shape.indices, Uint32Array) },
  ]),
);
const bodies = new Map(built.bodies.map((body) => [body.id.replace(/^main\.asm#/, ""), body]));
const body = (name) => {
  const found = bodies.get(name);
  if (!found) throw new Error(`piece absente de ${input} : ${name}`);
  return found;
};

// Matrices 4x4 rigides, rangees par colonnes.
const rotate = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
const apply = (m, p) => rotate(m, p).map((c, i) => c + m[12 + i]);
const unrotate = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
const unapply = (m, p) => unrotate(m, p.map((c, i) => c - m[12 + i]));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const linear = (hex) =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });

/**
 * Les noirs, releves sur des photos de studio, se perdraient dans la lumiere
 * basse du musee et y tourneraient au brun : ils sont eclaircis et refroidis.
 * Les autres couleurs restent telles quelles.
 */
const BLACKS = [1.3, 1.7, 2.6];
const HOLLOW = [0.004, 0.004, 0.004];
const colorOf = (hex) => {
  const rgb = linear(hex);
  return Math.max(...rgb) < 0.03 ? rgb.map((c, i) => c * BLACKS[i]) : rgb;
};

/** Triangles d'une piece, dans le repere `frame` (mm) : { p, n, color, feature }. */
function triangles(name, frame, skip = []) {
  const b = body(name);
  const shape = shapes.get(b.shape);
  const color = colorOf(b.color);
  const result = [];
  shape.faces.forEach((face, f) => {
    const features = b.faces[f]?.features ?? [];
    if (features.length && features.every((feature) => skip.includes(feature))) return;
    const out = FILMS[features[0]];
    // L'interieur, vu par les grilles, reste noir : une des lampes du musee ne porte pas d'ombre.
    const paint = features.includes("creux") ? HOLLOW : color;
    for (let t = face.first; t < face.first + face.count; t++) {
      const corners = [0, 1, 2].map((k) => {
        const i = shape.indices[t * 3 + k] * 3;
        return { p: [...shape.positions.subarray(i, i + 3)], n: [...shape.normals.subarray(i, i + 3)] };
      });
      if (out) {
        if (dot(corners[0].n, out) < 0.99) continue;
        for (const c of corners) c.p = c.p.map((v, i) => v + out[i] * LIFT);
      }
      result.push({
        p: corners.map((c) => unapply(frame, apply(b.matrix, c.p))),
        n: corners.map((c) => unrotate(frame, rotate(b.matrix, c.n))),
        color: paint,
      });
    }
  });
  return result;
}

// --- Ecriture -----------------------------------------------------------------
const document = new Document();
document.createBuffer();
const scene = document.createScene("Terminatel_255");
const plastic = document.createMaterial("Plastique").setRoughnessFactor(0.6).setMetallicFactor(0);
const glass = document.createMaterial("Ecran").setBaseColorFactor([...linear("#74806f"), 1]).setRoughnessFactor(0.3).setMetallicFactor(0);

/** (x, y, z) de la CAO -> (x, z, -y) du musee. */
const swap = ([x, y, z]) => [x, z, -y];
const accessor = (type, values, Type = Float32Array) => document.createAccessor().setType(type).setArray(new Type(values));

function meshNode(name, tris, parent, extras) {
  const seen = new Map();
  const positions = [], normals = [], colors = [], indices = [];
  for (const tri of tris)
    for (let k = 0; k < 3; k++) {
      const p = swap(tri.p[k]).map((c) => c * UNIT), n = swap(tri.n[k]);
      const id = [...p.map((c) => Math.round(c * 1e5)), ...n.map((c) => Math.round(c * 500)), ...tri.color].join();
      let index = seen.get(id);
      if (index === undefined) {
        index = seen.size;
        seen.set(id, index);
        positions.push(...p);
        normals.push(...n);
        colors.push(...tri.color);
      }
      indices.push(index);
    }
  const primitive = document
    .createPrimitive()
    .setMaterial(plastic)
    .setAttribute("POSITION", accessor("VEC3", positions))
    .setAttribute("NORMAL", accessor("VEC3", normals))
    .setAttribute("COLOR_0", accessor("VEC3", colors))
    .setIndices(accessor("SCALAR", indices, Uint32Array));
  const node = document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive));
  if (extras) node.setExtras(extras);
  parent.addChild(node);
  return tris.length;
}

/** Un groupe incline comme l'ecran ou le clavier : ses pieces restent droites dans son repere. */
function group(name, frame) {
  // Les deux inclinaisons sont des rotations autour de x, axe commun aux deux reperes.
  const angle = Math.atan2(frame[6], frame[5]);
  const flat = [1, 0, 0, 0, 0, Math.cos(angle), Math.sin(angle), 0, 0, -Math.sin(angle), Math.cos(angle)];
  flat.forEach((c, i) => {
    if (Math.abs(c - frame[i]) > 1e-6) throw new Error(`${name} : inclinaison inattendue`);
  });
  const [x, y, z] = swap([frame[12], frame[13] - FORWARD, frame[14]]);
  const node = document.createNode(name).setTranslation([x * UNIT, y * UNIT, z * UNIT]).setRotation([Math.sin(angle / 2), 0, 0, Math.cos(angle / 2)]);
  scene.addChild(node);
  return node;
}

const count = {};

// Moniteur.
const monitorFrame = body("ecran.coque").matrix;
const monitor = group("Ecran", monitorFrame);
count.coque = meshNode(
  "Coque",
  [...bodies.keys()].filter((name) => name.startsWith("ecran.") && name !== "ecran.vitre").flatMap((name) => triangles(name, monitorFrame)),
  monitor,
);

// Vitre : calotte de vitre.part (rayon 400 mm, sommet a 21 mm de la facade),
// plus grande que l'ouverture pour rejoindre l'entonnoir de la facade partout.
// L'image couvre imageWidth x imageHeight ; au-dela, les UV sortent de 0-1 et
// l'ecran reste noir (src/minitel/MinitelScreen.tsx).
{
  const width = 180, height = 136, imageWidth = 174, imageHeight = 128.5, centerZ = 98.8, front = 21, radius = 400, nx = 48, ny = 36;
  const positions = [], normals = [], uvs = [], indices = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      const x = (u - 0.5) * width, z = (0.5 - v) * height;
      const depth = Math.sqrt(radius ** 2 - x ** 2 - z ** 2);
      positions.push(...swap([x, front + radius - depth, centerZ + z]).map((c) => c * UNIT));
      normals.push(...swap([x / radius, -depth / radius, z / radius]));
      uvs.push(x / imageWidth + 0.5, 0.5 - z / imageHeight); // v = 0 en haut : l'image du terminal n'est pas retournee (flipY = false).
      if (i < nx && j < ny) {
        const a = j * (nx + 1) + i, b = a + nx + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  const primitive = document
    .createPrimitive()
    .setMaterial(glass)
    .setAttribute("POSITION", accessor("VEC3", positions))
    .setAttribute("NORMAL", accessor("VEC3", normals))
    .setAttribute("TEXCOORD_0", accessor("VEC2", uvs))
    .setIndices(accessor("SCALAR", indices, Uint16Array));
  monitor.addChild(document.createNode("Minitel_Screen").setMesh(document.createMesh("Minitel_Screen").addPrimitive(primitive)));
}

// Clavier et combine.
const deckFrame = body("clavier.dessous").matrix;
const deck = group("Clavier", deckFrame);
const inDeck = (names) => names.flatMap((name) => triangles(name, deckFrame));
count.clavier = meshNode(
  "Clavier_coque",
  inDeck(["dessous", "dessus", "inscriptions", "veines_or_clavier", "veines_gris_clavier", "veines_orange_clavier", "patins[0]", "patins[1]", "patins[2]", "patins[3]"].map((n) => `clavier.${n}`)),
  deck,
);
count.combine = meshNode("Combine", inDeck(["clavier.combine", "clavier.veines_or_combine"]), deck);

// Touches : chaque triangle va a la touche dont le centre est le plus proche,
// en comptant depuis le bord des touches larges et de la barre d'espace.
{
  const envoi = apply(body("clavier.touche_envoi").matrix, [0, 0, 0]);
  const [ex, ey] = unapply(deckFrame, envoi);
  const keys = [...KEYS, [ex, ey, "Envoi", "Envoi"]].map(([x, y, name, key]) => {
    const half = name === "Espace" ? 38.3 : key.length > 1 || name === "Haut_parleur" ? 9.7 : 6.4;
    return { x, y, name, key, half, tris: [] };
  });
  const tris = [
    ...triangles("clavier.touches", deckFrame, ["pieds", "nappe"]),
    ...inDeck(["clavier.touche_envoi", "clavier.caracteres", "clavier.mot_envoi"]),
  ];
  for (const tri of tris) {
    const cx = (tri.p[0][0] + tri.p[1][0] + tri.p[2][0]) / 3, cy = (tri.p[0][1] + tri.p[1][1] + tri.p[2][1]) / 3;
    const key = keys.find((k) => Math.abs(cx - k.x) <= k.half + 0.1 && Math.abs(cy - k.y) <= 5.4);
    if (!key) throw new Error(`triangle hors des touches : ${cx.toFixed(1)}, ${cy.toFixed(1)}`);
    key.tris.push(tri);
  }
  count.touches = 0;
  for (const { name, key, tris: own } of keys) {
    if (own.length < 40) throw new Error(`touche vide : ${name}`);
    count.touches += meshNode(`Key_${name}`, own, deck, { key });
  }
  count.nombre = keys.length;
}

const asset = document.getRoot().getAsset();
asset.generator = "minitel-musee tools/prepare_terminatel.mjs";
asset.copyright =
  "Terminatel 255 by Musee Minitel (Sterenna), https://github.com/Sterenna-studio/minitel-musee, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)";
await new NodeIO().write(output, document);

// --- Mesures, pour src/minitel/profiles.ts --------------------------------------
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
const place = (node, p) => {
  const m = node.getWorldMatrix();
  return apply(m, p);
};
const bounds = (node, lo, hi) => {
  const position = node.getMesh().listPrimitives()[0].getAttribute("POSITION"), v = [];
  for (let i = 0; i < position.getCount(); i++)
    place(node, position.getElement(i, v)).forEach((c, k) => {
      lo[k] = Math.min(lo[k], c);
      hi[k] = Math.max(hi[k], c);
    });
};
const round = (values) => values.map((v) => Number(v.toFixed(3)));
for (const node of document.getRoot().listNodes()) {
  if (!node.getMesh()) continue;
  bounds(node, min, max);
  if (node.getName().startsWith("Key_")) continue;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  bounds(node, lo, hi);
  console.log(node.getName().padEnd(16), round(lo), round(hi), "centre", round(lo.map((c, k) => (c + hi[k]) / 2)));
}
console.log("ensemble".padEnd(16), round(min), round(max));
console.log("triangles", count);
