import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { EnemyType } from './types';

export interface EnemyDefeatEvent {
  x: number;
  y: number;
  floorY: number;
  isBoss: boolean;
  enemyType: EnemyType;
}

export interface PlayerLevelUpEvent {
  x: number;
  y: number;
  floorY: number;
  newLevel: number;
}

export interface ParticleOverlayHandle {
  spawnEnemyDefeatBurst: (ev: EnemyDefeatEvent) => void;
  spawnLevelUpBurst: (ev: PlayerLevelUpEvent) => void;
  clear: () => void;
}

type ParticleShape = 'spark' | 'wisp' | 'star' | 'shard';

interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  bounce: number;
  floorY: number;
  size: number;
  color: string;
  shape: ParticleShape;
  rotation: number;
  vr: number;
  life: number;
  maxLife: number;
  swayPhase: number;
  swayFreq: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  lineWidth: number;
  color: string;
  life: number;
  maxLife: number;
  delay: number;
}

const ENEMY_PALETTES: Record<string, string[]> = {
  boss: ['#facc15', '#f97316', '#ef4444', '#c084fc'],
  wizard: ['#c084fc', '#a855f7', '#e879f9', '#38bdf8'],
  kamikaze: ['#ef4444', '#f97316', '#fbbf24', '#fef08a'],
  royal_guard: ['#eab308', '#94a3b8', '#f97316', '#c084fc'],
  healer: ['#34d399', '#10b981', '#a7f3d0', '#c084fc'],
  default: ['#f97316', '#ef4444', '#c084fc', '#fbbf24'],
};

export const ParticleOverlay = React.forwardRef<ParticleOverlayHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<VfxParticle[]>([]);
  const ringsRef = useRef<ShockwaveRing[]>([]);
  const animIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const resizeCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  const ensureLoopRunning = () => {
    if (animIdRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        animIdRef.current = null;
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      ctx.clearRect(0, 0, width, height);

      const particles = particlesRef.current;
      const rings = ringsRef.current;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Update and render shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        if (ring.delay > 0) {
          ring.delay -= dt;
          continue;
        }
        ring.life -= dt;
        if (ring.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        const progress = 1 - ring.life / ring.maxLife;
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentR = ring.radius + (ring.maxRadius - ring.radius) * eased;
        const alpha = (1 - progress) * 0.85;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - progress * 0.7));
        ctx.shadowColor = ring.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, currentR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Update and render particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        // Physics
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.vy += p.gravity * dt;

        if (p.shape === 'wisp') {
          p.swayPhase += p.swayFreq * dt;
          p.x += (p.vx + Math.sin(p.swayPhase) * 35) * dt;
          p.y += p.vy * dt;
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }

        p.rotation += p.vr * dt;

        // Floor bounce for sparks and shards
        if (p.bounce > 0 && p.y >= p.floorY) {
          p.y = p.floorY;
          p.vy = -Math.abs(p.vy) * p.bounce;
          p.vx *= 0.75;
        }

        const lifeRatio = Math.max(0, p.life / p.maxLife);
        const alpha = lifeRatio < 0.25 ? lifeRatio * 4 : Math.min(1, lifeRatio * 1.3);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.shape === 'star' || p.shape === 'wisp' ? 12 : 7;

        if (p.shape === 'spark') {
          const angle = Math.atan2(p.vy, p.vx);
          const tailLen = Math.max(6, Math.min(26, Math.hypot(p.vx, p.vy) * 0.045));
          ctx.translate(p.x, p.y);
          ctx.rotate(angle);
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-tailLen, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
        } else if (p.shape === 'wisp') {
          const r = p.size * (0.6 + lifeRatio * 0.6);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'star') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          const s = p.size * (0.7 + lifeRatio * 0.5);
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
            ctx.lineTo(Math.cos(a + Math.PI / 4) * (s * 0.35), Math.sin(a + Math.PI / 4) * (s * 0.35));
          }
          ctx.closePath();
          ctx.fill();
        } else {
          // shard (diamond / triangle)
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.65, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }

      ctx.restore();

      if (particles.length > 0 || rings.length > 0) {
        animIdRef.current = requestAnimationFrame(tick);
      } else {
        animIdRef.current = null;
      }
    };

    animIdRef.current = requestAnimationFrame(tick);
  };

  useImperativeHandle(ref, () => ({
    spawnEnemyDefeatBurst: ({ x, y, floorY, isBoss, enemyType }) => {
      const palette = isBoss
        ? ENEMY_PALETTES.boss
        : ENEMY_PALETTES[enemyType] || ENEMY_PALETTES.default;

      // Shockwave ripple(s)
      ringsRef.current.push({
        x,
        y,
        radius: 10,
        maxRadius: isBoss ? 175 : 78,
        lineWidth: isBoss ? 6 : 3.5,
        color: isBoss ? '#facc15' : '#c084fc',
        life: isBoss ? 0.65 : 0.38,
        maxLife: isBoss ? 0.65 : 0.38,
        delay: 0,
      });

      if (isBoss) {
        ringsRef.current.push({
          x,
          y,
          radius: 14,
          maxRadius: 230,
          lineWidth: 4,
          color: '#ef4444',
          life: 0.75,
          maxLife: 0.75,
          delay: 0.08,
        });
      }

      // Kinetic sparks & shards
      const sparkCount = isBoss ? 48 : 20;
      for (let i = 0; i < sparkCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (isBoss ? 240 : 160) + Math.random() * (isBoss ? 420 : 280);
        const color = palette[Math.floor(Math.random() * palette.length)];
        const isShard = Math.random() < 0.45;
        const maxLife = (isBoss ? 0.75 : 0.48) + Math.random() * 0.35;

        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 110,
          gravity: 780,
          drag: 0.96,
          bounce: 0.42,
          floorY,
          size: isShard ? 3.5 + Math.random() * 4.5 : 2 + Math.random() * 2.5,
          color,
          shape: isShard ? 'shard' : 'spark',
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 14,
          life: maxLife,
          maxLife,
          swayPhase: 0,
          swayFreq: 0,
        });
      }

      // Rising underworld soul wisps
      const wispCount = isBoss ? 22 : 8;
      for (let i = 0; i < wispCount; i++) {
        const maxLife = 0.7 + Math.random() * 0.65;
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * (isBoss ? 64 : 32),
          y: y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 45,
          vy: -90 - Math.random() * 140,
          gravity: -25,
          drag: 0.985,
          bounce: 0,
          floorY,
          size: 3.5 + Math.random() * 4,
          color: i % 2 === 0 ? '#c084fc' : '#a855f7',
          shape: 'wisp',
          rotation: 0,
          vr: 0,
          life: maxLife,
          maxLife,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 6 + Math.random() * 6,
        });
      }

      ensureLoopRunning();
    },

    spawnLevelUpBurst: ({ x, y, floorY }) => {
      // Staggered divine ascension rings around Tártaro
      const ringSpecs = [
        { maxRadius: 145, color: '#facc15', lineWidth: 5, life: 0.7, delay: 0 },
        { maxRadius: 210, color: '#c084fc', lineWidth: 4, life: 0.85, delay: 0.1 },
        { maxRadius: 260, color: '#38bdf8', lineWidth: 3, life: 0.95, delay: 0.2 },
      ];
      ringSpecs.forEach((spec) => {
        ringsRef.current.push({
          x,
          y,
          radius: 12,
          maxRadius: spec.maxRadius,
          lineWidth: spec.lineWidth,
          color: spec.color,
          life: spec.life,
          maxLife: spec.life,
          delay: spec.delay,
        });
      });

      const levelColors = ['#facc15', '#fef08a', '#c084fc', '#38bdf8', '#e879f9'];

      // Radial golden stars & violet sparks erupting from Tártaro
      for (let i = 0; i < 42; i++) {
        const angle = (i / 42) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const speed = 130 + Math.random() * 320;
        const color = levelColors[Math.floor(Math.random() * levelColors.length)];
        const isStar = i % 2 === 0;
        const maxLife = 0.85 + Math.random() * 0.65;

        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 130,
          gravity: 340,
          drag: 0.96,
          bounce: 0.5,
          floorY,
          size: isStar ? 5 + Math.random() * 5 : 2.5 + Math.random() * 2,
          color,
          shape: isStar ? 'star' : 'spark',
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 10,
          life: maxLife,
          maxLife,
          swayPhase: 0,
          swayFreq: 0,
        });
      }

      // Vertical ascending pillar wisps
      for (let i = 0; i < 20; i++) {
        const maxLife = 1.0 + Math.random() * 0.65;
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 68,
          y: floorY - Math.random() * 25,
          vx: (Math.random() - 0.5) * 30,
          vy: -160 - Math.random() * 190,
          gravity: -40,
          drag: 0.99,
          bounce: 0,
          floorY,
          size: 3 + Math.random() * 4.5,
          color: i % 2 === 0 ? '#facc15' : '#c084fc',
          shape: 'wisp',
          rotation: 0,
          vr: 0,
          life: maxLife,
          maxLife,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 8 + Math.random() * 6,
        });
      }

      ensureLoopRunning();
    },

    clear: () => {
      particlesRef.current = [];
      ringsRef.current = [];
      if (animIdRef.current !== null) {
        cancelAnimationFrame(animIdRef.current);
        animIdRef.current = null;
      }
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = window.devicePixelRatio || 1;
        ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      }
    },
  }));

  useEffect(() => {
    resizeCanvas();
    const canvas = canvasRef.current;
    const observer = canvas ? new ResizeObserver(resizeCanvas) : null;
    if (canvas && observer) observer.observe(canvas);
    window.addEventListener('resize', resizeCanvas);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      if (animIdRef.current !== null) {
        cancelAnimationFrame(animIdRef.current);
        animIdRef.current = null;
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-20"
    />
  );
});

ParticleOverlay.displayName = 'ParticleOverlay';
