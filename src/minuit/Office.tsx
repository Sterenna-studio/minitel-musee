import night from "./paris-nuit.webp";
import morning from "./paris-aube.webp";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { CanvasTexture, TextureLoader, type Mesh, SRGBColorSpace, Vector3, type Group } from "three";
import { Minitel } from "../minitel/Minitel";
import { findEntry } from "../demo/catalog";
import { useReducedMotion } from "../hooks/useReducedMotion";
import type { Vec3 } from "../minitel/types";

export const places = ["desk", "lamp", "drawer", "phone", "tape", "clock", "terminal", "window"] as const;
export type Place = (typeof places)[number];
const views: Record<Place, [Vec3, Vec3]> = {
  window: [
    [0, 3.55, 2.4],
    [0, 3.48, -4],
  ],
  desk: [
    [1.6, 4.2, 9.1],
    [0, 1.32, 0],
  ],
  lamp: [
    [-3.4, 3.8, 3],
    [-3.5, 0.4, 0.1],
  ],
  drawer: [
    [2.9, 1.52, 5.25],
    [2.9, -0.54, 2.52],
  ],
  phone: [
    [-1.85, 3.3, 3],
    [-2.15, 0.22, 1.1],
  ],
  tape: [
    [2.4, 3.5, 2.7],
    [2.45, 0.22, 0.85],
  ],
  clock: [
    [3.9, 1.6, 2.3],
    [3.6, 0.9, -0.92],
  ],
  terminal: [
    [0, 1.75, 4.5],
    [0, 1.12, 0.7],
  ],
};
function Camera({ place, lean }: { place: Place; lean: number }) {
  const { camera, size, invalidate } = useThree();
  const reduced = useReducedMotion();
  const aim = useRef(new Vector3(0, 1, 0));
  useEffect(() => invalidate(), [invalidate, place, lean]);
  useFrame((_, dt) => {
    const [eye, target] = views[place];
    const center = new Vector3(...target);
    const dest = new Vector3(...eye)
      .sub(center)
      .multiplyScalar(Math.max(1, ((place === "desk" ? 1.5 : 0.85) * size.height) / size.width))
      .add(center);
    if (place === "window") dest.x += lean * 1.65;
    const factor = reduced ? 1 : 1 - Math.exp(-7 * Math.min(dt, 0.1));
    camera.position.lerp(dest, factor);
    aim.current.lerp(center, factor);
    camera.lookAt(aim.current);
    if (camera.position.distanceTo(dest) + aim.current.distanceTo(center) > 0.001) invalidate();
  });
  return null;
}
function Box({
  at,
  size,
  color,
  light = false,
  map,
}: {
  at: Vec3;
  size: Vec3;
  color: string;
  light?: boolean;
  map?: CanvasTexture;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      {light ? <meshBasicMaterial color={color} map={map} /> : <meshStandardMaterial color={color} map={map} />}
    </mesh>
  );
}
function Disc({ at, r, h, color }: { at: Vec3; r: number; h: number; color: string }) {
  return (
    <mesh position={at}>
      <cylinderGeometry args={[r, r, h, 40]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const ink = "#24252a",
  ivory = "#e7d6b3",
  brass = "#c88c45";
function texture(draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  draw(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}
function Paris({ dawn }: { dawn: boolean }) {
  const map = useLoader(TextureLoader, dawn ? morning : night);
  const city = useRef<Mesh>(null);
  // Keep the edge of the backdrop outside the opening even at oblique angles.
  useFrame(({ camera }) => {
    if (!city.current) return;
    const k = 5 / (camera.position.z + 4);
    const w = Math.max(13, 9 * (1 + k));
    city.current.scale.set(w, w / 1.5, 1);
    city.current.position.set(-camera.position.x * k * 0.22, 3.2 + (3.5 - camera.position.y) * k * 0.65, -9);
  });
  return (
    <mesh ref={city} position={[0, 3.2, -9]}>
      <planeGeometry />
      <meshBasicMaterial map={map} map-colorSpace={SRGBColorSpace} toneMapped={false} />
    </mesh>
  );
}
function glass(c: CanvasRenderingContext2D) {
  for (let i = 1; i < 440; i++) {
    const x = (i * 127.31) % 1024,
      y = (i * i * 83.97) % 512,
      r = 0.55 + (i % 11) ** 2 * 0.022;
    c.fillStyle = "#09183055";
    c.beginPath();
    c.ellipse(x, y, r, r * 1.35, 0, 0, 7);
    c.fill();
    c.fillStyle = "#e0f6ff99";
    c.beginPath();
    c.arc(x - r * 0.28, y - r * 0.46, r * 0.36, 0, 7);
    c.fill();
  }
  c.save();
  c.translate(300, 340);
  c.rotate(-0.07);
  c.font = "italic 32px Georgia";
  c.shadowBlur = 6;
  c.shadowColor = "#000";
  c.fillStyle = "#efffffaa";
  c.fillText("31 · XII · 84", 0, 0);
  c.fillText("23 : 47", 32, 38);
  c.restore();
}
function wood(c: CanvasRenderingContext2D) {
  c.fillStyle = "#955335";
  c.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 1500; i++) {
    c.strokeStyle = i % 3 ? "#361f161f" : "#ffbe7828";
    c.beginPath();
    for (let x = 0; x <= 1024; x += 16) c.lineTo(x, i * 0.35 + Math.sin(x * 0.012 + i * 0.1) * 2);
    c.stroke();
  }
}
function Rain() {
  const ref = useRef<Group>(null);
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      if (ref.current) {
        ref.current.position.y -= 0.07;
        if (ref.current.position.y < -0.9) ref.current.position.y = 0;
      }
      invalidate();
    }, 80);
    return () => clearInterval(id);
  }, [invalidate, reduced]);
  return (
    <group ref={ref}>
      {range(28).map((i) => (
        <mesh key={i} position={[-2.9 + ((i * 73) % 59) * 0.1, 2.6 + ((i * 37) % 31) * 0.1, -3.84]} rotation-z={0.14}>
          <boxGeometry args={[0.009, 0.12 + (i % 4) * 0.04, 0.009]} />
          <meshBasicMaterial color="#b4daff" transparent opacity={0.35} />
        </mesh>
      ))}
    </group>
  );
}
type Props = {
  lean: number;
  dawn: boolean;
  place: Place;
  go: (p: Place) => void;
  lit: boolean;
  open: boolean;
  loaded: boolean;
  hour: string;
  lines: string[];
  press: (k: string) => void;
};
export function Office({ lean, dawn, place, go, lit, open, loaded, hour, lines, press }: Props) {
  const terminal = findEntry("minitel-1");
  const [windowMap, grain, keys] = useMemo(
    () => [
      texture(glass),
      texture(wood),
      texture((c) => {
        c.fillStyle = "#ece0bb";
        c.fillRect(0, 0, 1024, 512);
        c.font = "bold 115px monospace";
        c.textAlign = "center";
        for (let i = 0; i < 12; i++) {
          const x = (i % 3) * 340,
            y = Math.floor(i / 3) * 128;
          c.fillStyle = i === 11 ? "#b43d21" : "#292927";
          c.fillRect(x + 12, y + 6, 316, 116);
          c.fillStyle = "#fff4dd";
          c.fillText("123456789*0#"[i], x + 170, y + 103);
        }
      }),
    ],
    [],
  );
  useEffect(
    () => () => {
      windowMap.dispose();
      grain.dispose();
      keys.dispose();
    },
    [windowMap, grain, keys],
  );
  const text = lines.join("\n");
  const screenSource = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#0a191b";
    c.fillRect(0, 0, 640, 480);
    c.fillStyle = "#87ffd1";
    c.fillRect(24, 30, 592, 65);
    c.fillStyle = "#071915";
    c.font = "bold 44px monospace";
    c.fillText("3615  M I N U I T", 44, 78);
    c.fillStyle = "#bdffcc";
    c.font = "bold 32px monospace";
    text.split("\n").forEach((line, i) => c.fillText(line, 30, 170 + i * 58, 580));
    return { kind: "canvas" as const, canvas, revision: 0, accessibleText: text };
  }, [text]);
  const pick = (p: Place) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      go(p);
    },
  });
  return (
    <>
      <Camera place={place} lean={lean} />
      <color attach="background" args={["#090f1d"]} />
      <hemisphereLight args={["#a0c9ff", "#704936", 1.3]} />
      <pointLight position={[-3.45, 1.68, 0.22]} color="#ffb24c" intensity={lit ? 17 : 1} />
      <pointLight position={[1.3, 3.4, 3.5]} intensity={19} color="#ffe1aa" />
      <pointLight position={[0, 3, -3]} intensity={dawn ? 70 : 27} color={dawn ? "#ffbf6b" : "#5795ff"} />
      {/* A real opening, with separate street, balcony and glass planes. */}
      {[-1, 1].map((side) => (
        <Box key={side} at={[side * 13, 3.5, -4.12]} size={[20, 28, 0.32]} color="#27434a" />
      ))}
      <Box at={[0, -4.9, -4.12]} size={[6, 12, 0.32]} color="#27434a" />
      <Box at={[0, 11.9, -4.12]} size={[6, 12, 0.32]} color="#27434a" />
      <Suspense fallback={null}>
        <Paris dawn={dawn} />
      </Suspense>
      <Box at={[0, 1.66, -5.3]} size={[14, 0.075, 0.11]} color="#121824" />
      {range(25).map((i) => (
        <Box key={i} at={[(i - 12) * 0.48, 0.65, -5.3]} size={[0.035, 2, 0.035]} color="#121824" />
      ))}
      <Box at={[0, 1.06, -3.78]} size={[6.65, 0.16, 0.82]} color="#594032" />
      <group {...pick("window")}>
        <mesh position={[0, 3.5, -3.89]}>
          <planeGeometry args={[6, 4.8]} />
          <meshBasicMaterial transparent depthWrite={false} opacity={dawn ? 0 : 0.93} map={windowMap} />
        </mesh>
        {!dawn && <Rain />}
        {[-3, 0, 3].map((x) => (
          <Box key={x} at={[x, 3.5, -3.78]} size={[0.13, 4.85, 0.22]} color={ink} />
        ))}
        {[1.1, 5.25, 5.9].map((y) => (
          <Box key={y} at={[0, y, -3.76]} size={[6.3, 0.14, 0.24]} color={ink} />
        ))}
      </group>
      <Box at={[0, -0.2, 2.31]} size={[10, 0.033, 0.02]} color={brass} />
      <Box at={[0, -0.12, 0]} size={[10, 0.24, 4.6]} color="white" map={grain} />
      {[-3.3, 3.3].map((x) => (
        <Box key={x} at={[x, -2.8, -0.25]} size={[3, 5, 4]} color="#552b1a" />
      ))}
      {range(13).map((i) => (
        <Box
          key={i}
          at={[-4.7 + i * 0.22, 0.59, -1.69]}
          size={[0.2, 1.18 + (i % 3) * 0.13, 1]}
          color={["#7b3731", "#144949", "#b98142", "#33322e"][i % 4]}
        />
      ))}
      <group {...pick("terminal")}>
        <Minitel
          model={terminal.file}
          profile={terminal.profile}
          screenSource={screenSource}
          onKey={(k) => (place === "terminal" ? press(k) : go("terminal"))}
        />
      </group>
      <group {...pick("lamp")} position={[-3.65, 0, -0.45]}>
        <Disc at={[0, 0.065, 0]} r={0.52} h={0.13} color={brass} />
        <Disc at={[0, 1, 0]} r={0.055} h={2} color={brass} />
        <mesh position={[0, 2, 0]}>
          <cylinderGeometry args={[0.31, 0.76, 0.77, 48, 1, true]} />
          <meshStandardMaterial color="#036c53" emissive={lit ? "#075331" : "black"} side={2} />
        </mesh>
        <mesh position={[0, 1.66, 0]}>
          <sphereGeometry args={[0.18]} />
          <meshBasicMaterial color={lit ? "#fff1a1" : "#79756c"} />
        </mesh>
        <group position={[-0.1, 0.04, 1.57]} rotation-y={0.22}>
          <Box at={[0, 0, 0]} size={[1.32, 0.04, 1.4]} color={ivory} />
          {range(6).map((i) => (
            <Box
              key={i}
              at={[0, 0.025, -0.35 + i * 0.14]}
              size={[0.88 - (i % 3) * 0.1, 0.01, 0.024]}
              color={i === 0 ? "#a52b25" : ink}
            />
          ))}
        </group>
      </group>
      <group {...pick("phone")} position={[-2.1, 0, 1.04]}>
        <Box at={[0, 0.16, 0]} size={[1.45, 0.32, 1.63]} color={ivory} />
        <Box at={[0, 0.58, -0.52]} size={[1.64, 0.21, 0.33]} color="#9d3022" />
        {[-0.62, 0.62].map((x) => (
          <Box key={x} at={[x, 0.48, -0.52]} size={[0.43, 0.34, 0.52]} color="#a63726" />
        ))}
        <mesh
          position={[0, 0.33, 0.23]}
          rotation-x={-Math.PI / 2}
          onClick={(e) => {
            if (place !== "phone" || !e.uv) return;
            e.stopPropagation();
            const i = Math.min(3, Math.floor((1 - e.uv.y) * 4)) * 3 + Math.min(2, Math.floor(e.uv.x * 3));
            press(i === 9 ? "Correction" : i === 11 ? "Envoi" : "123456789*0#"[i]);
          }}
        >
          <planeGeometry args={[0.84, 1.04]} />
          <meshStandardMaterial map={keys} />
        </mesh>
        {range(20).map((i) => (
          <mesh key={i} position={[-0.78 - i * 0.018, 0.3 - 0.17 * Math.sin(i * 0.14), -0.52 + i * 0.054]}>
            <torusGeometry args={[0.071, 0.018, 5, 12]} />
            <meshStandardMaterial color="#33140f" />
          </mesh>
        ))}
      </group>
      <group {...pick("drawer")} position={[3, -0.74, open ? 3 : 1.88]}>
        <Box at={[0, 0, 0]} size={[3.38, 0.9, 0.22]} color="white" map={grain} />
        <Box at={[0, 0, 0.18]} size={[1, 0.12, 0.19]} color={brass} />
        {[-1.54, 1.54].map((x) => (
          <Box key={x} at={[x, -0.06, -0.93]} size={[0.09, 0.6, 1.78]} color="#723b1c" />
        ))}
        <Box at={[0, -0.39, -0.9]} size={[3.2, 0.1, 1.8]} color={ink} />
        {!loaded && <Box at={[0, -0.24, -0.62]} size={[1, 0.17, 0.65]} color={ivory} />}
      </group>
      <group {...pick("tape")} position={[2.45, 0, 0.83]}>
        <Box at={[0, 0.2, 0]} size={[1.9, 0.4, 2.2]} color={ink} />
        <Box at={[0, 0.41, -0.03]} size={[1.4, 0.05, 0.87]} color={loaded ? ivory : "#14191f"} />
        {[-0.34, 0.34].map((x) => (
          <Disc key={x} at={[x, 0.45, 0]} r={0.18} h={0.04} color="#504234" />
        ))}
        {range(6).map((i) => (
          <Box key={i} at={[-0.69 + i * 0.27, 0.44, 0.77]} size={[0.22, 0.13, 0.42]} color={i ? ivory : "#dd4333"} />
        ))}
        {range(6).map((i) => (
          <Box key={i} at={[0, 0.41, -0.6 - i * 0.077]} size={[1.5, 0.025, 0.035]} color="#08090a" />
        ))}
      </group>
      <group {...pick("clock")} position={[3.56, 0.86, -1.14]} rotation-y={-0.28}>
        <Box at={[0, 0, -0.26]} size={[1.7, 1.72, 0.5]} color="#542f21" />
        <group rotation-x={Math.PI / 2}>
          <Disc at={[0, 0, 0]} r={0.79} h={0.1} color={brass} />
          <Disc at={[0, 0.06, 0]} r={0.72} h={0.04} color={ivory} />
          {range(12).map((i) => (
            <group key={i} rotation-y={(i * Math.PI) / 6}>
              <Box at={[0, 0.09, 0.61]} size={[0.035, 0.02, 0.12]} color={ink} />
            </group>
          ))}
          {[Number(hour.slice(0, 2)) * 30 + Number(hour.slice(3)) * 0.5, Number(hour.slice(3)) * 6].map((deg, i) => (
            <group key={i} rotation-y={(-deg * Math.PI) / 180}>
              <Box
                at={[0, 0.11 + i * 0.02, -0.18 - i * 0.085]}
                size={[0.05, 0.03, 0.36 + i * 0.17]}
                color={i ? "#b32919" : ink}
              />
            </group>
          ))}
        </group>
      </group>
    </>
  );
}
