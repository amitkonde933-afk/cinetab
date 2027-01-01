// Ultra-lightweight ambient particle engine for turning static wallpapers into live scenes.
// Auto-pauses when the tab is hidden or prefers-reduced-motion is active (<1% CPU, minimal RAM).

import { hexToRgb } from './color.js';

const SCENE_FX_MAP = {
  'builtin-shivaji-maharaj': 'embers',
  'builtin-jijau-shivaji': 'dust',
  'builtin-nandi-shivalinga': 'embers',
  'builtin-krishna-peek': 'dust',
  'builtin-krishna-curtain': 'dust',
  'builtin-sacred-ritual': 'embers',
  'builtin-mosaic-buddha': 'dust',
  'builtin-stained-lantern': 'dust',
  'builtin-rising-sun-samurai': 'petals',
  'builtin-pagoda-bridge': 'petals',
  'builtin-ink-koi': 'petals',
  'builtin-crimson-ronin': 'rain',
  'builtin-red-f1-racer': 'embers',
  'builtin-porsche-gt3-rs': 'embers',
  'builtin-seven-horses': 'dust',
  'builtin-forest-horse': 'dust',
  'builtin-jungle-tiger': 'dust',
  'builtin-crimson-fuji': 'petals',
  'builtin-autumn-moon': 'autumn-moon',
  'builtin-cobalt-spirit': 'embers',
  'builtin-sunlit-ridge': 'dust',
  'builtin-ember-eclipse': 'embers'
};

export function resolveLiveEffect(wall, pref = 'auto') {
  if (pref && pref !== 'auto') return pref;
  if (!wall) return 'dust';
  return SCENE_FX_MAP[wall.id] || 'embers';
}

export class LiveFxEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = 'off';
    this.intensity = 0.55;
    this.accentRgb = [217, 130, 56];
    this.isLight = false;
    this.particles = [];
    this.rafId = null;
    this.width = 0;
    this.height = 0;
    this.lastTs = 0;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

    this._onResize = () => this.resize();
    this._onVisibility = () => {
      document.body.classList.toggle('tab-hidden', document.hidden);
      if (document.hidden) this.stop();
      else if (this.shouldRun()) this.start();
    };

    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.mode !== 'off') this.seedParticles();
  }

  shouldRun() {
    return (
      this.mode !== 'off' &&
      this.intensity > 0.02 &&
      !document.hidden &&
      !this.reducedMotion
    );
  }

  configure({ mode, intensity = 0.55, accentHex = '#c46a24', isLight = false }) {
    const modeChanged = mode !== this.mode;
    const prevCount = this.particles.length;
    this.mode = mode || 'off';
    this.intensity = Math.max(0, Math.min(1, Number(intensity)));
    this.accentRgb = hexToRgb(accentHex);
    this.isLight = Boolean(isLight);

    if (!this.shouldRun()) {
      this.stop();
      this.ctx.clearRect(0, 0, this.width, this.height);
      return;
    }

    if (modeChanged || prevCount === 0) {
      this.seedParticles();
    }
    this.start();
  }

  seedParticles() {
    const w = this.width || 1280;
    const h = this.height || 720;
    const scale = 0.55 + this.intensity * 0.9;

    if (this.mode === 'autumn-moon') {
      // Wind-driven orange embers (right -> left, rising)
      const emberCount = Math.max(12, Math.round(32 * scale));
      this.particles = Array.from({ length: emberCount }, () => this.makeAutumnEmber(w, h, true));

      // High thin cloud wisps drifting slowly right -> left across the moon
      this.clouds = Array.from({ length: 7 }, (_, i) => ({
        x: (i / 7) * (w + 460) - 230,
        y: h * (0.14 + Math.random() * 0.30),
        rx: w * (0.12 + Math.random() * 0.14),
        ry: h * (0.028 + Math.random() * 0.032),
        speed: 9 + Math.random() * 10,
        alpha: 0.06 + Math.random() * 0.075,
        phase: Math.random() * Math.PI * 2
      }));

      // Low mountain mist ribbons rolling between the ridges
      this.mist = Array.from({ length: 8 }, (_, i) => ({
        x: (i / 8) * (w + 600) - 300,
        y: h * (0.58 + (i % 3) * 0.085 + Math.random() * 0.03),
        rx: w * (0.19 + Math.random() * 0.14),
        ry: h * (0.055 + Math.random() * 0.045),
        speed: 6 + (i % 3) * 4.5,
        alpha: 0.065 + (i % 3) * 0.022
      }));

      // Delicate foreground dry grass tufts along left & right lower ridges (center stays clear)
      this.grass = [];
      const addTuft = (xNorm, yNorm, count, dirLean) => {
        for (let k = 0; k < count; k += 1) {
          this.grass.push({
            xNorm: xNorm + (Math.random() - 0.5) * 0.055,
            yNorm: yNorm + Math.random() * 0.02,
            len: 0.055 + Math.random() * 0.095,
            curve: (0.28 + Math.random() * 0.45) * dirLean,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.22 + Math.random() * 0.28,
            width: 0.9 + Math.random() * 1.1
          });
        }
      };
      addTuft(0.11, 1.01, 10, -1);
      addTuft(0.24, 1.01, 11, -1);
      addTuft(0.35, 1.01, 6, -1);
      addTuft(0.70, 1.01, 7, -1);
      addTuft(0.84, 1.01, 11, -1);
      return;
    }

    let count = 28;
    if (this.mode === 'rain') count = 68;
    else if (this.mode === 'petals') count = 22;
    else if (this.mode === 'dust') count = 32;
    else if (this.mode === 'embers') count = 36;

    const total = Math.max(6, Math.round(count * scale));
    this.particles = Array.from({ length: total }, () => this.makeParticle(w, h, true));
  }

  makeAutumnEmber(w, h, anywhere = false) {
    return {
      x: anywhere ? Math.random() * w : w * (0.25 + Math.random() * 0.85),
      y: anywhere ? Math.random() * h : h + 12 + Math.random() * 48,
      r: 0.9 + Math.random() * 2.2,
      // Gentle right-to-left wind + soft upward drift
      vx: -(18 + Math.random() * 34),
      vy: 14 + Math.random() * 28,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55
    };
  }

  makeParticle(w, h, anywhere = false) {
    if (this.mode === 'autumn-moon') {
      this.drawAutumnMoonScene(ctx, w, h, dt, t, boost);
      return;
    }

    if (this.mode === 'rain') {
      return {
        x: Math.random() * (w + 180) - 90,
        y: anywhere ? Math.random() * h : -Math.random() * 120,
        len: 14 + Math.random() * 20,
        speed: 480 + Math.random() * 280,
        alpha: 0.14 + Math.random() * 0.22
      };
    }
    if (this.mode === 'petals') {
      return {
        x: anywhere ? Math.random() * w : -30 - Math.random() * 60,
        y: anywhere ? Math.random() * h : Math.random() * h * 0.7 - 40,
        size: 5 + Math.random() * 6,
        vx: 28 + Math.random() * 34,
        vy: 18 + Math.random() * 26,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.2,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.4
      };
    }
    if (this.mode === 'dust') {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.4 + Math.random() * 3.4,
        vx: (Math.random() - 0.5) * 14,
        vy: -5 - Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.2 + Math.random() * 0.36
      };
    }
    // embers
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + Math.random() * 40,
      r: 1.1 + Math.random() * 2.6,
      vy: 20 + Math.random() * 38,
      vx: (Math.random() - 0.5) * 18,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.38 + Math.random() * 0.52
    };
  }

  start() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTs) / 1000);
      this.lastTs = now;
      this.stepAndDraw(dt, now * 0.001);
      if (this.shouldRun()) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  stepAndDraw(dt, t) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const [ar, ag, ab] = this.accentRgb;
    const boost = 0.5 + this.intensity * 0.65;

    ctx.clearRect(0, 0, w, h);

    if (this.mode === 'autumn-moon') {
      this.drawAutumnMoonScene(ctx, w, h, dt, t, boost);
      return;
    }

    if (this.mode === 'rain') {
      ctx.strokeStyle = this.isLight
        ? `rgba(40, 48, 60, ${0.2 * boost})`
        : `rgba(215, 228, 245, ${0.26 * boost})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const p of this.particles) {
        p.x -= p.speed * 0.16 * dt;
        p.y += p.speed * dt;
        if (p.y > h + 30 || p.x < -120) {
          Object.assign(p, this.makeParticle(w, h, false));
        }
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len * 0.16, p.y + p.len);
      }
      ctx.stroke();
      return;
    }

    if (this.mode === 'petals') {
      for (const p of this.particles) {
        p.x += (p.vx + Math.sin(t + p.swayPhase) * 14) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.x > w + 40 || p.y > h + 40) {
          Object.assign(p, this.makeParticle(w, h, false));
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const a = Math.min(0.88, p.alpha * boost);
        ctx.fillStyle = `rgba(${Math.min(255, ar + 30)}, ${Math.max(20, ag - 10)}, ${Math.max(30, ab - 5)}, ${a})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (this.mode === 'dust') {
      for (const p of this.particles) {
        p.x += (p.vx + Math.sin(t * 0.7 + p.phase) * 8) * dt;
        p.y += p.vy * dt;
        if (p.y < -10) p.y = h + 10;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        const pulse = 0.65 + 0.35 * Math.sin(t * 1.4 + p.phase);
        const a = Math.min(0.7, p.alpha * pulse * boost);
        ctx.fillStyle = this.isLight
          ? `rgba(${ar}, ${ag}, ${ab}, ${a * 0.65})`
          : `rgba(255, 240, 204, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // embers
    for (const p of this.particles) {
      p.x += (p.vx + Math.sin(t * 1.8 + p.phase) * 20) * dt;
      p.y -= p.vy * dt;
      if (p.y < -20 || p.x < -30 || p.x > w + 30) {
        Object.assign(p, this.makeParticle(w, h, false));
      }
      const flicker = 0.62 + 0.38 * Math.sin(t * 3.8 + p.phase);
      const a = Math.min(0.95, p.alpha * flicker * boost);
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
      grad.addColorStop(0, `rgba(255, 236, 190, ${a})`);
      grad.addColorStop(0.4, `rgba(${Math.min(255, ar + 45)}, ${Math.min(200, ag + 20)}, ${Math.max(10, ab - 10)}, ${a * 0.72})`);
      grad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dedicated locked-camera seamless ambient scene for Autumn Moon
  drawAutumnMoonScene(ctx, w, h, dt, t, boost) {
    // 9-second calm breathing loop (2 * PI / 9 rad/s)
    const loopPhase = (t * Math.PI * 2) / 9;
    const moonX = w * 0.5;
    const moonY = h * 0.375;
    const moonR = h * 0.275;

    // 1. Soft fixed harvest-moon glow gently brightening & fading
    const glowBreath = 0.5 + 0.5 * Math.sin(loopPhase);
    const glowAlpha = (0.075 + glowBreath * 0.085) * boost;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const moonGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.35, moonX, moonY, moonR * 1.95);
    moonGlow.addColorStop(0, `rgba(255, 194, 112, ${glowAlpha})`);
    moonGlow.addColorStop(0.5, `rgba(232, 128, 48, ${glowAlpha * 0.52})`);
    moonGlow.addColorStop(1, 'rgba(180, 72, 20, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 1.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Thin wispy clouds drifting slowly right -> left across the moon
    for (const c of this.clouds || []) {
      c.x -= c.speed * dt;
      if (c.x + c.rx < -80) c.x = w + c.rx + 80;
      const driftY = c.y + Math.sin(loopPhase + c.phase) * 4;
      const g = ctx.createRadialGradient(c.x, driftY, c.ry * 0.2, c.x, driftY, c.rx);
      const a = c.alpha * boost;
      g.addColorStop(0, `rgba(68, 44, 30, ${a})`);
      g.addColorStop(0.55, `rgba(42, 28, 22, ${a * 0.52})`);
      g.addColorStop(1, 'rgba(22, 16, 14, 0)');
      ctx.save();
      ctx.translate(c.x, driftY);
      ctx.scale(1, c.ry / c.rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, c.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Low mountain mist rolling slowly right -> left between ridges
    for (const m of this.mist || []) {
      m.x -= m.speed * dt;
      if (m.x + m.rx < -120) m.x = w + m.rx + 120;
      const g = ctx.createRadialGradient(m.x, m.y, m.ry * 0.15, m.x, m.y, m.rx);
      const a = m.alpha * boost;
      g.addColorStop(0, `rgba(176, 128, 88, ${a})`);
      g.addColorStop(0.55, `rgba(116, 82, 58, ${a * 0.45})`);
      g.addColorStop(1, 'rgba(32, 24, 20, 0)');
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(1, m.ry / m.rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Small orange embers floating upward & drifting left with the wind
    for (const p of this.particles) {
      p.x += (p.vx + Math.sin(t * 1.4 + p.phase) * 9) * dt;
      p.y -= p.vy * dt;
      if (p.y < -20 || p.x < -30) {
        Object.assign(p, this.makeAutumnEmber(w, h, false));
      }
      const flicker = 0.6 + 0.4 * Math.sin(t * 3.4 + p.phase);
      const a = Math.min(0.92, p.alpha * flicker * boost);
      const eg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
      eg.addColorStop(0, `rgba(255, 226, 168, ${a})`);
      eg.addColorStop(0.45, `rgba(242, 134, 48, ${a * 0.72})`);
      eg.addColorStop(1, 'rgba(200, 74, 22, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Foreground dry grass blades swaying lightly left in the calm wind
    ctx.lineCap = 'round';
    for (const g of this.grass || []) {
      const bx = g.xNorm * w;
      const by = g.yNorm * h;
      const len = g.len * h;
      const sway = Math.sin(loopPhase + g.phase) * 9 * boost;
      const tipX = bx + g.curve * len + sway - 10 * boost;
      const tipY = by - len * 0.92;
      const ctrlX = bx + g.curve * len * 0.42 + sway * 0.45;
      const ctrlY = by - len * 0.56;

      const grad = ctx.createLinearGradient(bx, by, tipX, tipY);
      grad.addColorStop(0, 'rgba(18, 13, 10, 0.85)');
      grad.addColorStop(0.6, `rgba(116, 76, 44, ${g.alpha})`);
      grad.addColorStop(1, `rgba(218, 148, 82, ${g.alpha * 0.95})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = g.width;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();
    }
  }
}
