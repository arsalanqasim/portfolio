import { useEffect, useRef } from 'react';
import type { ScreenPoint } from './character';

export interface CursorShotEvent {
  id: number;
  from: ScreenPoint;
  to: ScreenPoint;
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  pts: Array<[number, number]>;
  life: number;
}

const SHATTER_CLASS = 'anton-cursor-shattered';
const TRACER_MS = 95;
const MUZZLE_MS = 120;
const IMPACT_DELAY_MS = 85;
const SHARD_MS = 560;
const TOTAL_MS = IMPACT_DELAY_MS + SHARD_MS + 60;
const RESTORE_MOVE_PX = 4;

// Eight sharp pointer-like triangular/polygonal shards radiating from the cursor silhouette.
function createShards(origin: ScreenPoint): Shard[] {
  const templates: Array<{ angle: number; speed: number; pts: Array<[number, number]> }> = [
    { angle: -2.4, speed: 210, pts: [[0, -6], [5, 3], [-4, 4]] },
    { angle: -1.55, speed: 245, pts: [[-3, -7], [4, -2], [1, 5]] },
    { angle: -0.75, speed: 195, pts: [[-5, -4], [6, -1], [0, 5]] },
    { angle: 0.05, speed: 230, pts: [[-4, -5], [6, 1], [-2, 4]] },
    { angle: 0.85, speed: 205, pts: [[-3, -5], [5, 2], [-4, 5]] },
    { angle: 1.65, speed: 185, pts: [[0, -6], [4, 4], [-5, 2]] },
    { angle: 2.35, speed: 225, pts: [[-5, -3], [4, -4], [2, 5]] },
    { angle: 3.05, speed: 240, pts: [[-6, 0], [4, -4], [3, 4]] },
  ];

  return templates.map((t) => {
    const jitterAngle = t.angle + (Math.random() - 0.5) * 0.28;
    const speed = t.speed * (0.85 + Math.random() * 0.35);
    return {
      x: origin.x + Math.cos(jitterAngle) * 3,
      y: origin.y + Math.sin(jitterAngle) * 3,
      vx: Math.cos(jitterAngle) * speed,
      vy: Math.sin(jitterAngle) * speed - 45,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 8),
      pts: t.pts,
      life: SHARD_MS * (0.82 + Math.random() * 0.28),
    };
  });
}

function drawMuzzleStar(ctx: CanvasRenderingContext2D, x: number, y: number, progress: number) {
  const alpha = Math.max(0, 1 - progress);
  const scale = 0.65 + Math.sin(progress * Math.PI) * 0.75;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;

  // Soft warm golden glow
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 26 * scale);
  glow.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
  glow.addColorStop(0.42, 'rgba(245, 185, 66, 0.55)');
  glow.addColorStop(1, 'rgba(173, 83, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 26 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 8-point muzzle star burst
  const spikes = 8;
  const outer = 18 * scale;
  const inner = 4.5 * scale;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? (i % 4 === 0 ? outer : outer * 0.72) : inner;
    const a = (i * Math.PI) / spikes - Math.PI / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#fff5d1';
  ctx.fill();
  ctx.strokeStyle = '#e2983b';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

function drawTracer(ctx: CanvasRenderingContext2D, from: ScreenPoint, to: ScreenPoint, progress: number) {
  const head = Math.min(1, progress * 1.18);
  const tail = Math.max(0, head - 0.42);
  const alpha = Math.max(0, 1 - Math.max(0, progress - 0.65) / 0.35);

  const hx = from.x + (to.x - from.x) * head;
  const hy = from.y + (to.y - from.y) * head;
  const tx = from.x + (to.x - from.x) * tail;
  const ty = from.y + (to.y - from.y) * tail;

  ctx.save();
  ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(tx, ty, hx, hy);
  grad.addColorStop(0, 'rgba(173, 83, 60, 0)');
  grad.addColorStop(0.55, 'rgba(224, 148, 58, 0.85)');
  grad.addColorStop(1, 'rgba(255, 250, 228, 1)');

  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  // Bright bullet tip
  ctx.fillStyle = '#fff9e6';
  ctx.beginPath();
  ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawImpactSparks(ctx: CanvasRenderingContext2D, to: ScreenPoint, impactElapsed: number) {
  if (impactElapsed < 0 || impactElapsed > 260) return;
  const p = impactElapsed / 260;
  const eased = 1 - Math.pow(1 - p, 3);
  const alpha = Math.max(0, 1 - p);

  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.globalAlpha = alpha;

  // Expanding spark ring
  ctx.strokeStyle = '#d97736';
  ctx.lineWidth = Math.max(0.75, 2.2 * (1 - p));
  ctx.beginPath();
  ctx.arc(0, 0, 5 + eased * 26, 0, Math.PI * 2);
  ctx.stroke();

  // Core flash
  if (p < 0.45) {
    ctx.fillStyle = `rgba(255, 248, 220, ${(1 - p / 0.45) * 0.9})`;
    ctx.beginPath();
    ctx.arc(0, 0, 7 * (1 - p), 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp radial spark ticks
  const rays = 6;
  ctx.strokeStyle = '#f3b74c';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < rays; i++) {
    const a = (i * Math.PI * 2) / rays + 0.35;
    const r0 = 6 + eased * 14;
    const r1 = 12 + eased * 28;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  ctx.restore();
}

export default function CursorShotFX({
  shot,
  onComplete,
}: {
  shot: CursorShotEvent | null;
  onComplete?: (id: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  const restoreCleanupRef = useRef<(() => void) | null>(null);
  onCompleteRef.current = onComplete;

  // Ensure the cursor class and listeners are always cleared if this component unmounts.
  useEffect(() => {
    return () => {
      restoreCleanupRef.current?.();
      document.documentElement.classList.remove(SHATTER_CLASS);
    };
  }, []);

  useEffect(() => {
    if (!shot) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const shards = createShards(shot.to);
    const startTime = performance.now();
    let lastTime = startTime;
    let impacted = false;
    let rafId = 0;

    const armCursorRestore = () => {
      restoreCleanupRef.current?.();
      document.documentElement.classList.add(SHATTER_CLASS);

      const restore = () => {
        document.documentElement.classList.remove(SHATTER_CLASS);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onImmediateRestore);
        window.removeEventListener('keydown', onImmediateRestore);
        window.removeEventListener('blur', onImmediateRestore);
        restoreCleanupRef.current = null;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - shot.to.x, e.clientY - shot.to.y) > RESTORE_MOVE_PX) {
          restore();
        }
      };

      const onImmediateRestore = () => {
        restore();
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onImmediateRestore, { passive: true });
      window.addEventListener('keydown', onImmediateRestore);
      window.addEventListener('blur', onImmediateRestore);
      restoreCleanupRef.current = restore;
    };

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      if (elapsed <= MUZZLE_MS) {
        drawMuzzleStar(ctx, shot.from.x, shot.from.y, elapsed / MUZZLE_MS);
      }

      if (elapsed <= TRACER_MS) {
        drawTracer(ctx, shot.from, shot.to, elapsed / TRACER_MS);
      }

      if (elapsed >= IMPACT_DELAY_MS) {
        if (!impacted) {
          impacted = true;
          armCursorRestore();
        }

        const impactElapsed = elapsed - IMPACT_DELAY_MS;
        drawImpactSparks(ctx, shot.to, impactElapsed);

        for (const s of shards) {
          if (impactElapsed > s.life) continue;
          s.vy += 420 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vx *= Math.pow(0.28, dt);
          s.rot += s.vrot * dt;

          const p = impactElapsed / s.life;
          const alpha = Math.max(0, 1 - p * p);
          const scale = 1 - p * 0.25;

          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.scale(scale, scale);
          ctx.globalAlpha = alpha;

          ctx.beginPath();
          s.pts.forEach(([px, py], idx) => {
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();

          // Sharp dark cursor body with crisp white pointer edge
          ctx.fillStyle = '#1e201d';
          ctx.fill();
          ctx.strokeStyle = '#fffdf8';
          ctx.lineWidth = 1.25;
          ctx.lineJoin = 'miter';
          ctx.stroke();
          ctx.restore();
        }
      }

      if (elapsed < TOTAL_MS) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        onCompleteRef.current?.(shot.id);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [shot]);

  if (!shot) return null;

  return (
    <canvas
      ref={canvasRef}
      className="anton-shot-fx"
      aria-hidden="true"
    />
  );
}
