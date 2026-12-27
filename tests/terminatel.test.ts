import { readFileSync } from "node:fs";
import { NodeIO, getBounds, type Node } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { beforeAll, describe, expect, it } from "vitest";
import { findEntry } from "../src/demo/catalog";
import { terminatelProfile } from "../src/minitel/profiles";
import { furniture } from "../src/scene/furniture";
import { terminalLayout } from "../src/world/terminalView";

// The museum's own Terminatel 255 (tools/prepare_terminatel.mjs) : the GLB on
// disk must match what the profile and the catalogue say about it.

const file = "public/models/terminatel-255.glb";
let nodes: Map<string, Node>;
let bounds: ReturnType<typeof getBounds>;

beforeAll(async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const document = await io.readBinary(new Uint8Array(readFileSync(file)));
  nodes = new Map(document.getRoot().listNodes().map((node) => [node.getName(), node]));
  bounds = getBounds(document.getRoot().listScenes()[0]);
});

describe("Terminatel 255", () => {
  it("est le modèle de l'entrée du catalogue, léger et sans texture", () => {
    expect(findEntry("terminatel-255").file).toContain("models/terminatel-255.glb");
    expect(findEntry("terminatel-255").profile).toBe(terminatelProfile);
    expect(readFileSync(file).byteLength).toBeLessThan(600_000);
  });

  it("a 74 touches : lettres, chiffres et fonctions Vidéotex agissent, le téléphone non", () => {
    const keys = [...nodes.values()].filter((node) => node.getName().startsWith("Key_"));
    expect(keys).toHaveLength(74);
    const sent = keys.map((node) => node.getExtras().key as string);
    expect(sent.every((key) => typeof key === "string")).toBe(true);
    const active = sent.filter(Boolean);
    expect(new Set(active).size).toBe(active.length);
    for (const key of [
      ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*#,.';-:? ",
      ...["Sommaire", "Guide", "Annulation", "Correction", "Retour", "Suite", "Repetition", "Envoi", "ConnexionFin", "Enter"],
    ])
      expect(active, `touche ${key}`).toContain(key);
    expect(nodes.get("Key_Bis")?.getExtras().key).toBe("");
  });

  it("a son écran là où le profil l'annonce", () => {
    const screen = nodes.get("Minitel_Screen");
    expect(screen).toBeDefined();
    const { min, max } = getBounds(screen!);
    terminatelProfile.screenCenter!.forEach((c, i) => expect((min[i] + max[i]) / 2).toBeCloseTo(c, 2));
    // UV beyond 0-1 on the rim, kept dark by the shader : the image does not touch the frame.
    expect(screen!.getMesh()!.listPrimitives()[0].getAttribute("TEXCOORD_0")).toBeTruthy();
  });

  it("laisse la caméra s'approcher autant qu'avec le Minitel 1, dans les deux modes", () => {
    // Share of the view's height taken by the screen at full zoom (fov 40 degrees).
    const share = (height: number, distance: number) => height / (2 * distance * Math.tan((20 * Math.PI) / 180));
    const { min, max } = getBounds(nodes.get("Minitel_Screen")!);
    expect(share(max[1] - min[1], terminatelProfile.minDistance!)).toBeGreaterThan(0.7);
    expect(terminalLayout(findEntry("terminatel-255")).minDistance).toBe(terminatelProfile.minDistance);
    expect(terminalLayout(findEntry("minitel-1")).minDistance).toBeUndefined();
  });

  it("tient sur la table par défaut, posé sur son plateau", () => {
    expect(Math.abs(bounds.min[1])).toBeLessThan(0.01);
    const { offsetZ } = furniture[0];
    // Table a tiroir : 59 x 60 cm, 8 units per metre.
    expect(bounds.min[2]).toBeGreaterThan(offsetZ - 2.4);
    expect(bounds.max[2]).toBeLessThan(offsetZ + 2.4);
    expect(bounds.max[0] - bounds.min[0]).toBeLessThan(4.7);
  });
});
