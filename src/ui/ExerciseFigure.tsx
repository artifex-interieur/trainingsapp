import { useEffect, useMemo, useRef, useState } from 'react';
import { FIGURES, type Figure, type Gear, type JointName, type Pose, type Ref } from './exerciseFigures';
import { gifFor } from './exerciseGifs';

/* ────────────────────────────────────────────────────────────
   Tekent een oefening als bewegend figuurtje uit twee houdingen.
   Hoeken in graden: 0 = naar rechts, 90 = omlaag, -90 = omhoog.
   Het figuur kijkt naar rechts. Segmentlengtes liggen vast, zodat
   een houding altijd anatomisch blijft kloppen.
   ──────────────────────────────────────────────────────────── */

type Pt = { x: number; y: number };
type Joints = Record<JointName, Pt>;

const L = { torso: 42, neck: 14, head: 8, upper: 22, fore: 20, thigh: 30, shin: 29, foot: 8 };
const rad = (deg: number) => (deg * Math.PI) / 180;
const step = (p: Pt, len: number, deg: number): Pt => ({ x: p.x + len * Math.cos(rad(deg)), y: p.y + len * Math.sin(rad(deg)) });
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

function sideJoints(p: Pose): Joints {
  const h = { x: 0, y: 0 };
  const s = step(h, L.torso, p.t);
  const hd = step(s, L.neck, p.hd ?? p.t);
  const e = step(s, L.upper, p.ua);
  const w = step(e, L.fore, p.fa);
  const k = step(h, L.thigh, p.th);
  const a = step(k, L.shin, p.sh);
  const e2 = step(s, L.upper, p.ua2 ?? p.ua);
  const w2 = step(e2, L.fore, p.fa2 ?? p.fa);
  const k2 = step(h, L.thigh, p.th2 ?? p.th);
  const a2 = step(k2, L.shin, p.sh2 ?? p.sh);
  const toe = step(a, L.foot, p.ft ?? p.sh - 90);
  const toe2 = step(a2, L.foot, p.ft2 ?? (p.sh2 ?? p.sh) - 90);
  return { h, s, hd, e, w, k, a, e2, w2, k2, a2, toe, toe2, h2: h, s2: s };
}

function frontJoints(p: Pose): Joints {
  const mirror = (deg: number) => 180 - deg;
  const s = { x: 12, y: -40 };
  const s2 = { x: -12, y: -40 };
  const h = { x: 7, y: 0 };
  const h2 = { x: -7, y: 0 };
  const hd = { x: 0, y: -56 };
  const e = step(s, L.upper, p.ua);
  const w = step(e, L.fore, p.fa);
  const e2 = step(s2, L.upper, p.ua2 ?? mirror(p.ua));
  const w2 = step(e2, L.fore, p.fa2 ?? mirror(p.fa));
  const k = step(h, L.thigh, p.th);
  const a = step(k, L.shin, p.sh);
  const k2 = step(h2, L.thigh, p.th2 ?? mirror(p.th));
  const a2 = step(k2, L.shin, p.sh2 ?? mirror(p.sh));
  const toe = { x: a.x + L.foot, y: a.y };
  const toe2 = { x: a2.x - L.foot, y: a2.y };
  return { h, s, hd, e, w, k, a, e2, w2, k2, a2, toe, toe2, h2, s2 };
}

/** Waarde van een hoek; een ontbrekende hoek van het verre lid volgt het nabije lid. */
const angle = (p: Pose, key: keyof Pose): number | undefined => {
  const v = p[key];
  if (typeof v === 'number') return v;
  if (key === 'lift' || key === 'shift') return 0;   // geen sprong of verschuiving = 0
  const base = String(key).endsWith('2') ? (String(key).slice(0, -1) as keyof Pose) : null;
  return base && typeof p[base] === 'number' ? (p[base] as number) : undefined;
};

const POSE_KEYS: (keyof Pose)[] = ['t', 'ua', 'fa', 'th', 'sh', 'hd', 'ft', 'ft2', 'ua2', 'fa2', 'th2', 'sh2', 'lift', 'shift'];

const mixPose = (a: Pose, b: Pose, t: number): Pose => {
  const out = { ...a } as Record<string, number>;
  for (const key of POSE_KEYS) {
    const va = angle(a, key);
    const vb = angle(b, key);
    if (va !== undefined && vb !== undefined) out[key] = lerp(va, vb, t);
    else if (vb !== undefined && t >= 0.5) out[key] = vb;
  }
  return out as unknown as Pose;
};

function rotate(j: Joints, deg: number): Joints {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  const out = {} as Joints;
  for (const key of Object.keys(j) as JointName[]) out[key] = { x: j[key].x * c - j[key].y * s, y: j[key].x * s + j[key].y * c };
  return out;
}

/** Plaatst een houding zo dat het ankerpunt op vaste hoogte boven de grond (y = 0) staat. */
function placed(fig: Figure, pose: Pose): Joints {
  const base = fig.view === 'front' ? frontJoints(pose) : sideJoints(pose);
  const raw = fig.rot ? rotate(base, fig.rot) : base;
  const [joint, height] = fig.ground ?? ['a', 0];
  const anchor = raw[joint];
  const dx = -anchor.x + (pose.shift ?? 0);
  const dy = -height - anchor.y - (pose.lift ?? 0);
  const out = {} as Joints;
  for (const key of Object.keys(raw) as JointName[]) out[key] = { x: raw[key].x + dx, y: raw[key].y + dy };
  return out;
}

const at = (j: Joints, r: Ref): Pt => ({ x: j[r.j].x + (r.dx ?? 0), y: j[r.j].y + (r.dy ?? 0) });

function gearPoints(g: Gear, still: Joints, live: Joints): Pt[] {
  switch (g.k) {
    case 'db': case 'plate': case 'handle': { const p = at(live, g.at); const r = g.k === 'plate' ? g.r ?? 11 : 6; return [{ x: p.x - r, y: p.y - r }, { x: p.x + r, y: p.y + r }]; }
    case 'cable': return [at(still, g.from), at(live, g.to)];
    case 'pad': return [at(still, g.p1), at(still, g.p2), { x: at(still, g.p1).x, y: 0 }];
    case 'box': { const p = at(still, g.at); return [{ x: p.x + g.x1, y: p.y }, { x: p.x + g.x2, y: 0 }]; }
    case 'line': return [at(g.live ? live : still, g.p1), at(g.live ? live : still, g.p2)];
    case 'wheel': { const p = at(still, g.at); return [{ x: p.x - g.r, y: p.y - g.r }, { x: p.x + g.r, y: p.y + g.r }]; }
    case 'ball': { const p = at(live, g.at); return [{ x: p.x - g.r, y: -2 * g.r }, { x: p.x + g.r, y: 0 }]; }
    case 'roller': return [{ x: still[g.seg[0]].x - 20, y: -2 * g.r }, { x: still[g.seg[1]].x + 20, y: 0 }];
    default: return [];
  }
}

const INK = 'var(--fig-ink, #2A2730)';
const FAR = 'var(--fig-far, #C9C2B6)';
const GEAR = 'var(--fig-gear, #8C857A)';
const WEIGHT = 'var(--accent, #FF6B4A)';

function GearShape({ g, still, live, t }: { g: Gear; still: Joints; live: Joints; t: number }) {
  switch (g.k) {
    case 'db': { const p = at(live, g.at); return <g><circle cx={p.x} cy={p.y} r={6} fill={WEIGHT} /><circle cx={p.x} cy={p.y} r={2.2} fill="#fff" /></g>; }
    case 'plate': { const p = at(live, g.at); const r = g.r ?? 11; return <g><circle cx={p.x} cy={p.y} r={r} fill={WEIGHT} /><circle cx={p.x} cy={p.y} r={3} fill="#fff" /></g>; }
    case 'handle': { const p = at(live, g.at); return <circle cx={p.x} cy={p.y} r={3.5} fill="none" stroke={GEAR} strokeWidth={2.5} />; }
    case 'cable': { const a = at(still, g.from); const b = at(live, g.to); return <g><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={GEAR} strokeWidth={1.5} /><circle cx={a.x} cy={a.y} r={4} fill={GEAR} /></g>; }
    case 'pad': {
      const a = at(still, g.p1); const b = at(still, g.p2);
      return <g stroke={GEAR} strokeLinecap="round">
        {g.legs !== false && <><line x1={a.x + 6} y1={a.y} x2={a.x + 6} y2={0} strokeWidth={3} /><line x1={b.x - 6} y1={b.y} x2={b.x - 6} y2={0} strokeWidth={3} /></>}
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={7} />
      </g>;
    }
    case 'box': { const p = at(still, g.at); return <rect x={p.x + g.x1} y={p.y} width={g.x2 - g.x1} height={Math.max(2, -p.y)} rx={3} fill={GEAR} opacity={0.55} />; }
    case 'line': { const src = g.live ? live : still; const a = at(src, g.p1); const b = at(src, g.p2); return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={GEAR} strokeWidth={g.w ?? 3} strokeLinecap="round" />; }
    case 'wheel': { const p = at(still, g.at); return <circle cx={p.x} cy={p.y} r={g.r} fill="none" stroke={GEAR} strokeWidth={3} />; }
    case 'ball': { const p = at(live, g.at); return <circle cx={p.x} cy={-g.r} r={g.r} fill={WEIGHT} opacity={0.35} stroke={WEIGHT} strokeWidth={1.5} />; }
    case 'roller': {
      const tt = Array.isArray(g.t) ? lerp(g.t[0], g.t[1], t) : g.t;
      const p = mix(live[g.seg[0]], live[g.seg[1]], tt);
      return <g><circle cx={p.x} cy={-g.r} r={g.r} fill={WEIGHT} opacity={0.85} /><circle cx={p.x} cy={-g.r} r={g.r * 0.35} fill="#fff" opacity={0.7} /></g>;
    }
    default: return null;
  }
}

function Body({ j, front, ghost }: { j: Joints; front: boolean; ghost?: boolean }) {
  const ink = ghost ? FAR : INK;
  const limb = (a: Pt, b: Pt, c: Pt, color: string, w = 6) =>
    <polyline points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  const far = FAR;
  if (front) {
    return <g opacity={ghost ? 0.6 : 1}>
      {limb(j.h2, j.k2, j.a2, ink)}{limb(j.h, j.k, j.a, ink)}
      <line x1={j.a.x} y1={j.a.y} x2={j.toe.x} y2={j.toe.y} stroke={ink} strokeWidth={5} strokeLinecap="round" />
      <line x1={j.a2.x} y1={j.a2.y} x2={j.toe2.x} y2={j.toe2.y} stroke={ink} strokeWidth={5} strokeLinecap="round" />
      <polygon points={`${j.s2.x},${j.s2.y} ${j.s.x},${j.s.y} ${j.h.x},${j.h.y} ${j.h2.x},${j.h2.y}`} fill={ink} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
      {limb(j.s2, j.e2, j.w2, ink)}{limb(j.s, j.e, j.w, ink)}
      <circle cx={j.hd.x} cy={j.hd.y} r={L.head} fill={ink} />
    </g>;
  }
  return <g opacity={ghost ? 0.6 : 1}>
    {limb(j.h, j.k2, j.a2, far)}
    <line x1={j.a2.x} y1={j.a2.y} x2={j.toe2.x} y2={j.toe2.y} stroke={far} strokeWidth={5} strokeLinecap="round" />
    {limb(j.s, j.e2, j.w2, far)}
    <line x1={j.h.x} y1={j.h.y} x2={j.s.x} y2={j.s.y} stroke={ink} strokeWidth={9} strokeLinecap="round" />
    {limb(j.h, j.k, j.a, ink)}
    <line x1={j.a.x} y1={j.a.y} x2={j.toe.x} y2={j.toe.y} stroke={ink} strokeWidth={5} strokeLinecap="round" />
    {limb(j.s, j.e, j.w, ink)}
    <circle cx={j.hd.x} cy={j.hd.y} r={L.head} fill={ink} />
  </g>;
}

const PERIOD = 3200; // ms voor heen en terug

function usePhase(enabled: boolean, playing: boolean) {
  const [phase, setPhase] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!enabled || !playing) return;
    let raf = 0;
    const tick = (now: number) => {
      if (start.current === null) start.current = now - (phase * PERIOD) / 2;
      const x = ((now - start.current) % PERIOD) / PERIOD;
      setPhase((1 - Math.cos(2 * Math.PI * x)) / 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); start.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, playing]);
  return phase;
}

export const hasFigure = (id: string) => id in FIGURES;

/** `frame` zet het figuur stil op start (0) of eind (1); zonder `frame` beweegt het. */
export default function ExerciseFigure({ id, frame }: { id: string; frame?: 0 | 1 }) {
  const fig = FIGURES[id];
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const inApp = frame === undefined;            // in de app; de ontwikkelgalerij geeft `frame` mee
  const photo = inApp ? fig?.image : undefined;
  const gif = inApp ? gifFor(id) : undefined;
  // Standaard de animatie; wie "minder beweging" heeft ingesteld, ziet eerst de foto.
  const [tab, setTab] = useState<'anim' | 'photo'>(reduced && photo ? 'photo' : 'anim');
  const photoMode = !!photo && tab === 'photo';
  const gifMode = !!gif && !photoMode;
  const moving = !!fig?.b && !reduced && inApp && !photoMode && !gifMode;
  const [playing, setPlaying] = useState(true);
  const t = usePhase(moving, playing);

  const still = useMemo(() => (fig ? placed(fig, fig.a) : null), [fig]);
  const end = useMemo(() => (fig?.b ? placed(fig, fig.b) : null), [fig]);
  const box = useMemo(() => {
    if (!fig || !still) return '0 0 10 10';
    const pts: Pt[] = [];
    for (const j of [still, end].filter(Boolean) as Joints[]) {
      for (const p of Object.values(j)) pts.push(p);
      pts.push({ x: j.hd.x - L.head, y: j.hd.y - L.head }, { x: j.hd.x + L.head, y: j.hd.y + L.head });
      for (const g of fig.gear ?? []) pts.push(...gearPoints(g, still, j));
    }
    pts.push({ x: 0, y: 0 });
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const pad = 12;
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad;
    const y0 = Math.min(...ys) - pad, y1 = Math.max(0, ...ys) + 6;
    return `${x0.toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}`;
  }, [fig, still, end]);

  if (!fig || !still) return null;

  const switcher = photo && (
    <div className="exfig-tabs" role="tablist" aria-label="Weergave">
      <button type="button" role="tab" aria-selected={!photoMode} data-on={!photoMode ? 1 : 0} onClick={() => setTab('anim')}>Animatie</button>
      <button type="button" role="tab" aria-selected={photoMode} data-on={photoMode ? 1 : 0} onClick={() => setTab('photo')}>Foto</button>
    </div>
  );

  if (photoMode || gifMode) {
    const src = photoMode ? `${import.meta.env.BASE_URL}exercises/${photo}` : gif!;
    return (
      <figure className="exfig exfig-photo">
        {switcher}
        <img key={src} src={src} alt={fig.alt} loading="lazy" width={480} height={480} />
        {fig.note && <figcaption>{fig.note}</figcaption>}
      </figure>
    );
  }

  const shown = frame !== undefined ? frame : moving ? t : 1;
  const live = fig.b ? placed(fig, mixPose(fig.a, fig.b, shown)) : still;
  const [vx, , vw] = box.split(' ').map(Number);
  const front = fig.view === 'front';

  return (
    <figure className="exfig">
      {switcher}
      <button type="button" className="exfig-stage" onClick={() => setPlaying((p) => !p)} disabled={!moving}
        aria-label={moving ? (playing ? 'Animatie pauzeren' : 'Animatie afspelen') : 'Afbeelding van de oefening'}>
        <svg viewBox={box} role="img" aria-label={fig.alt}>
          <line x1={vx} x2={vx + vw} y1={0} y2={0} stroke="var(--fig-ground, #E4DED4)" strokeWidth={2} />
          {(fig.gear ?? []).filter((g) => g.behind !== false && g.k !== 'db' && g.k !== 'plate' && g.k !== 'handle' && g.k !== 'roller').map((g, i) => <GearShape key={`b${i}`} g={g} still={still} live={live} t={t} />)}
          {(fig.gear ?? []).filter((g) => g.k === 'roller').map((g, i) => <GearShape key={`r${i}`} g={g} still={still} live={live} t={shown} />)}
          {reduced && end && <Body j={still} front={front} ghost />}
          <Body j={live} front={front} />
          {(fig.gear ?? []).filter((g) => g.k === 'db' || g.k === 'plate' || g.k === 'handle' || g.behind === false).map((g, i) => <GearShape key={`f${i}`} g={g} still={still} live={live} t={t} />)}
        </svg>
        {moving && !playing && <span className="exfig-play" aria-hidden="true">▶</span>}
      </button>
      {fig.note && <figcaption>{fig.note}</figcaption>}
    </figure>
  );
}
