// Tautan Document Control & Zero-Flash Firebase Login Gate untuk dashboard_satrio_2026.
// Tidak mengubah fitur/data menu dashboard mana pun.
(async () => {
  const cfg = window.TUNAS_AUTH_CONFIG || {};
  const rootEl = document.documentElement;
  let auroraCtrl = null;

  const unlockGate = () => {
    rootEl.classList.remove('tunas-gate-locked');
    const ov = document.getElementById('tunasAuthGateOverlay');
    if (ov) {
      ov.classList.add('tgate-hidden');
      ov.classList.remove('tgate-fade-out');
    }
    const card = document.getElementById('tgateCard');
    if (card) card.classList.remove('tgate-card-exit', 'tgate-mood-error', 'tgate-shake');
    const wel = document.getElementById('tgateWelcome');
    if (wel) wel.classList.add('tgate-hidden');
    if (auroraCtrl) auroraCtrl.stop();
    document.body.style.overflow = '';
    try {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => { try { window.dispatchEvent(new Event('resize')); } catch (_) {} }, 180);
    } catch (_) {}
  };

  const lockGate = () => {
    rootEl.classList.add('tunas-gate-locked');
    const ov = document.getElementById('tunasAuthGateOverlay');
    if (ov) {
      ov.classList.remove('tgate-hidden', 'tgate-fade-out');
    }
    const card = document.getElementById('tgateCard');
    if (card) card.classList.remove('tgate-card-exit');
    const wel = document.getElementById('tgateWelcome');
    if (wel) wel.classList.add('tgate-hidden');
    if (auroraCtrl) auroraCtrl.start();
    document.body.style.overflow = 'hidden';
  };

  // --- INTERACTIVE AURORA BOREALIS + SNOWY MOUNTAINS CANVAS ENGINE ---
  function createAuroraEngine(canvasEl) {
    if (!canvasEl || !canvasEl.getContext) return null;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return null;
    const reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    let rafId = null;
    let running = false;
    let w = 1, h = 1, dpr = 1;
    let t = 0;
    let energy = 0;
    let flood = 0;
    let floodTarget = 0;
    let parallaxX = 0, parallaxY = 0;
    let targetPX = 0, targetPY = 0;
    let moodTimer = null;

    const MOODS = {
      idle: {
        c1: [45, 212, 191],   // teal-emerald
        c2: [34, 211, 238],   // cyan
        c3: [129, 140, 248],  // aurora indigo
      },
      focus: {
        c1: [52, 211, 153],   // bright emerald
        c2: [56, 189, 248],   // luminous sky
        c3: [167, 139, 250],  // soft violet
      },
      error: {
        c1: [251, 113, 133],  // crimson rose
        c2: [225, 29, 72],    // deep red-rose
        c3: [168, 85, 247],   // magenta violet
      },
      success: {
        c1: [52, 211, 153],   // vivid emerald
        c2: [34, 211, 238],   // glowing cyan
        c3: [232, 121, 249],  // radiant orchid
      },
    };
    const cur = {
      c1: MOODS.idle.c1.slice(),
      c2: MOODS.idle.c2.slice(),
      c3: MOODS.idle.c3.slice(),
    };
    let targetMood = 'idle';

    // Deterministic starfield & upward keystroke pulses / particles
    const stars = Array.from({ length: 88 }, (_, i) => {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const f = (n) => n - Math.floor(n);
      return {
        x: f(s1),
        y: f(s2) * 0.62,
        r: 0.6 + f(s3) * 1.45,
        phase: f(s1 + s2) * Math.PI * 2,
        speed: 0.6 + f(s3 * 3.1) * 1.6,
        hue: f(s2 * 7.3) > 0.72 ? '165, 243, 252' : (f(s1 * 5.7) > 0.8 ? '224, 231, 255' : '248, 250, 252'),
      };
    });
    const pulses = [];
    const sparkles = [];

    const lerp = (a, b, k) => a + (b - a) * k;
    const rgbStr = (arr, a) => `rgba(${Math.round(arr[0])},${Math.round(arr[1])},${Math.round(arr[2])},${a})`;

    // Offscreen low-res canvas for velvety, seamless aurora curtains (zero vertical stripes, 60 FPS)
    const auroraBuf = document.createElement('canvas');
    const aCtx = auroraBuf.getContext('2d');
    const A_SCALE = 0.28;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.8);
      w = Math.max(1, window.innerWidth);
      h = Math.max(1, window.innerHeight);
      canvasEl.width = Math.floor(w * dpr);
      canvasEl.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      auroraBuf.width = Math.max(64, Math.floor(w * A_SCALE));
      auroraBuf.height = Math.max(64, Math.floor(h * A_SCALE));
      if (reducedMotion) drawFrame(0);
    }

    function buildRidge(yBase, amp, seed, stepCount) {
      const pts = [];
      for (let i = 0; i <= stepCount; i++) {
        const u = i / stepCount;
        const n1 = Math.sin(u * 4.8 + seed) * 0.44;
        const n2 = Math.sin(u * 10.9 + seed * 1.9) * 0.28;
        const n3 = Math.sin(u * 23.4 + seed * 0.8) * 0.13;
        const n4 = Math.abs(Math.cos(u * 6.2 + seed * 0.5)) * 0.26;
        // Gentle valley framing center card, taller alpine peaks toward sides
        const valley = Math.pow(Math.abs(u - 0.5) * 2, 1.45) * 0.72;
        const y = h * yBase - (n1 + n2 + n3 + n4 + valley) * h * amp;
        pts.push({ x: (u * 1.16 - 0.08) * w, y });
      }
      return pts;
    }

    function drawMountainLayer(pts, fillGrad, snowColor, rimColor, rimAlpha, ox, oy) {
      ctx.save();
      ctx.translate(ox, oy);
      // Base silhouette
      ctx.beginPath();
      ctx.moveTo(pts[0].x, h * 0.90);
      for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[pts.length - 1].x, h * 0.90);
      ctx.closePath();
      ctx.fillStyle = fillGrad;
      ctx.fill();

      // Smooth aurora-lit upper snow sheen along ridge (zero vertical banding)
      if (rimAlpha > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, h * 0.90);
        for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[pts.length - 1].x, h * 0.90);
        ctx.closePath();
        ctx.clip();

        const sheen = ctx.createLinearGradient(0, h * 0.56, w * 0.14, h * 0.87);
        sheen.addColorStop(0, snowColor);
        sheen.addColorStop(0.28, rimColor);
        sheen.addColorStop(0.75, 'rgba(6, 14, 28, 0)');
        ctx.globalAlpha = rimAlpha * 0.30;
        ctx.fillStyle = sheen;
        ctx.fillRect(-w * 0.1, h * 0.45, w * 1.2, h * 0.48);

        // Soft glowing rim wash just under the crest line
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.strokeStyle = rimColor;
        ctx.globalAlpha = rimAlpha * 0.28;
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.restore();

        // Crisp glowing aurora crest edge
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.strokeStyle = rimColor;
        ctx.globalAlpha = Math.min(0.85, rimAlpha * 0.88);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawAuroraRibbonToBuf(bw, bh, baseY, heightScale, speed, phase, colorArr, alphaBoost) {
      if (!aCtx) return;
      // Continuous smooth curtain polygon + overlapping glowing vertical sheen bands
      const steps = 40;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = (u * 1.18 - 0.09) * bw + (parallaxX * 0.35) * A_SCALE;
        const wave = Math.sin(u * 5.2 + t * speed + phase) * bh * 0.075
          + Math.sin(u * 9.8 - t * speed * 0.58 + phase * 1.4) * bh * 0.036
          + Math.cos(u * 2.6 + t * 0.22 + phase) * bh * 0.04;
        pts.push({ x, y: bh * baseY + wave, u });
      }
      const peakH = bh * (heightScale + flood * 0.22 + energy * 0.09);

      // Soft body curtain wash (100% seamless)
      aCtx.beginPath();
      aCtx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const xc = (pts[i - 1].x + pts[i].x) * 0.5;
        const yc = (pts[i - 1].y + pts[i].y) * 0.5;
        aCtx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, xc, yc);
      }
      aCtx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      for (let i = pts.length - 1; i >= 0; i--) {
        const shimmerH = 0.62 + 0.38 * Math.sin(pts[i].u * 7.5 + t * speed * 0.9 + phase);
        aCtx.lineTo(pts[i].x, pts[i].y - peakH * shimmerH);
      }
      aCtx.closePath();

      const bodyAlpha = Math.min(0.55, 0.20 + alphaBoost + flood * 0.16 + energy * 0.09);
      const bodyGrad = aCtx.createLinearGradient(0, bh * (baseY + 0.10), 0, bh * (baseY - heightScale - flood * 0.18));
      bodyGrad.addColorStop(0, rgbStr(colorArr, 0));
      bodyGrad.addColorStop(0.16, rgbStr(colorArr, bodyAlpha));
      bodyGrad.addColorStop(0.52, rgbStr(colorArr, bodyAlpha * 0.45));
      bodyGrad.addColorStop(1, rgbStr(colorArr, 0));
      aCtx.fillStyle = bodyGrad;
      aCtx.fill();

      // Organic silky vertical folds (wide soft overlapping arcs, zero sharp bar edges)
      for (let i = 0; i < 9; i++) {
        const u = (i / 8) * 0.96 + 0.02;
        const fx = (u + Math.sin(t * 0.25 + i * 1.9 + phase) * 0.05) * bw;
        const fy = bh * (baseY - 0.11 + Math.sin(u * 5.0 + t * speed + phase) * 0.05);
        const radX = bw * (0.065 + 0.04 * Math.sin(t * 0.6 + i * 2.3));
        const radY = peakH * (0.68 + 0.25 * Math.cos(t * 0.45 + i));
        const foldAlpha = Math.min(0.32, (0.08 + flood * 0.09 + energy * 0.05) * (0.55 + 0.45 * Math.sin(t * 0.9 + i * 1.7 + phase)));
        aCtx.save();
        aCtx.translate(fx, fy);
        aCtx.scale(radX, radY);
        const rg = aCtx.createRadialGradient(0, 0.28, 0.04, 0, 0, 1);
        rg.addColorStop(0, rgbStr(colorArr, foldAlpha));
        rg.addColorStop(0.45, rgbStr(colorArr, foldAlpha * 0.42));
        rg.addColorStop(1, rgbStr(colorArr, 0));
        aCtx.fillStyle = rg;
        aCtx.beginPath();
        aCtx.arc(0, 0, 1, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.restore();
      }
    }

    function drawFrame(dt) {
      t += dt;
      energy = Math.max(0, energy - dt * 0.85);
      flood = lerp(flood, floodTarget, Math.min(1, dt * 2.4));
      parallaxX = lerp(parallaxX, targetPX, Math.min(1, dt * 3.5));
      parallaxY = lerp(parallaxY, targetPY, Math.min(1, dt * 3.5));
      const m = MOODS[targetMood] || MOODS.idle;
      for (let i = 0; i < 3; i++) {
        cur.c1[i] = lerp(cur.c1[i], m.c1[i], Math.min(1, dt * 3.2));
        cur.c2[i] = lerp(cur.c2[i], m.c2[i], Math.min(1, dt * 3.2));
        cur.c3[i] = lerp(cur.c3[i], m.c3[i], Math.min(1, dt * 3.2));
      }

      // 1. Deep midnight sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.88);
      skyGrad.addColorStop(0, '#020612');
      skyGrad.addColorStop(0.35, '#051025');
      skyGrad.addColorStop(0.72, '#0a1d3a');
      skyGrad.addColorStop(1, '#081529');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Twinkling starfield
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.fillStyle = `rgba(${s.hue},${tw.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w + parallaxX * 0.12, s.y * h + parallaxY * 0.08, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Silky flowing Aurora Borealis curtains via low-res smoothed buffer
      if (aCtx) {
        const bw = auroraBuf.width;
        const bh = auroraBuf.height;
        aCtx.clearRect(0, 0, bw, bh);
        aCtx.save();
        aCtx.globalCompositeOperation = 'lighter';
        drawAuroraRibbonToBuf(bw, bh, 0.50, 0.44, 0.30, 0.2, cur.c3, 0.03);
        drawAuroraRibbonToBuf(bw, bh, 0.57, 0.42, 0.40, 2.3, cur.c1, 0.07);
        drawAuroraRibbonToBuf(bw, bh, 0.62, 0.36, 0.50, 4.2, cur.c2, 0.05);
        aCtx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Broad ambient sky halo
      const halo = ctx.createRadialGradient(w * 0.5, h * 0.34, w * 0.04, w * 0.5, h * 0.34, w * (0.62 + flood * 0.28));
      halo.addColorStop(0, rgbStr(cur.c2, 0.14 + flood * 0.22 + energy * 0.09));
      halo.addColorStop(0.45, rgbStr(cur.c3, 0.09 + flood * 0.15));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h * 0.90);

      // Upscale blurred aurora buffer smoothly across sky
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (ctx.filter !== undefined) ctx.filter = 'blur(12px)';
      ctx.drawImage(auroraBuf, 0, 0, w, h);
      if (ctx.filter !== undefined) ctx.filter = 'none';

      // 4. Keystroke upward pulses into the aurora
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.alpha -= dt * p.decay;
        if (p.alpha <= 0 || p.y < -80) {
          pulses.splice(i, 1);
          continue;
        }
        const pg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.tail);
        pg.addColorStop(0, rgbStr(p.color, Math.min(0.95, p.alpha)));
        pg.addColorStop(0.35, rgbStr(p.color, p.alpha * 0.42));
        pg.addColorStop(1, rgbStr(p.color, 0));
        ctx.strokeStyle = pg;
        ctx.lineWidth = p.w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x, p.y + p.tail);
        ctx.stroke();

        const og = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
        og.addColorStop(0, `rgba(255,255,255,${Math.min(0.92, p.alpha)})`);
        og.addColorStop(0.4, rgbStr(p.color, p.alpha * 0.55));
        og.addColorStop(1, rgbStr(p.color, 0));
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Success rising stardust sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.alpha -= dt * sp.decay;
        if (sp.alpha <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = rgbStr(sp.color, sp.alpha);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Soft horizon mist separating aurora from far peaks
      const mist = ctx.createLinearGradient(0, h * 0.50, 0, h * 0.78);
      mist.addColorStop(0, 'rgba(10, 25, 47, 0)');
      mist.addColorStop(0.55, rgbStr(cur.c1, 0.08 + flood * 0.09));
      mist.addColorStop(1, 'rgba(9, 20, 38, 0.52)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.50, w, h * 0.30);

      // 6. Layered Snowy Alpine Mountain Silhouettes catching aurora rim light
      const zoom = 1 + flood * 0.04;
      ctx.save();
      ctx.translate(w * 0.5, h * 0.85);
      ctx.scale(zoom, zoom);
      ctx.translate(-w * 0.5, -h * 0.85);

      const farPts = buildRidge(0.73, 0.115, 1.4, 48);
      const farGrad = ctx.createLinearGradient(0, h * 0.52, 0, h * 0.88);
      farGrad.addColorStop(0, '#193254');
      farGrad.addColorStop(1, '#091529');
      drawMountainLayer(farPts, farGrad, 'rgba(226, 232, 240, 0.55)', rgbStr(cur.c3, 0.62), 0.38 + flood * 0.18, parallaxX * 0.3, parallaxY * 0.15);

      const midPts = buildRidge(0.79, 0.13, 3.6, 44);
      const midGrad = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.90);
      midGrad.addColorStop(0, '#122644');
      midGrad.addColorStop(0.58, '#091426');
      midGrad.addColorStop(1, '#040a14');
      drawMountainLayer(midPts, midGrad, 'rgba(241, 245, 249, 0.72)', rgbStr(cur.c1, 0.78), 0.52 + flood * 0.22, parallaxX * 0.6, parallaxY * 0.25);

      const nearPts = buildRidge(0.845, 0.095, 6.1, 36);
      const nearGrad = ctx.createLinearGradient(0, h * 0.68, 0, h * 0.92);
      nearGrad.addColorStop(0, '#0a162b');
      nearGrad.addColorStop(1, '#030712');
      drawMountainLayer(nearPts, nearGrad, 'rgba(224, 242, 254, 0.52)', rgbStr(cur.c2, 0.68), 0.34 + flood * 0.16, parallaxX * 1.0, parallaxY * 0.35);
      ctx.restore();

      // 7. Calm mirror lake reflecting the aurora glow at bottom
      const waterY = h * 0.865;
      const waterGrad = ctx.createLinearGradient(0, waterY, 0, h);
      waterGrad.addColorStop(0, rgbStr(cur.c2, 0.20 + flood * 0.20));
      waterGrad.addColorStop(0.28, '#061224');
      waterGrad.addColorStop(1, '#02050d');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, waterY, w, h - waterY);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const y = waterY + 3 + (i / 18) * (h - waterY - 3);
        const rw = w * (0.28 + 0.48 * (0.5 + 0.5 * Math.sin(t * 0.7 + i * 1.3)));
        const rx = w * 0.5 + Math.sin(t * 0.5 + i * 0.9) * w * 0.09 - rw * 0.5;
        const c = i % 3 === 0 ? cur.c1 : (i % 3 === 1 ? cur.c2 : cur.c3);
        const wg = ctx.createLinearGradient(rx, y, rx + rw, y);
        const a = (0.075 + flood * 0.06) * (1 - i / 22);
        wg.addColorStop(0, rgbStr(c, 0));
        wg.addColorStop(0.5, rgbStr(c, a));
        wg.addColorStop(1, rgbStr(c, 0));
        ctx.fillStyle = wg;
        ctx.fillRect(rx, y, rw, 2.2);
      }
      ctx.restore();
    }

    let lastTs = 0;
    function tick(ts) {
      if (!running) return;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      drawFrame(dt);
      rafId = requestAnimationFrame(tick);
    }

    function onMove(ev) {
      if (reducedMotion || !running) return;
      const cx = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const cy = ev.touches ? ev.touches[0].clientY : ev.clientY;
      targetPX = ((cx / Math.max(1, w)) - 0.5) * -18;
      targetPY = ((cy / Math.max(1, h)) - 0.5) * -8;
    }

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        lastTs = 0;
      } else if (!document.hidden && running && !reducedMotion && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    });

    return {
      start() {
        running = true;
        resize();
        if (reducedMotion) {
          drawFrame(0);
          return;
        }
        if (!rafId) {
          lastTs = 0;
          rafId = requestAnimationFrame(tick);
        }
      },
      stop() {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      },
      setMood(mood, revertMs = 0) {
        if (moodTimer) { clearTimeout(moodTimer); moodTimer = null; }
        targetMood = MOODS[mood] ? mood : 'idle';
        floodTarget = (mood === 'success') ? 1 : (mood === 'error' ? 0.38 : 0);
        if (revertMs > 0) {
          moodTimer = setTimeout(() => {
            targetMood = 'idle';
            floodTarget = 0;
          }, revertMs);
        }
      },
      pulseFromEl(el, count = 1) {
        if (reducedMotion) return;
        let x = w * 0.5;
        let y = h * 0.52;
        if (el && el.getBoundingClientRect) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            x = r.left + r.width * (0.25 + Math.random() * 0.5);
            y = r.top + r.height * 0.3;
          }
        }
        energy = Math.min(1.0, energy + 0.24 * Math.min(3, count));
        for (let i = 0; i < count; i++) {
          const c = (pulses.length + i) % 3 === 0 ? cur.c1 : ((pulses.length + i) % 3 === 1 ? cur.c2 : cur.c3);
          pulses.push({
            x: x + (Math.random() - 0.5) * (count > 1 ? 150 : 54),
            y,
            vx: (Math.random() - 0.5) * 28,
            vy: -(240 + Math.random() * 190),
            r: 2.2 + Math.random() * 2.2,
            w: 1.8 + Math.random() * 1.6,
            tail: 70 + Math.random() * 95,
            alpha: 0.78 + Math.random() * 0.2,
            decay: 0.65 + Math.random() * 0.4,
            color: c.slice(),
          });
        }
        if (pulses.length > 36) pulses.splice(0, pulses.length - 36);
      },
      burstSuccess() {
        if (reducedMotion) return;
        this.setMood('success', 0);
        energy = 1.0;
        const card = document.getElementById('tgateCard');
        this.pulseFromEl(card, 9);
        for (let i = 0; i < 42; i++) {
          const c = i % 3 === 0 ? MOODS.success.c1 : (i % 3 === 1 ? MOODS.success.c2 : MOODS.success.c3);
          sparkles.push({
            x: w * 0.5 + (Math.random() - 0.5) * Math.min(360, w * 0.8),
            y: h * 0.5 + (Math.random() - 0.5) * 140,
            vx: (Math.random() - 0.5) * 140,
            vy: -(70 + Math.random() * 210),
            r: 1.4 + Math.random() * 2.6,
            alpha: 0.85 + Math.random() * 0.15,
            decay: 0.35 + Math.random() * 0.38,
            color: c.slice(),
          });
        }
      },
    };
  }

  // 1. Setup tombol tautan Document Control (tersembunyi kecuali terverifikasi radityogiri@gmail.com)
  const OWNER_EMAIL = 'radityogiri@gmail.com';
  const docLink = document.getElementById('btnDocControlLink');
  const ccOrigLink = document.getElementById('ccOpenOriginalSheetBtn');
  const DASHBOARD_CHUNK_KEYS = [
    'dashboard_kpi', 'data_nps', 'nco_live_data', 'nco_data',
    'trade_in', 'rs_afi', 'attacklist_bekasi', 'customer_card',
    'polreg_summary', 'ar_data', 'service_retention',
  ];
  window.__TUNAS_AUTH_READY = false;
  window.__TUNAS_API_BASE = (cfg.documentControlUrl || '').trim().replace(/\/+$/, '');
  let loadedForUid = null;

  const clearSensitiveDashboardCache = () => {
    window.__TUNAS_AUTH_READY = false;
    loadedForUid = null;
    window.PRELOADED_DASHBOARD_DATA = {};
    const av = document.getElementById('tsbUserAvatar');
    const nm = document.getElementById('tsbUserName');
    const em = document.getElementById('tsbUserEmail');
    const avw = document.getElementById('tsbUserAvatarWrap');
    if (av) av.textContent = 'T';
    if (nm) nm.textContent = 'Pengguna';
    if (em) em.textContent = 'Terverifikasi';
    if (avw) avw.dataset.tooltip = 'Akun Aktif';
    if (typeof window.__TUNAS_STOP_SYNC === 'function') {
      try { window.__TUNAS_STOP_SYNC(); } catch (_) {}
    }
    try {
      localStorage.removeItem('tunas_live_app_data');
      localStorage.removeItem('tunas_live_ar_data');
      localStorage.removeItem('tunas_live_sr_data');
      localStorage.removeItem('tunas_sheets_sync_url');
    } catch (_) {}
  };

  const hideDocControlBtn = () => {
    if (docLink) {
      docLink.classList.add('hidden');
      docLink.href = '#';
      docLink.onclick = (e) => { e.preventDefault(); };
    }
    if (ccOrigLink) {
      ccOrigLink.classList.add('hidden');
      ccOrigLink.href = '#';
    }
  };
  const showDocControlBtn = (profile) => {
    if (docLink) {
      if (cfg.documentControlUrl && cfg.documentControlUrl.trim()) {
        docLink.href = cfg.documentControlUrl.trim();
        docLink.target = '_blank';
        docLink.rel = 'noopener';
        docLink.onclick = null;
        docLink.classList.remove('hidden');
      } else {
        docLink.classList.add('hidden');
      }
    }
    const ccUrl = profile && profile.owner_sheet_urls && profile.owner_sheet_urls.customer_card;
    if (ccOrigLink && ccUrl && /^https:\/\/docs\.google\.com\/spreadsheets\//.test(ccUrl)) {
      ccOrigLink.href = ccUrl;
      ccOrigLink.classList.remove('hidden');
    } else if (ccOrigLink) {
      ccOrigLink.classList.add('hidden');
      ccOrigLink.href = '#';
    }
  };
  hideDocControlBtn();

  // 2. Hanya kunci seluruh dashboard jika authGateEnabled === true & config lengkap
  const fb = cfg.firebase || {};
  if (!cfg.authGateEnabled || !fb.apiKey || !fb.projectId) {
    unlockGate();
    return;
  }

  // Reuse pre-rendered #tunasAuthGateOverlay (zero flash); create fallback only if missing
  let overlay = document.getElementById('tunasAuthGateOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'tunasAuthGateOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <canvas id="tgateAuroraCanvas" aria-hidden="true"></canvas>
      <div class="tgate-vignette" aria-hidden="true"></div>
      <div class="tgate-stage">
        <div id="tgateCard" class="tgate-card">
          <div class="tgate-header">
            <div class="tgate-badge"><span class="tgate-badge-dot"></span><span>Akses Terproteksi &bull; Khusus Undangan</span></div>
            <h2 class="tgate-title">Welcome back</h2>
            <p class="tgate-sub">Tunas Toyota Bekasi Dashboard</p>
          </div>
          <div class="tgate-body">
            <div id="gateErr" class="tgate-err tgate-hidden"></div>
            <div id="gateStatus" class="tgate-status tgate-hidden"><span class="tgate-spinner"></span><span id="gateStatusText">Memverifikasi izin akses email...</span></div>
            <form id="gateForm">
              <div class="tgate-field">
                <label class="tgate-label" for="gateEmail">Email</label>
                <input id="gateEmail" class="tgate-input" type="email" required autocomplete="email" placeholder="nama@perusahaan.com" />
              </div>
              <div class="tgate-field">
                <label class="tgate-label" for="gatePw">Password</label>
                <div class="tgate-pw-wrap">
                  <input id="gatePw" class="tgate-input" type="password" required minlength="6" autocomplete="current-password" placeholder="Minimal 6 karakter" />
                </div>
              </div>
              <button type="submit" class="tgate-btn-primary">Masuk</button>
            </form>
            <div class="tgate-divider"><span>atau</span></div>
            <button id="gateGoogleBtn" type="button" class="tgate-btn-google"><span>Masuk dengan Google</span></button>
          </div>
        </div>
        <div id="tgateWelcome" class="tgate-welcome tgate-hidden" aria-live="polite">
          <h2 class="tgate-welcome-title">Welcome, <span id="tgateWelcomeName">Team</span></h2>
          <div class="tgate-welcome-pill"><span class="tgate-spinner"></span><span id="tgateWelcomeSub">Menyiapkan data dashboard terproteksi...</span></div>
        </div>
      </div>
    `;
    document.body.prepend(overlay);
  }
  // Start interactive aurora immediately before Firebase SDK finishes importing
  auroraCtrl = createAuroraEngine(document.getElementById('tgateAuroraCanvas'));
  lockGate();

  const cardEl = document.getElementById('tgateCard');
  const welcomeEl = document.getElementById('tgateWelcome');
  const welcomeNameEl = document.getElementById('tgateWelcomeName');
  const welcomeSubEl = document.getElementById('tgateWelcomeSub');
  const emailInput = document.getElementById('gateEmail');
  const pwInput = document.getElementById('gatePw');
  const pwToggleBtn = document.getElementById('gatePwToggle');
  const pwEyeIcon = document.getElementById('gatePwEyeIcon');
  const errEl = document.getElementById('gateErr');
  const statusEl = document.getElementById('gateStatus');
  const statusTextEl = document.getElementById('gateStatusText');
  const logoutBtn = document.getElementById('btnDashboardLogout');
  const docApiBase = (cfg.documentControlUrl || '').trim().replace(/\/+$/, '');

  // Bind keystroke aurora pulse + focus shimmer + password eye toggle
  let pulseClearTimer = null;
  const triggerInputPulse = (el) => {
    if (auroraCtrl) {
      auroraCtrl.setMood('focus', 0);
      auroraCtrl.pulseFromEl(el, 1);
    }
    if (cardEl) {
      cardEl.classList.add('tgate-pulse');
      if (pulseClearTimer) clearTimeout(pulseClearTimer);
      pulseClearTimer = setTimeout(() => cardEl.classList.remove('tgate-pulse'), 240);
    }
  };
  [emailInput, pwInput].forEach((inp) => {
    if (!inp) return;
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Tab' || ev.key === 'Shift' || ev.key === 'Control' || ev.key === 'Alt' || ev.key === 'Meta') return;
      triggerInputPulse(inp);
    });
    inp.addEventListener('focus', () => {
      if (auroraCtrl) auroraCtrl.setMood('focus', 0);
    });
    inp.addEventListener('blur', () => {
      if (auroraCtrl && (!errEl || errEl.classList.contains('tgate-hidden'))) {
        auroraCtrl.setMood('idle', 0);
      }
    });
  });
  if (pwToggleBtn && pwInput) {
    pwToggleBtn.onclick = () => {
      const show = pwInput.type === 'password';
      pwInput.type = show ? 'text' : 'password';
      if (pwEyeIcon) {
        pwEyeIcon.innerHTML = show
          ? '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>'
          : '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>';
      }
    };
  }
  

  const SPY_LOGO_DATA_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAQAElEQVR4AexdB3xURRP/X3ovhISEEhKi9BZ6ERCkCxYERBFUBBQrKqIiigiogAIioH52VFQEBaV9gAhKr0GQopTQS0ISCIGQhPDNf5P37iWk3CV3JOeX+715Ozs7OzszO2/fvn3lnFD2K8wDHsJQX6CGQBWBf9X2bwsAT+mdRgIdBBoLVBKwdvOSCl0FpgrECCQL7BTYJ3BU4KzAfIHOAiYBh97+DQHgLz3wuMBWAXbWNkl/FWD+uKS7BCYKNBTIb6srBc8L/FfgnMBSgeECDQRcBIxbsGR6CZCXbZBHso65OXoA3Cdu/0dgpgCPeGdJc2/s3JFC3CHAYHhB0poCfQQ+ETgmQPo7kvKo5pAvaNbm4mxCzUpuaFTNHRXL5Y4FcLTZJJxDBBxyc9QAoN6fisfnCAQL6FuIvzPqV3VHRIgr2Hl6QRbCYJgk6F6BuQKPCFQWyLHVqeKG4T0CseSVSoj7LAo7362KDW+G4/CsSByYEYlRvcohwJsqqGrusv9IYICAw226FQ6m+Yei7yABtVUp74J3Bgbj6IfVcOyjatgyMRz7p0fgzKfV8NPIiujcwAumAs7WgdKZ97TwwYePVsAh6eTtk6ti4gPlcVs9L3i556zItsb0DcLWiVXR/GZ9sCATA5IBpnRylJ0jBkA/ca4+5A7q4K+O0Ke6B6BCQM4zgI+HE7o38sYvL1dCzDtVMfg2f3i6sa9EgmGrVsENz98RiIfb+6HS9cO8gdOMMhAot0EEBwBFd5X9DIHrGxBiad0cLQB8xZFTBNQ2pKM/Zg0Jgbd74WbwPD5TeA/OjMRrfYLA4FBCZLftUCrajD6GZz6Lw5X0a0KxbPP3csLnT4QaTzXtpGYTgVK/aQoW7jmNs3Skd4kaYQKIlHP8ZBn2CxrayZcbgnyd8co95bBnWoQ64p2yj9ermcCHy5MwbXFi7ioF5jlf6NPSx8hztzFT2nFHDADl0ye6BuQ5nKtCC3Y8XfCcv+GtcLStzeWDrErBfs5ZiBX7vq04MOkVOuuYAyCOFAAm8edtAmrjuV0hxdw1lHP4itcqY9noSvjh+TAZFfytltiqhqdxkllPBOgTA8FL9eZIAVBdPKl6h0dpVCjnXEKx0da+rhfuaOpj7EiLJfOS8KZQN42fiMMsDjlSADTVPNwkSr/80kglnjaJynHQO8xE0JECoLHWy41zOlsjl2jauFqOoCwLADv0hj4CNIrM4Ww7NGW9yFxBqetqvaQbW8NRRgBOzfWbObmcfWM9lk9rDSM8jOsBtYTNW6DUbbkVcpQAqC2KK4fyhkxogItkS9fmJUvGteSmUbZWDNjobLxUJ44SAPqQ2qQUTgC1HnbEiaCjBIA+AWwUmWO2rfm+VKSNHHAi6CgB0ETrYa7pa3hpS3Ppputc2vQ06uMIAcAVHz6Tp/TuN/UUop44jDsnnsTob+Px/bpk7Iy9gqQUWcxXHPbfJUpbMdIm26YO1IU6dXqDDyDp7esLVzqlFCKOEAD1xG85rvuOn8vAsh0pmLwwEQPfP41mLx1FhUcOIlSgueD3TjmFZ7+Iw/h5Cfjgv0kqSFb+eQnbD11RsOd4Gg6fTc8BpGnl5GXnzlqWhHHzzmH453Ho++6p69ph29SBulAn0dO4celaP3UZC0oT7ggBoA+l/h4meLjQr3m7UDsyF2y+CGPnsaNuf/MEWo46qiB6xBHUfDo2B5CmlZOXdYxBtHDLxUJHGupWzjOHS3Xd89a45Kk5tC15dfLUQL8CeOEWb5wdFYIdTwRhdm9/jGzjjZ413VEr2AXerqY8K9uD6CVtsc0eNdzxguhAXbaLTmdeDsH4Tj7GJpsYMyWJ59e2IwSAPow2ruQKZ+nn6uVdcE8dD4zp4IPv7g3A1seDVGDEjgjGmsHl8KUEx+Suvni5nTcebeqFPnU90KGaGxpVdEV0mCvqhLggMtA5B5DGsibSBnlZh3Upg7K+uMcfq0U224iTIGSb3/cLwOuiA3WpITq5iDcbinyDs8sCwOCMoqA899dlRel35HIuyTkg2NsJ7MDedTzweHMvjL7VB1O6+4Kd98uAQPwxpBzWDi2HzcOCsPvp8jmANJYxgMjLOqxLGZTFgGgqwcE2cjSaK1NbgoungmxypKTBAqV2k5gtkm683TlOam4UOCmQIcBnqWwNl0WuqwBuliPMT1bbiJdmcBWPMggMOvJFElv7hfLoc/qefcC+YJ8YmrUMFXUtY8zmuknSHwX4xsxoSZsL8BEtLn0Kar+tUUUX+wm3seTosBuiK31O37MP2Bd872GemBIlYPFmTQDwUactIrlEnnnj0C5tO8QWLXONElCUZ8l7pF0GQk9JLdosDYBuIm2JQIAATCYTQiOi0LBdZ7S9+350vO8RdLp/cLGgY79BaNHtbtRtdSsiajdA+YpV4OyiRn82ic3H0rFw7xWcTM5U+dK4O30xE7/su4J1R9J09ZxdXJQttIm2tejWC7S12P4Sn9P37IPQqlGqT7Ib9ZWUo3QXSQvdLAkADvvfiiQOOfD08UXzrnehXqv2CK4UDndPL2PjwmbZlpl5FYlnT+PQ7h3Y9usSrPphNjYu/Qm7169G7J6diD95DFcz0nVhc3en4v65Sbh5ShyqT41Hf8HfWZuCn/akYteZDFyy4nFuXWgRkdSMa9hzNgM/S2dPXZeCB+edR81p8Yh6Nw79vk/Ct3+m6pKvZmQoW2gTbdu49Ef8Nm82tq1aomynD+gLvYKFiMlkUr5nH9Rr3R7Nutyp+ia7Os9B3wleTaDAzanA0qzCSZKoZ/HY+WzINzBISNZvNPTs8SPYte43rJ73FbauXISDf25DwpmTyLzKOY1lMk9cuIoFMhqM+fUiHvjhPFp8eA7Bb55VgdHli0Q8PP88RixNxltrUvDx1suqo347lIatJ9Kx41S66rzDiVdBOHo+K90Xl6HKtp9MB3kX7b+Cz7dfxsTfUzByWTIG/Xge3b5MRC3paLbV9INzuE86e/TKi5j3VyqOiRzLtIcEdgYSTp9UttMH9AV9Eie+oY8slWPk8ytXHs0632EMAo7WE408eeGFBQBnluqcbzKZ0KBNR7i588osL1H50y4mJWLPpj+wZv432Pn7Cpw+clA5IXeNahVc0aelL17tHYRvngnDtknhOP6faurNHr6Px8e3vQq4EmBgrJXhl6PFB5svYfzqixi++ILqqB5fJaLdJwm45T8JYOfVnR4PAjuUaeNZ51RZm48TQN57v0vCk79cwBu/XcTMTZfw/a5U/B6bBgZMJufguZWXPHWjji/3Kqd0pu60gbbQpt4tfdT7DMKaY+MoQZ/EiG/W/PgN9mxei4vnrXs/gQLdPDxR/5bbjCMy5wT6fRTy5IbCAqC3VqFC1Wqw9si/fPECdv6xEhuWzMeJg/uRkZ6miVNpjYpueOb2QPU4Nt/p2/teBL5+JhSje5cDnVU33B18ArhzAy/wfTw+vs2XNddNqKLe43uuZyB6NPbGzWFuyONFUNWGPXZsKyrUVb129myPQPV20h/jq+DsZ1Ggjq/3DQJ1pu60gbbQJgbCvukR6h3Guc+H4enuAaguPjDqmJGWhhMH9mHD4vniu19BHxrLC8M5ElQI5/KD4tQmhiqT166wAOikVeJEQ8ONKaOXw/jan+di5befYsWcT3Qg7eyxWCM7+CbNpAHlwc7+c0pVEOfj2HyrNwdjPhk6nw+F8D2+t/qXx/wXKmL31KpImh2FXSKPHcAgmvpQMHgkPnKbvwqSDvW80KaWJ/iad8MId3UkRoa46ilpLCMPeRlYgzr4gzKmiKzZT4Vi+auV1XuIiV9GqTeL+OLp2w+UB9todpMHXLlMmY/eRnKFAGfc2dQHfLOJOu+ZFgHKqV2ZT5SbOc8eOwz60OhT+pg0+jwzn9Nmrr7qZJZ4PVZYAIRrVRhZGq6l7HxtMsNIvXYt77GRr1/x7du1cpTwzVse9dVkuNfk2CKl83k0cQjmaeTxrgHgkch3BxkkS1+phJVjKoOveW96Oxw8Eo1AGsvIQ17W+WBoiJLBt5Dube2LdnU8wXv+bi48sGyhdZYMjiYcSXa8UxW/j6uCu5v7gD7LKs25p4/p66zJ89I85065+qpqTgk5c4UFQIjGzvOLhmspZ7bn47nQpVGuT/kKNV/XnjM8DE3lKLmeo4xi9AD99d2zYWBAFuavpPgziN3zp7G6wt3kykwhWbsKWUne+8ICwFmrZjJdH/WnYg9qxaj51EjcvuUA/G7mxzeyyAPb+eG3sVXA82AWpWxvqQf4kYvVYyvjgbZ+ehW/6rWUj2s++YJOM/aBRjSZcvSV3odauTEtLACMvNfhqSnJOi1q4FA4ubri4pFDOm38feXhXKwWdFH/lwjnOxPuN19ypxw5rHxMX2sOuXzR3AcazZq0WN3D85HWGDufuE/kTUwUDPv4DE4mWH59ryqV7XQPnBDfPfaR+RTrE3WzKnNyM08Wr13LVLTcO0vzxQqAvBrh8GRyyhK7eFsK6jwbi1e/O4eDp9PzYi+j5eEB+mr0t/GoK75buiNFcdCnNZ8YoXBb7rJ6yoYSK7TpgIZvvAvn7InIpSvXMGlBAmoPj0XrV47hvcWJ2Hs8DflcMNhQE8cRRV/wmcRpixLRatQx5Ss+a0jf0QoXL29Ej5+KkNa3MmtTsHkAULvKPXqh3dylCG7Rhlkdth5Mxciv4tFwxBFUefSQetByxtIkkK4ZqzP/i5GUK5nK5veXJCkfVB56CHwm8cWv48HP1RhND27VDm2/X4pK3e8ykm2G2yUAqJ13lQhZo/8abeb8gopdesI51xJynKzn80HL57+MUyND0EMHUOuZWNwz+aQ6ZXy3Llk540zSVYpzSKDuDO5v1yaDQzpt48Oo5R86qGweMTsO9EF8ck4b6atKXe9A2zmL0GLWbHhXKfBSvli+sVsAaFoF1K6PxhNnoPOq7Wj01nSEdeoON/9ArVhPub5+6Ew6Fsm8YZKcMh58/7QaDsMfOwS/AVnBwefuB808jddkTsHHvef8kQyeI9fvvwwOoacS5a6gnHJ0oTZGOEqxDbbFNpdsTwF1oC6vik7UrePY4+ppY+pM3Xnae2jGafUIO23j4+i0NbdqbgHlULHT7Wj09vvo/Nt2lfrXrpebzeZ5uweAprGLtzcqdbsTTSZ/oAxsN3cZ6rwwRg1tvHIwOeV/ucovdzE4ft9zGd9Ip0+UAOGz+g9LMNw18STajzmuhtCIYYcR+OAB+D5wQL0jwKNNA747oD32zU7qNuEEjECaVk5erR5Tvm9AmZTNNjhcs827J50EdaAuDFrq9sfey2AnU2fN9twpbfWtdjMq33638gF90UU6vfHkWeCRz3N+7jr2yt+wADAaYJKrBC5qVOs/CI3efA/tf/oV3dbtxi1fLUDDce/i5keeQNhtXY1VrMLT5H493xFgR2iwM/aKeimEL3+wk1btugQjkMYyAnm1ekwpizKtUsLATFtoU/S4CozywAAAEABJREFUKWjz9UJl660/rkT0hGmgD+gLuYVnqHHj0BIJgLzM41VDYL1oVOnZW60qNnn3oxxs9Vu3R62mrXFT/caoWrMeKkVVR0jlqggMCYWvDJ8eMlN2dXOHs+EpohwCbJBxkYUuV5nLeHj7qDYDQ8IQInOdSlE1ULVWPaUbdazfuoO5NVmVoy1cKa3c8x4E1G2oXyGZmWyHWSup1ARAYYp7+viBNzmCwiojtGo1VL6pFiLrNET16Oao3byNelahUfuuaHJbdzTvcieaduyBxh26oWHbjmCH1GjcUm/Cx8sTy2dOxIpZkxQQJ01jIG/9WzpI3U4iozuaduqpZDbu0B2Nbu2CBnLPnW1Wj26GyNoNRJeaCA2vBupGHT19fDVRpT51mADIvHrVKmc6OTvDxdUN7p7eYIc4S14TUCsiHJ2aN0bHZo0UEK8ZUUUrBnk9vX2lrpfIcIWTnLL0QgsQ3iW1gK1UsDhMAFy5fKlYDktNuajXr161so5rSI2q5gAw8mrl1qRpqcXT1Zq2isvrMAFw/lxcsWy9fMkQAOHXB0B1A83IW5RGi6trUdosah2HCYAzxw7jGtdMi2ip8ag2Hu2aOCPNyKuVW5pSxzNHD1vKXuJ8DhMA7JSTh/4ussOMt01rGM73mkAj7bLhdKGVW5ry2cfUSymWspc4X6kOAONtT3rq+MH96oli4tYAO1/rFDdXFxgnfJqcGjIvcHVxUVkGW1GCgA9nMACUkOxdbhuyyaUmKdUB4CIz+ByeklPAkX27sXfLOiSeOYX0tCs5inNnOBwnJ57DPzGb9SLO+D3c3PS8hni6u+O2ZtFaFv/s2AzWpQydmAdCHagLdTq6f/d1HNfZcB2HbQhFlVIqA+Dy6ZPYO30iMgwTt8iKobqNFxLi8bd06vbflmHTfxfmC5uX/6yesdeOZh7h44Y9rMvJjYx77GGQh/TLKcmqLmUU1AZ1oC7UifUIRl1pA21JlYBlWWmDUhUAmRkZ2DfjHay681Yc+GwWMtPTdX9NHv4onn+gDziE60QrEB71X497GdE1bsq3VpPa1TH7jRdB3nyZCiigbiMG9MWkZ4bqXJlpacqWVXfciv2z3gVt1AtLAVJqAoBHyPpBffDPJ+8j88r1Q/vhE6fwjgTB/vlf4LUhA9CsTk0EB/oX6EKTyYTKIcF4+I6uiPn2I/Tt1K5Afhb269weO+Z8hId6dlF1TSYTyfkCdaAuY4YOxN8/fonJ0vmHRNfcFa5eScXf/5mODYPvRerZ07mLSyxfKgLg3LZNWNPvdiT+uV13RIvqHni0k7+eX7fzL4VHyKlg7KMPYtOXM3B2xXxc27oyX8jcsgLHlnyLz14bgRqGhR4lqIBdTblK+HzMC6ouZRTUBnWgLq9LAFQNq6CkrovJ0pUZ2kBbiBMSYrbi937dkbBjC7MlDiUeAAnbN2PTkw8hTSZr9Ab/1ev9R0KwemwV9U9epBF+3/4nMqxcDma9Gw3pchr7I2aX3uyIOwOVLbTJwzVrNLmScA6bnngQCTu36XwlhZRoAPCI3/TUQ7iavcxbzsdZ/VnjUDnyOfJWDXaF9gZRwoVkrNxkHiFKymGFtbti0zYkiq7kuynUFeHlXdWdXtrEP6KkjSzLkLWCTY8PRNLuGGZLDEosAFJktYxHQUZK1qIJ/4fvt7GVwf/fMXqDr3lp+dmLV2hoqU2NOvZumfOuYOuanqCNtJUGZMiC00YZCS4dP8psiUCJBACP+C3PPYr05AvKaB4VS0ZVUu/dKYJhN6Cd2Yk/rFyDI6fOGEpLFxp78jTm//qHrtT9bcy6a0S+W7hYbKXNpKWfT8KW54bqoyBp1kBxeW98AMhiToxMsJIP7Fe6u8t58YcRYde9Jq0KZXdzmBtureMlGNQc4O0vvlN4ady99cW3Skfq1r6uF/j6O/HcQPr3z4WBtrPswt97sfONl4jecLjhAXDkx29xcvki3dAPhlbALTI06oQ8kJfuDtSpH/+0GLsOlL6bLTF/H8SnC5bqevKDFnomD4RvMc8YHKKXnFi6EEd/+l7P3yjkhgbApRPHsGfKeN22Ae380D+PYVJnyEZ4NNFhzF7NzMSQ8VP0I420kgbO/IeMfxfUjbpwxNL0ZT4/GJjL/r/eeQNcBc2P3x70GxYA16TjYsaMQEb2pI/vxE97ONhim94bFKJ/gGHT7r144+OvLK5rb8bX/zMbW/dk3anktwOstYu+oI4ZMincKadHue/N7A2BGxYAR2XoP7d1ozLKWVr94slQ+HgIoiiF7/j1jOfvMJ8Kxn/6DeavMk+4CpdgH465K9bgrc+/1YVTx1q5vvShF+aB+Ho6gb6gT1gct2ktji78gegNAct7oBjqcKa77/3JuoRhXQLAT6roBAuRV3uXAy+lyM67dANfexurt+1ktkRg1ZYdeOj1SXLAXlPtcy4z+p5yCrdmR1881jlAr7Jv+tv6FZJOtBNyQwJg38x3kJb91SteA4+9N6hI5rg4m/DV06EIC3RR9S+lXkGP4a/g1807VP5G7lZu3o6ez47G5ez7Fvw3M36biDoWRQ/6pHJQll1cKeSNo6LIsbaO3QOAl3tH5s3R9ZryYLBVQ79eMRupVM4Fi16uiEDvLNVTLqei29Mv4+OflmRz2D/5cP4v6P70KDAA2Rqv6XltrwUmadYCTwXvim+0erFzv8bFwwe07HWprQhZXrSVtDzk7P9wKq5lZj3SzY8s8YtgebBZReInZ35+uRLoeFbkLHzohCnoP/pNJCWbH/5kmS2Bsu8bNQHD3noPbJOyg3yd8fNLFcE5CvPFgbua+UC7erh2NQP7P5haHHEW1bVrAJzf9xdO/bpMKcKvXk0eYPmsX1UqYMfzJpdVw8tnDZtknbNsFer0fQRcjuUcgTRbQGbmNXy5aDlq9xmE75b/povkvYrVsnxd2Mec9AoWIJMHBoO+IuuplUvARSLi9gK7BsD+D6YAsvJH5fvd4osGEe5EbQY1K7lh/Zvh6NLQW5d5Mu4cHhwzEdH9HwMDojh3EFmXMqL7P6ome6fiE/R2ukZ7Y92EKvmuYOqMViINxUf8JB2r8dLZ3nMBuwUA73KdWbOSdoCXOIWtjCnGIuz4Nc6FL1bM8ewAxeyUlTmeEip27YunJs3AfzdsBecLLCsIyEPeJye9D9aljD//OZSjymOd/bFgZEWw7RwFNsrQV/QZxZ0WHyb9Zb8rHbsFwL5ZcvTTAoH7bvFTn3MV1C4bbx275vPxxrjE85gxdwG6PvUSAtvfhfr9hqD3yLF4YuJ0vPT+JwqIk1bv3sGKh7wz5y4E6+alMNtim3mV2YJWvaIb6DMlS0bQfTPfVag9dnYJgIuxhxC3fo3Sl5dFjGiVseMu5vAVXfqECTJRGzYMISHmtXYWcuK2S+4jcAFp1g8/Y+KX3ykgTtrug7H65I78BMoYJrIok3nCzlhzW8zbA+gz+o6y6Uv6lLitwS4BELfRvEJ3VzNvaEudtlbeKM/4mZVWrVrhxRdfxPr16/Hxxx9jwIABqFOnDlyyn/s31suNk4e8rMO6lEFZLVua3y6Ov5B1VZO7ri3z9NmdTc1zG6NPbdmOXQLgiuE9vgZVbTvxy8/4jKtZq3Esd8t+7p+d2alTJ4wbNw6LFy/Ghg0bEB4eTpY8gWUbN25UvKzDupRBZldXVyYKMjJVYvddvXCz79IS4lV7tt7ZJQA8ypuH3j+PpNla5zzlmUwmnZ6Wdn2bSUlJGDJkCI4eNT9984xfAxC0iiwbPHgwyKvRtNQo09ySVmqf9M8j5lONe3nbXUIbtbVLAAS3bAP1IByAeRuT8dmq84LZdwsNMH9jKC4u55vEZ8+eRb9+/RATE6OUYAe+GtAUowKaKCBOGgvJQ17WYV6D+HjzERgaaG5LK7d1yo9PLdicvaglwR3csq2tm1Dy7BIA3uGR4Bev2IJMYjHsP2fRZORRDJp5Wn0C7sPlSeBXRGNkMsXPxZGvuMAlYk3GsWPHNBTHjx9H3759sW/fPkVzggmTyrXGk371VZ474qSxjHnysg7rMk8wyqwsy9GkFRdoO31AX9An2pfGGouvHhZfyfqTaqJi5x7gZ/dUxsY7JxvL08XVGzUOftVr6fldR6+AX9GatCABz3wWh16TT6L5S0fBjyT6Dzigvo6pfQZu+pIk0Dl6ZQsQrsppbAcOZK2hM+3Tpw9iY2NVkavJCbPKt8NAn5oqb9yRNjOoHchDOuuwLmUwr6XEI0LM8wHmCwPawi+kDpJOpY21h8eCNtN2+oC+oE8miW/oo93iK02mf806qD9qvJa1eWq3AHALKIfWn89TX8Fy9vQqUPHU9Gs4eDod2mfgXpgdh9rPxGJZ9ndyC6ycXRgdaZ4w7d69GwQexadOncrmALxMLgh1Ns+s9YJsJNzFF94m1+wcwLqUQVkErSA60kNDC02XbE9BLbGFX0hl59JG2kqbC6pMn1Xr/whafToXrv4BBbEWq8xuAUCtXLx91Hfwaj39IrM54OYgZ9QKdkF+fwd74XIm7pt2SgVGjor5ZPg3MlrR9u3bcd999yEhwbx0y7LzmWnoe3YZ5qccZDYHLLx0GL3OLkFSpnniRQbKoKwdO3Ywq4B/LaOQQnbs6P7vnUKy2JIXK22nD+iL3OX0WZ0XXgN9mLvMlnm7BgBfftg+6hnsnjhG19lN7um/2t4HWx8vLxCEUy+F4MzLIdj2eBB+fiAQ0273Q0T2hO7SlWuYuSxJr1sQwucMKmTXS0lJQXJysmL38/PDyJEjERQUpPJp167iiXOrMeX8DmgXju9d2IlH41fhipSRKSAgAM8++yx8fX2ZVbIok5nQABcY5xuk5QfT5VRGG1geKRNH2kYbaSttpu38F/It4gv6hL4hL4E+2/HKcLs/Lm63AODDjese7o0TSxbQHgUNQl3UP3i/1NYbLoaWfdxMqCmjwW1RbhjSxBPv9fBT/NxtO2T+E0bmCwI+jGksZ6dPnToVXbp0wYwZMxAZGamK2fETz2/HsPjVeFyC4c2krXowcC2AvD169ADrUoaqlL3rUM8zGys82W7QfbrYRNtoI22lzZoE/uE0ffL7kHKoV8FFI+P44p9AH6aeOQWdaGPE0A22k3x+726sfeBOXNi/Rxc6tKkX1gwJQl2DgXphLuSyzAk0kpuLdoGmUfJPO9Y3zzV45E+bNg0RERGqApd02aFOhk++/XTpYI7TActYJywsTNVhwLCOb/ZIQGLH+t5MLAKj7pcMNuVXmZ3PIBgsB4HGw1vqf4gvmWo0W6Y2DwC+9bphSD+kZv+ZFKObQ9/U7r4gbonyP+8zH/Utqlt+xHWsZw6Ay5cvg0O5sb0TJ04gMzPTSMqBs4wTPyORMiiLNLkch7EN0gqCljU89OKFe8026cQ8EJ4G3pPTIP2ljZKpcWdAnybEbM2jRvFINg2A+M3rsXHYAKRn/49NoKcTfh4QqIZ1S9VMkyXdxfvNE7G7m/lYWhV8LmC97HcAAAhtSURBVI/301khPT1dLf0S18A4kYt2q4D7vWsrIK7xxMTEaKhKuTSckZGh8MbVPKDNMxShkF2v5r46B22ibTqhEIQjJucL9CFZ+RodfRu/ZQOzNgObBQDv/295djCupl5WygV4OOGXAQFoG3H993gUQz67Xw+m4XzqNVUaGeKq/uhRZSzc3WUImLVr1+aoZQyAbp7V8JhvtALiGmPuAFizJuuuJsv5f35MLQVeLUSFuip22rTqUJrCLd21i3TD0gcDEeSV1U18p3LzUw/b9NsCWZIt1agAPr7lmiGzb7JQ4WUPBSI6LMt40iyFn/aYj37+2aSl9TQ+Yydt3rwZV7Kf2uVRbLyWb+QWqlWBEd+1axfIy8LU1FRs3Woedo1351huCRhHsB//MttmSV3y1JM50+KBgSjnmdVVPMA2Dx/MIptAllQbiOKz/xRDRakwFWfeGuAQuWh/ql7lnhbmIVQnFoLUrOQG7cUMdiCHcFbZu3evHgyVnX0R4myeLxCvJDTysQ6Xgonz7qEWQLwzd3OYG8lWgdEG2kYbrRIgzPTlEhkJ6FvJQvM18eKCzQKAinAC810/f1Bh5q0FDpEcKlmvWgXrh3/WIxj/bHH58uUk6TeCmGnkXoFJDmhsoGmnihUrVug8/dtaH4yszNMAT2XEaRttJG4t0Kf0LX1sbd2C+G0aAFNkpt863PqjRFNw/VHzV8F6Nbd88qfV19L+bXzVc4jMb9myBYmJidA6lbRow/DPPMFIIy9XALXhn0/m3H+LeW2C/NZArxY+OvsGg406sQDEWETf0sdGWnFxmwXAsGZeeLiRZ7H0OXgua7ZNIY2jzJdQzFsDfEFDu16/evUqli5dij17stYkuKpgnPVrckljGfM8XbAO6zLfSdYXKmSvMjJvLTSKNNtyKOGqtdVz8NPH9HUOYjEyNguAt7sUbYg06l4++20f0o7Fm0cD5q2Fge3MR+w333wDXhZSRoSLP8o5mTuENAJpLCPOhz/mzJlDVMHAW82yFMHK3fFzZluMNlopRme3ha81YTYLABcbSGpRxU3TC9MWJ+G4YUTQCyxEejTx1t8c4sROq2ac8Ws0LTWeBrQ6fPvo9kaWr/5psrSUNtAWLd+8svVXRlpdLbWFrzVZThpSlNRk0gZNoCiz29xt9qrjjoq+WSqdTMjALaOPgX/PlpvPkjw/yda3lfncq9XhUK/hudNGsjiUm9a3la/+KZfcZYXlqTtt4F/NkbeSnzPuFhuJFweuyGKZVt9kyvKXlrc2LVZtD2/zsP/e+kvFDgJ3uVP4Td8AeGSv/9Nxnd84Af4vn7WGkX+A4TTAvBNMaJhHJ7OMwDLyENfA+JEqjWZJSp27jDsB2kB+2vRNX3/QRuaLCjzQ6GutPv8OR8OLkjoVpZJWJywiSkPx+qqLCBx/Ft5jzxQL2n+agNSMrJVACk+XaOf/8rn3+wfWAv+0kTI0yJR7fj3O/oC2p7/JE1hGHo2fKWVY2y75qXOawQ7adOsnCcXyDX1LH48VX1M3QljkTUyKDMUKgMg6DRBQ/vpr6iJrU1bRKg8EBFdARK36VtXJzVysAHBydkHj27ohql4jePn6w2QyzwlyN1SWt84D+XGbTCbl66j6jdG4Q3c4OTvnx2oRvVgBwBYYBNUkAFr37IOO9z2CTvcPLgM7+oA+pq+r1Y0uduer/uOuDP5/PVDsEeD/13X/DsvLAuDf0Y9FtqIsAIrsun9HxbIA+Hf0Y5Gt0ALASyS8IXBAIEOAKzEEQbO2FXM+QRk4jg+yek3fsy8J7Fv28VgpUbduGQDs/F+F8KoAl/aKd2EpQsq2onvAzjXZt+zj16SdlQLqQbOXBGkhULb9f3mglZg7kiPA/YKorV2PXnjh3Q/x0rRPHAKeGDsZsvwI/kxOTugy4FH0fnqUXeGep16GX7nybFJB174DHcJX7FP2bbvb71Z6Z+/6MwAisjNo1r4znGV5V8uX9tTXPxDhUdWVmvym3taVi5CeZv2Tt0qAhbvd63/DhYR4xe3q5obq9aMV7gg79m2z9l2MqkYyAHheUEQyKMSBdu1u7wUe/VT53KkTWPX9Fzj2919ITcn+ugYLigkZaWmIP3EU636Zi/3bNurSmskB4+VjviWuF5RixDnnh7JcGAClWN3CVasUGYX2PXvrjMmJ57Bp2UIs+nQ65k1/0yaw4MN3sHr+1zhl+HhzZM06aN3lDr1dR0UYAPpTihxGHdEQHond+j0IN3d3+6tvMqFhy7a455En4STzDvs3aNsWcvXxVQbAWa2JlOx3+rS8I6UNWrTBo6+8KUdlT4SFR8DdQ13m2sQEF1dXBMq9d7bx0HOj0fXegSDNJsJvsJCLyTk+2HWGAXBU0+H0sVgNdcjU288fbbrdiQelk559+32bzc5HTP5AgmsCOMqEVqlqF9/cKKGnjubo4yMMAP31lz3bNt0oPcraKSEP7Nm+2djyCgbAPKFwmRB7d2zB6eNHJFu2/Rs9wKN/v/kbA+zzeQyAnWLsTwLgnyws+PwDXHLguQDtKIPrPZCSfAELvvhA9XF2KQ/8XQwA5kfKTn2NKelcPGZPnQBHnw+IPWVbtgd45M+e+ibOJ5zLpiBRkBcFoAUAv5vWTwi8WwQGwZdTJmDhlx/hn10xuHg+CbkuH4S1bCutHmBfsc/+3rUDC6QPeUCfz169FJ3Zx+zrw4LrAUD8v7K7XUCNBDwdcE4w/9MZmDFmBCY+NxRvDx9cBg7gA/YV++zHT2din8zr2JfSr9wuyI43A5ZLqjZtBFAZ2bGgsaQ8P3CSIGjZ9i/wAPvyB7GjocAiAX3LHQAsOCS7PgJk5kMi/CrRScnrK4aCl2028oCdxLCv2GfsO/ZhA2mnr4Aa9iXVt/8BAAD//8ej+eAAAAAGSURBVAMAv8BRQcCnvvEAAAAASUVORK5CYII=';
  let lastRejectionState = null;
  let lastRejectionStateMsg = '';

  const escHtml = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const triggerErrorMood = () => {
    if (auroraCtrl) auroraCtrl.setMood('error', 3200);
    if (cardEl) {
      cardEl.classList.add('tgate-mood-error');
      cardEl.classList.remove('tgate-shake');
      void cardEl.offsetWidth;
      cardEl.classList.add('tgate-shake');
    }
  };

  const showSpyErr = (subtitle) => {
    if (!errEl) return;
    const sub = subtitle || 'Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.';
    errEl.innerHTML = `<div class="tgate-spy-row"><img src="${SPY_LOGO_DATA_URI}" alt="Spy" class="tgate-spy-img" /><div style="min-width:0;flex:1;"><div class="tgate-spy-title">Oops, you're a spy!</div><div class="tgate-spy-sub">${escHtml(sub)}</div></div></div>`;
    errEl.classList.remove('tgate-hidden');
    triggerErrorMood();
  };

  const showErr = (msg) => {
    if (!errEl) return;
    const clean = String(msg || '').replace(/^Firebase:\s*/i, '').trim();
    errEl.textContent = clean || 'Login gagal. Silakan coba lagi.';
    errEl.classList.remove('tgate-hidden');
    triggerErrorMood();
  };
  const hideErr = () => {
    if (errEl) errEl.classList.add('tgate-hidden');
    if (cardEl) cardEl.classList.remove('tgate-mood-error', 'tgate-shake');
    if (auroraCtrl) auroraCtrl.setMood('idle', 0);
  };
  const showStatus = (msg) => {
    if (statusTextEl && msg) statusTextEl.textContent = msg;
    if (welcomeSubEl && msg) welcomeSubEl.textContent = msg;
    if (statusEl) statusEl.classList.remove('tgate-hidden');
  };
  const hideStatus = () => {
    if (statusEl) statusEl.classList.add('tgate-hidden');
  };

  const showFriendlyAuthError = (err) => {
    const code = (err && err.code) || '';
    const msg = String((err && err.message) || '');
    if (code === 'auth/popup-closed-by-user') {
      showErr('Jendela login Google ditutup sebelum selesai. Silakan coba klik lagi.');
      return;
    }
    if (code === 'auth/unauthorized-domain') {
      showErr('Domain website belum diizinkan untuk login.');
      return;
    }
    if (code === 'auth/network-request-failed') {
      showErr('Koneksi terputus saat menghubungi Google Login. Silakan coba lagi.');
      return;
    }
    if (
      code === 'auth/operation-not-supported-in-this-environment' ||
      /missing initial state|sessionStorage/i.test(msg)
    ) {
      showErr('Browser membatasi sesi login. Silakan buka tautan ini langsung di Safari atau Chrome utama (bukan browser di dalam WhatsApp).');
      return;
    }
    if (code === 'auth/too-many-requests' || /429|terlalu banyak/i.test(msg)) {
      showSpyErr('Terlalu banyak percobaan. Akses diblokir sementara.');
      return;
    }
    // All unregistered / restricted / invalid credential errors -> Spy Alert (never leak raw Firebase text!)
    if (
      code === 'auth/admin-restricted-operation' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-disabled' ||
      code === 'auth/invalid-email' ||
      /admin-restricted|belum didaftarkan|tidak terdaftar|ditolak|dinonaktifkan|firebase/i.test(msg)
    ) {
      showSpyErr('Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.');
      return;
    }
    showSpyErr('Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.');
  };

  try {
    const appMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js');
    const fbApp = appMod.initializeApp(fb);
    const auth = authMod.getAuth(fbApp);
    window.__TUNAS_GET_ID_TOKEN = async () => (auth.currentUser ? await auth.currentUser.getIdToken() : null);

    const loadProtectedDashboardChunks = async (token) => {
      let done = 0;
      const total = DASHBOARD_CHUNK_KEYS.length;
      const loaded = {};
      await Promise.allSettled(
        DASHBOARD_CHUNK_KEYS.map(async (key) => {
          try {
            const resp = await fetch(`${docApiBase}/api/dashboard/data/${encodeURIComponent(key)}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (resp.ok) {
              loaded[key] = await resp.json();
            } else {
              console.warn(`[Dashboard Data] Gagal memuat chunk privat '${key}': HTTP ${resp.status}`);
            }
          } catch (chunkErr) {
            console.warn(`[Dashboard Data] Error jaringan memuat chunk '${key}':`, chunkErr);
          } finally {
            done += 1;
            showStatus(`Memuat data dashboard terproteksi (${done}/${total})...`);
          }
        })
      );
      if (Object.keys(loaded).length > 0) {
        window.PRELOADED_DASHBOARD_DATA = Object.assign({}, window.PRELOADED_DASHBOARD_DATA || {}, loaded);
      }
      return Object.keys(loaded).length;
    };

    // Use local persistence so iOS Safari keeps session reliably across tabs/visits
    try {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    } catch (_) {}

    // Complete redirect sign-in gracefully when Safari falls back to signInWithRedirect
    try {
      await authMod.getRedirectResult(auth);
    } catch (redirErr) {
      hideStatus();
      showFriendlyAuthError(redirErr);
    }

    authMod.onAuthStateChanged(auth, async (user) => {
      if (!user) {
        clearSensitiveDashboardCache();
        hideDocControlBtn();
        hideStatus();
        lockGate();
        if (logoutBtn) logoutBtn.classList.add('hidden');
        if (lastRejectionState === 'spy') showSpyErr(lastRejectionStateMsg);
        else if (lastRejectionState === 'err') showErr(lastRejectionStateMsg);
        return;
      }

      // Fail-closed: keep dashboard locked & Document Control button hidden until backend confirms
      hideDocControlBtn();
      lockGate();
      hideErr();
      showStatus('Memverifikasi izin akses email...');

      try {
        if (!docApiBase) {
          throw new Error('URL server verifikasi (documentControlUrl) belum dikonfigurasi.');
        }
        const token = await user.getIdToken();
        const res = await fetch(`${docApiBase}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          const isLock = res.status === 429;
          const sub = isLock ? 'Terlalu banyak percobaan. Akses diblokir sementara.' : 'Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.';
          lastRejectionState = 'spy';
          lastRejectionStateMsg = sub;
          hideStatus();
          showSpyErr(sub);
          await authMod.signOut(auth);
          return;
        }
        const profile = await res.json();
        lastRejectionState = null;
        lastRejectionStateMsg = '';
        // Only reveal Document Control & direct sheet buttons to verified owner email (server enforces 403 too)
        const verifiedEmail = String(profile.email || '').trim().toLowerCase();
        if (profile.can_access_doc_control === true && verifiedEmail === OWNER_EMAIL) {
          showDocControlBtn(profile);
        } else {
          hideDocControlBtn();
        }
        // Aurora Flood success morph! ("Welcome, [Nama]" while private chunks load)
        const rawName = String(profile.display_name || user.displayName || '').trim();
        const emailPrefix = verifiedEmail ? verifiedEmail.split('@')[0] : 'Team';
        const firstName = rawName ? rawName.split(/\s+/)[0] : emailPrefix;
        const av = document.getElementById('tsbUserAvatar');
        const nm = document.getElementById('tsbUserName');
        const em = document.getElementById('tsbUserEmail');
        const avw = document.getElementById('tsbUserAvatarWrap');
        if (av) av.textContent = (firstName.charAt(0) || 'T').toUpperCase();
        if (nm) nm.textContent = firstName;
        if (em) em.textContent = verifiedEmail || 'Terverifikasi';
        if (avw) avw.dataset.tooltip = `${firstName} (${verifiedEmail || 'Aktif'})`;
        if (welcomeNameEl) welcomeNameEl.textContent = firstName;
        if (cardEl) cardEl.classList.add('tgate-card-exit');
        if (welcomeEl) welcomeEl.classList.remove('tgate-hidden');
        if (auroraCtrl) auroraCtrl.burstSuccess();

        const animMinWait = new Promise((r) => setTimeout(r, 850));
        window.__TUNAS_AUTH_READY = true;
        if (loadedForUid !== user.uid) {
          showStatus('Memuat data dashboard terproteksi...');
          await Promise.all([loadProtectedDashboardChunks(token), animMinWait]);
          loadedForUid = user.uid;
        } else {
          if (welcomeSubEl) welcomeSubEl.textContent = 'Membuka Dashboard...';
          await animMinWait;
        }
        hideStatus();
        if (overlay) overlay.classList.add('tgate-fade-out');
        await new Promise((r) => setTimeout(r, 380));
        unlockGate();
        if (typeof window.__TUNAS_INIT_DASHBOARD_DATA === 'function') {
          setTimeout(() => {
            try { window.__TUNAS_INIT_DASHBOARD_DATA(); } catch (initErr) { console.error('Dashboard init error:', initErr); }
          }, 0);
        }
        if (logoutBtn) {
          logoutBtn.classList.remove('hidden');
          logoutBtn.title = `Keluar (${profile.email || user.email || 'User'})`;
          logoutBtn.onclick = () => {
            lastRejectionState = null;
            lastRejectionStateMsg = '';
            clearSensitiveDashboardCache();
            hideDocControlBtn();
            lockGate();
            authMod.signOut(auth);
          };
        }
      } catch (verifyErr) {
        const msg = 'Gagal memverifikasi izin akses ke server. Silakan coba lagi.';
        lastRejectionState = 'err';
        lastRejectionStateMsg = msg;
        hideStatus();
        showErr(msg);
        try { await authMod.signOut(auth); } catch (_) {}
      }
    });

    document.getElementById('gateForm').onsubmit = async (e) => {
      e.preventDefault();
      lastRejectionState = null;
        lastRejectionStateMsg = '';
      hideErr();
      if (auroraCtrl) {
        auroraCtrl.setMood('focus', 0);
        auroraCtrl.pulseFromEl(cardEl, 5);
      }
      showStatus('Memproses login...');
      try {
        await authMod.signInWithEmailAndPassword(
          auth,
          document.getElementById('gateEmail').value.trim(),
          document.getElementById('gatePw').value
        );
      } catch (err) {
        hideStatus();
        showFriendlyAuthError(err);
      }
    };

    document.getElementById('gateGoogleBtn').onclick = async () => {
      lastRejectionState = null;
        lastRejectionStateMsg = '';
      hideErr();
      if (auroraCtrl) {
        auroraCtrl.setMood('focus', 0);
        auroraCtrl.pulseFromEl(cardEl, 5);
      }
      showStatus('Membuka login Google...');
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      // On iPhone/iPad Safari, stay in the same single tab via first-party redirect (avoids jumping to old tabs)
      const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (isIos) {
        showStatus('Mengalihkan ke halaman login Google...');
        try {
          await authMod.signInWithRedirect(auth, provider);
          return;
        } catch (rErr) {
          hideStatus();
          showFriendlyAuthError(rErr);
          return;
        }
      }
      try {
        await authMod.signInWithPopup(auth, provider);
      } catch (err) {
        const code = (err && err.code) || '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          showStatus('Mengalihkan ke halaman login Google...');
          try {
            await authMod.signInWithRedirect(auth, provider);
            return;
          } catch (rErr) {
            hideStatus();
            showFriendlyAuthError(rErr);
            return;
          }
        }
        hideStatus();
        showFriendlyAuthError(err);
      }
    };
  } catch (err) {
    hideStatus();
    showErr('Gagal memuat sistem login. Silakan refresh halaman.');
  }
})();
