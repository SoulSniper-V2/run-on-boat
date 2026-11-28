"use client";

import { useEffect, useRef, useState } from "react";

import { DitherShader } from "@/lib/dither";
import type { DitherShaderProps } from "@/lib/dither";
import { cn } from "@/lib/utils";

// A boat's Kelvin wake, seen from above, trailing behind a real element on
// the page (the "boat"). The wake is stationary relative to the boat, like a
// real one; the water's ripples drift past it and the churn behind the stern
// boils. Ground is cleared around one block of text.
//
// Everything is measured in cells, so the wake keeps its proportions at any
// width. uv is 0..1 with y up.
const FIELD = `
float wakeLine(float phase, float lambdaCells, float width) {
  float f = abs(fract(phase + 0.5) - 0.5) * lambdaCells;
  return 1.0 - smoothstep(width * 0.5 - 0.3, width * 0.5 + 0.7, f);
}

float wakeBoxDist(vec2 uv, vec2 res, vec4 box, float radius) {
  vec2 d = abs((uv - box.xy) * res) - box.zw * res + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}

float field(vec2 uv, vec2 res, float t) {
  vec2 px = uv * res;
  vec2 dir = vec2(cos(wakeHeading), sin(wakeHeading));
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 stern = wakeBoat.xy * res;
  float beam = max(wakeBoat.w * res.y, 2.0);
  vec2 rel = px - stern;
  float along = -dot(rel, dir);
  float side = dot(rel, nrm);
  float lam = wakeLambda;

  // Open water: faint, broken ripple lines that drift past the boat.
  vec2 q = px + dir * t * 1.4;
  float rowPhase = (q.y + 2.2 * snoise(vec2(q.x * 0.012, q.y * 0.03))) / 19.0;
  float ripple = wakeLine(rowPhase, 19.0, 1.0);
  float broken = smoothstep(0.45, 0.8, snoise(vec2(q.x * 0.014, floor(rowPhase + 0.5) * 3.7)));
  float water = ripple * broken * wakeAmbient;

  float wake = 0.0;
  if (along > 0.0) {
    // The Kelvin wedge: half-angle 19.47 degrees (tan = 0.354).
    float halfW = 0.354 * along + beam;
    float s = abs(side) / halfW;
    float inside = 1.0 - smoothstep(0.9, 1.04, s);
    float reach = exp(-along / (wakeReach * res.x));

    // Transverse crests: arcs across the track that bend back at the edges.
    float bend = side * side / (along + 7.0 * lam);
    float trans = wakeLine((along + 1.1 * bend) / lam, lam, 1.6) * inside * (1.0 - 0.3 * s);
    trans *= smoothstep(lam * 1.2, lam * 3.0, along);

    // Divergent feathers: short crests stacked along the wedge's edges.
    float edgeBand = smoothstep(0.42, 0.8, s) * (1.0 - smoothstep(0.98, 1.1, s));
    float feather = wakeLine((along * 0.62 - abs(side) * 0.78) * 1.5 / lam, lam / 1.5, 1.5) * edgeBand;

    // Churn right behind the stern.
    float churnW = beam * 0.75 + along * 0.08;
    float churn = exp(-along / (lam * 3.0)) * exp(-(side * side) / (churnW * churnW));
    churn *= smoothstep(0.35, 0.7, fbm(rel * 0.11 + vec2(t * 0.45, -t * 0.25)));

    // Transverse crests are the quieter part of a real wake; the V's edges lead.
    wake = max(max(trans * mix(0.45, 0.75, reach), feather), churn * 1.1);
    wake *= smoothstep(0.0, lam * 0.6, along);
    // Near the boat the wake is ink; far away it settles into the water's
    // tint and then thins out.
    wake *= mix(0.5, 1.0, reach) * smoothstep(0.0, 0.35, reach);
  }

  float tone = max(water, wake * wakeIntensity);

  // Calm water under the text and under the boat itself.
  float clearText = smoothstep(0.0, wakeFeather, wakeBoxDist(uv, res, wakeClear, 6.0));
  float clearBoat = smoothstep(0.0, 3.0, wakeBoxDist(uv, res, wakeHull, 4.0));
  tone *= clearText * clearBoat;

  // Fade out at the top and bottom so the sections around start clean.
  tone *= smoothstep(0.0, wakeEdge, uv.y) * (1.0 - smoothstep(1.0 - wakeEdge * 0.6, 1.0, uv.y));
  return tone;
}
`;

type Vec4 = readonly [number, number, number, number];
const NONE: Vec4 = [-10, -10, 0, 0];

type Measured = { boat: Vec4; hull: Vec4; clear: Vec4 };

/** Measures the boat and the text block relative to the wake's own box. */
function useMeasure(
  root: React.RefObject<HTMLElement | null>,
  boat: React.RefObject<HTMLElement | null>,
  clear: React.RefObject<HTMLElement | null> | undefined,
  heading: number,
  pad: number,
): Measured {
  const [m, setM] = useState<Measured>({ boat: NONE, hull: NONE, clear: NONE });
  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const measure = () => {
      const s = host.getBoundingClientRect();
      if (!s.width || !s.height) return;
      const box = (el: HTMLElement | null | undefined, p: number): Vec4 => {
        if (!el) return NONE;
        const r = el.getBoundingClientRect();
        return [
          (r.left - s.left + r.width / 2) / s.width,
          1 - (r.top - s.top + r.height / 2) / s.height,
          (r.width / 2 + p) / s.width,
          (r.height / 2 + p) / s.height,
        ];
      };
      const hull = box(boat.current, 2);
      let boatVec: Vec4 = NONE;
      if (boat.current) {
        const r = boat.current.getBoundingClientRect();
        const cx = r.left - s.left + r.width / 2;
        const cy = r.top - s.top + r.height / 2;
        // The hull is drawn level, so the stern is the middle of its back edge.
        const sx = cx - r.width / 2 + Math.min(8, r.width * 0.05);
        const sy = cy;
        boatVec = [sx / s.width, 1 - sy / s.height, 0, r.height / 2 / s.height];
      }
      setM({ boat: boatVec, hull, clear: box(clear?.current, pad) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    if (boat.current) ro.observe(boat.current);
    if (clear?.current) ro.observe(clear.current);
    document.fonts?.ready.then(measure).catch(() => {});
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [root, boat, clear, heading, pad]);
  return m;
}

export type WakeProps = Omit<DitherShaderProps, "field" | "colorField" | "uniforms" | "fallback"> & {
  /** The element that makes the wake. */
  boat: React.RefObject<HTMLElement | null>;
  /** A block of text to keep calm water under. */
  clear?: React.RefObject<HTMLElement | null>;
  /** Direction of travel in radians, 0 = right, positive = up. Default 0.16. */
  heading?: number;
  /** Wavelength of the transverse crests, in cells. Default 19. */
  wavelength?: number;
  /** How far the wake carries, as a fraction of the width. Default 0.55. */
  reach?: number;
  /** Strength of the open-water ripples, 0 to 1. Default 0.42. */
  ambient?: number;
  /** Peak tone of the wake, 0 to 1. Default 1. */
  intensity?: number;
  /** Quiet margin around the text, in CSS px. Default 28. */
  pad?: number;
  /** How far in from the top and bottom the field fades, 0 to 0.5. Default 0.16. */
  edge?: number;
};

export function Wake({
  boat,
  clear,
  heading = 0.16,
  wavelength = 19,
  reach = 0.55,
  ambient = 0.42,
  intensity = 1,
  pad = 28,
  edge = 0.16,
  palette = ["--dither-paper", "--wake-tint", "--dither-ink"],
  matrix = "bayer4",
  className,
  ...props
}: WakeProps) {
  const root = useRef<HTMLDivElement>(null);
  const m = useMeasure(root, boat, clear, heading, pad);
  return (
    <div ref={root} aria-hidden className={cn("pointer-events-none absolute inset-0", className)}>
      <DitherShader
        {...props}
        className="absolute inset-0"
        field={FIELD}
        palette={palette}
        matrix={matrix}
        levels={17}
        stillTime={5}
        uniforms={{
          wakeBoat: m.boat,
          wakeHull: m.hull,
          wakeClear: m.clear,
          wakeHeading: heading,
          wakeLambda: wavelength,
          wakeReach: reach,
          wakeAmbient: ambient,
          wakeIntensity: intensity,
          wakeFeather: 10,
          wakeEdge: edge,
        }}
        fallback={
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(60% 50% at 70% 55%, color-mix(in oklch, var(--wake-tint) 35%, transparent), transparent 70%)",
            }}
          />
        }
      />
    </div>
  );
}
