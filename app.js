(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- menu ---------------- */
  const burger = $('#burger');
  const menu = $('#menu');
  const setMenu = (open) => {
    burger.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* ---------------- hero network ---------------- */
  const hero = $('.hero');
  const canvas = $('#net');
  const canvasTop = $('#netTop');
  const ctxB = canvas.getContext('2d');
  const ctxT = canvasTop.getContext('2d');
  let ctx = ctxB;
  const stage = $('#stage');
  const mascot = $('#mascot');
  const hudLinks = $('#hudLinks');
  const hudReach = $('#hudReach');
  const hudBar = $('#hudBar');
  const hudMsg = $('#hudMsg');

  const CREATORS = [];
  const pic = (src) => { const im = new Image(); im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.src = src; return im; };
  const PEOPLE = [
    { name: 'cookie', pf: 'YouTube', reach: 349000, pic: pic('https://yt3.googleusercontent.com/j-Bfx7RpE3g_MNO87fn-JVyG_rgLm9rl0oGIu55s2zdzyd1Mun-ViD9DTxnl3KfcDDDW6aiA=s176-c-k-c0x00ffffff-no-rj') },
    { name: 'nomatter', pf: 'YouTube', reach: 4320, pic: pic('assets/creators/nomatter.png') },
  ];
  [352, 4, 358, 10, 348, 2, 6].slice(0, innerWidth <= 820 ? 5 : 7).forEach((hue, i) => {
    CREATORS.push({ ...PEOPLE[i % PEOPLE.length], hue });
  });
  const nodes = CREATORS.map((c, i) => ({
    ...c, i, x: 0, y: 0, bx: 0, by: 0, ph: i * 1.7,
    linked: false, rope: null, pop: 0, hover: 0, pulse: Math.random(),
  }));

  const fmtReach = (n) => {
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' млн';
    if (n >= 1e4) return Math.round(n / 1e3) + ' тыс.';
    if (n >= 1e3) return (n / 1e3).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + ' тыс.';
    return String(Math.round(n));
  };

  class Rope {
    constructor(n, ax, ay, bx, by) {
      this.n = n;
      this.p = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t;
        this.p.push({ x, y, ox: x, oy: y });
      }
      this.alpha = 1;
    }
    step(ax, ay, bx, by, slack) {
      const p = this.p;
      const n = this.n;
      const dist = Math.hypot(bx - ax, by - ay);
      const seg = Math.max((dist * slack) / (n - 1), 0.5);
      for (let i = 1; i < n - 1; i++) {
        const q = p[i];
        const vx = (q.x - q.ox) * 0.94;
        const vy = (q.y - q.oy) * 0.94;
        q.ox = q.x; q.oy = q.y;
        q.x += vx; q.y += vy + 0.28;
      }
      p[0].x = ax; p[0].y = ay;
      p[n - 1].x = bx; p[n - 1].y = by;
      for (let k = 0; k < 10; k++) {
        for (let i = 0; i < n - 1; i++) {
          const a = p[i];
          const b = p[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.0001;
          const diff = (d - seg) / d;
          const fa = i === 0 ? 0 : (i + 1 === n - 1 ? 1 : 0.5);
          const fb = i + 1 === n - 1 ? 0 : (i === 0 ? 1 : 0.5);
          a.x += dx * diff * fa; a.y += dy * diff * fa;
          b.x -= dx * diff * fb; b.y -= dy * diff * fb;
        }
        p[0].x = ax; p[0].y = ay;
        p[n - 1].x = bx; p[n - 1].y = by;
      }
    }
    path() {
      const p = this.p;
      ctx.beginPath();
      ctx.moveTo(p[0].x, p[0].y);
      for (let i = 1; i < this.n - 1; i++) {
        ctx.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
      }
      ctx.lineTo(p[this.n - 1].x, p[this.n - 1].y);
    }
    at(t) {
      const f = clamp(t, 0, 1) * (this.n - 1);
      const i = Math.min(Math.floor(f), this.n - 2);
      const k = f - i;
      const a = this.p[i];
      const b = this.p[i + 1];
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
  }

  let W = 0, H = 0, DPR = 1, small = false;
  let A = { x: 0, y: 0 };            // anchor — Nexus
  let C = { x: 0, y: 0 };            // stage centre
  let nodeR = 26;
  let free = null;                   // rope from Nexus to the pointer
  const E = { x: 0, y: 0 };          // free end
  const T = { x: 0, y: 0 };          // free end target
  const pointer = { x: 0, y: 0, in: false, last: 0, mouse: false };
  let hovered = null;
  let particles = [];
  let shownReach = 0;
  let userTouched = false;
  let demo = null;
  let running = false;
  let time = 0;

  function layout() {
    const hr = hero.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    small = innerWidth <= 820;
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = hr.width; H = hr.height;
    canvas.width = canvasTop.width = Math.round(W * DPR);
    canvas.height = canvasTop.height = Math.round(H * DPR);
    C.x = sr.left - hr.left + sr.width / 2;
    C.y = sr.top - hr.top + sr.height / 2;
    const imgW = mascot.getBoundingClientRect().width || sr.width * 1.1;
    A.x = C.x - imgW * 0.03;
    A.y = C.y + imgW * 0.01;
    nodeR = small ? 25 : 30;
    const rx = sr.width * (small ? 0.36 : 0.5);
    const ry = sr.height * (small ? 0.38 : 0.46);
    const n = nodes.length;
    nodes.forEach((nd, i) => {
      const ang = -Math.PI / 2 + (i / n) * Math.PI * 2 + (small ? 0 : 0.18);
      nd.bx = C.x + Math.cos(ang) * rx;
      nd.by = C.y + Math.sin(ang) * ry;
      nd.bx = clamp(nd.bx, nodeR + 34, W - nodeR - 34);
      if (!nd.x) { nd.x = nd.bx; nd.y = nd.by; }
      if (nd.rope) nd.rope = new Rope(18, A.x, A.y, nd.bx, nd.by);
    });
    if (!free) { E.x = T.x = A.x; E.y = T.y = A.y; }
    free = new Rope(22, A.x, A.y, E.x, E.y);
  }

  function burst(x, y, count, spread) {
    if (reduce) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.6 + Math.random()) * spread;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1 });
    }
  }

  function bump() {
    if (reduce || !mascot.animate) return;
    mascot.animate({ scale: ['1', '1.06 0.96', '0.98 1.03', '1'] }, { duration: 550, easing: 'cubic-bezier(.3, 1.6, .5, 1)' });
  }

  function updateHud() {
    const linked = nodes.filter((n) => n.linked);
    const total = linked.reduce((s, n) => s + n.reach, 0);
    hudLinks.textContent = `${linked.length} из ${nodes.length}`;
    hudBar.style.width = `${(linked.length / nodes.length) * 100}%`;
    targetReach = total;
    if (linked.length === nodes.length) {
      hudMsg.innerHTML = 'Все на связи. <a href="#contact">Обсудим проект</a>';
    } else {
      hudMsg.textContent = '';
    }
  }
  let targetReach = 0;

  function link(nd, fromDemo) {
    if (nd.linked) return;
    nd.linked = true;
    const near = Math.hypot(E.x - nd.x, E.y - nd.y) < 60;
    nd.rope = near ? free : new Rope(18, A.x, A.y, nd.x, nd.y);
    free = new Rope(22, A.x, A.y, A.x, A.y);
    E.x = A.x; E.y = A.y;
    nd.pop = 1;
    nd.pulse = 0;
    burst(nd.x, nd.y, 22, 3.2);
    bump();
    updateHud();
  }

  function unlink(nd) {
    if (!nd.linked) return;
    nd.linked = false;
    nd.rope = null;
    nd.pop = 0.6;
    burst(nd.x, nd.y, 10, 2);
    updateHud();
  }

  function nodeAt(x, y, extra) {
    let best = null;
    let bd = Infinity;
    for (const nd of nodes) {
      const d = Math.hypot(nd.x - x, nd.y - y);
      if (d < nodeR + extra && d < bd) { best = nd; bd = d; }
    }
    return best;
  }

  const local = (e) => {
    const r = hero.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onCopy = (e) => e.target.closest && e.target.closest('.hero-copy, a, button');

  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const p = local(e);
    pointer.x = p.x; pointer.y = p.y; pointer.in = true; pointer.mouse = true; pointer.last = performance.now();
    if (!userTouched && !onCopy(e)) stopDemo();
    hovered = onCopy(e) ? null : nodeAt(p.x, p.y, 18);
    hero.style.cursor = hovered ? 'pointer' : '';
  });
  hero.addEventListener('pointerleave', () => {
    pointer.in = false; hovered = null; hero.style.cursor = '';
  });
  let downAt = null;
  hero.addEventListener('pointerdown', (e) => {
    if (onCopy(e)) return;
    downAt = { ...local(e), t: performance.now() };
  });
  hero.addEventListener('pointerup', (e) => {
    if (!downAt || onCopy(e)) { downAt = null; return; }
    const p = local(e);
    const moved = Math.hypot(p.x - downAt.x, p.y - downAt.y);
    downAt = null;
    if (moved > 12) return;
    const nd = nodeAt(p.x, p.y, e.pointerType === 'mouse' ? 18 : 26);
    if (!nd) return;
    stopDemo();
    userTouched = true;
    if (e.pointerType !== 'mouse') { E.x = nd.x; E.y = nd.y; }
    nd.linked ? unlink(nd) : link(nd, false);
  });

  /* demo: Nexus links two creators by itself */
  const touchOnly = matchMedia('(hover: none)').matches;
  function startDemo() {
    if (reduce || userTouched || demo) return;
    const queue = touchOnly
      ? nodes.filter((n) => !n.linked).map((n) => n.i).sort(() => Math.random() - 0.5)
      : [1, 5];
    demo = { queue, target: null, wait: 0.9, loop: touchOnly };
    updateHud();
  }
  function endDemo() {
    const loop = demo && demo.loop;
    demo = null;
    if (!loop) { setTimeout(updateHud, 900); return; }
    updateHud();
    setTimeout(() => {
      if (userTouched) return;
      nodes.forEach((n) => { if (n.linked) unlink(n); });
      setTimeout(startDemo, 1000);
    }, 2600);
  }
  function stopDemo() {
    if (!demo) return;
    demo = null;
    userTouched = true;
    updateHud();
  }

  function frame(dt) {
    time += dt;
    const k = Math.min(dt * 60, 3);

    // nodes float
    for (const nd of nodes) {
      const f = reduce ? 0 : 1;
      nd.x = nd.bx + Math.sin(time * 0.7 + nd.ph) * 6 * f;
      nd.y = nd.by + Math.cos(time * 0.55 + nd.ph) * 7 * f;
      nd.hover += ((hovered === nd ? 1 : 0) - nd.hover) * 0.2 * k;
      nd.pop = Math.max(0, nd.pop - dt * 1.6);
    }

    // free rope target
    let ease = 0.2;
    if (demo) {
      if (demo.wait > 0) {
        demo.wait -= dt;
        T.x = A.x; T.y = A.y;
      } else {
        if (!demo.target) {
          const idx = demo.queue.shift();
          demo.target = idx === undefined ? null : nodes[idx];
          if (!demo.target) endDemo();
        }
        if (demo && demo.target) {
          T.x = demo.target.x; T.y = demo.target.y;
          ease = 0.045;
          if (Math.hypot(E.x - T.x, E.y - T.y) < 8) {
            link(demo.target, true);
            demo.target = null;
            demo.wait = demo.loop ? 0.5 : 0.9;
            if (!demo.queue.length) endDemo();
          }
        }
      }
    } else if (pointer.in && pointer.mouse) {
      if (hovered && !hovered.linked) { T.x = hovered.x; T.y = hovered.y; }
      else { T.x = pointer.x; T.y = pointer.y; }
    } else {
      T.x = A.x; T.y = A.y;
      ease = 0.1;
    }
    E.x += (T.x - E.x) * Math.min(1, ease * k);
    E.y += (T.y - E.y) * Math.min(1, ease * k);

    free.step(A.x, A.y, E.x, E.y, 1.12);
    for (const nd of nodes) if (nd.rope) nd.rope.step(A.x, A.y, nd.x, nd.y, 1.06);

    // reach counter
    if (Math.abs(targetReach - shownReach) > 1) {
      shownReach += (targetReach - shownReach) * Math.min(1, 0.08 * k);
      hudReach.textContent = fmtReach(shownReach);
    } else if (shownReach !== targetReach) {
      shownReach = targetReach;
      hudReach.textContent = fmtReach(shownReach);
    }

    draw(dt);
  }

  function drawRope(rope, strong) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    rope.path();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(237, 95, 102, ${strong ? 0.28 : 0.18})`;
    ctx.lineWidth = strong ? 9 : 7;
    ctx.stroke();
    ctx.strokeStyle = `rgba(239, 111, 118, ${strong ? 0.5 : 0.35})`;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = strong ? '#fbdadc' : '#f7b5b9';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function glowDot(x, y, r, a) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.25, `rgba(244, 161, 164, ${a * 0.7})`);
    g.addColorStop(1, 'rgba(237, 95, 102, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw(dt) {
    for (const c of [ctxB, ctxT]) {
      c.setTransform(DPR, 0, 0, DPR, 0, 0);
      c.clearRect(0, 0, W, H);
    }
    ctx = ctxB;

    // faint guide lines from Nexus to every creator
    ctx.save();
    ctx.setLineDash([2, 7]);
    ctx.strokeStyle = 'rgba(244, 161, 166, 0.16)';
    ctx.lineWidth = 1;
    for (const nd of nodes) {
      if (nd.linked) continue;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(nd.x, nd.y);
      ctx.stroke();
    }
    ctx.restore();

    // linked ropes and pulses
    for (const nd of nodes) {
      if (!nd.rope) continue;
      drawRope(nd.rope, true);
      if (!reduce) {
        nd.pulse = (nd.pulse + dt * 0.45) % 1;
        const p = nd.rope.at(nd.pulse);
        glowDot(p.x, p.y, 2.2, 0.9);
      }
    }

    // free rope
    const len = Math.hypot(E.x - A.x, E.y - A.y);
    if (len > 10) drawRope(free, false);

    // everything below is drawn above Nexus
    ctx = ctxT;
    if (len > 10) glowDot(E.x, E.y, 3, 1);

    // nodes
    for (const nd of nodes) {
      const s = 1 + nd.hover * 0.12 + Math.sin(nd.pop * Math.PI) * 0.25;
      const r = nodeR * s;
      ctx.save();
      if (nd.linked) {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(nd.x, nd.y, r * 0.6, nd.x, nd.y, r * 2.4);
        g.addColorStop(0, 'rgba(237, 95, 102, 0.45)');
        g.addColorStop(1, 'rgba(237, 95, 102, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, r * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      // orbit ring
      ctx.strokeStyle = nd.linked ? 'rgba(246, 178, 182, 0.85)' : `rgba(244, 161, 166, ${0.25 + nd.hover * 0.5})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash(nd.linked ? [] : [3, 5]);
      ctx.lineDashOffset = -time * 10;
      ctx.beginPath();
      ctx.arc(nd.x, nd.y, r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // body: avatar, or a gradient with the initial until it loads
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (nd.pic.complete && nd.pic.naturalWidth) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(nd.pic, nd.x - r, nd.y - r, r * 2, r * 2);
        if (!nd.linked) {
          ctx.fillStyle = 'rgba(16, 10, 10, 0.28)';
          ctx.fillRect(nd.x - r, nd.y - r, r * 2, r * 2);
        }
        ctx.restore();
        ctx.strokeStyle = nd.linked ? '#f7b5b9' : 'rgba(253, 240, 241, 0.35)';
        ctx.lineWidth = nd.linked ? 2 : 1.2;
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const g2 = ctx.createRadialGradient(nd.x - r * 0.35, nd.y - r * 0.4, r * 0.1, nd.x, nd.y, r);
        g2.addColorStop(0, `hsl(${nd.hue} 95% ${nd.linked ? 78 : 70}%)`);
        g2.addColorStop(1, `hsl(${nd.hue} 70% ${nd.linked ? 42 : 28}%)`);
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(r * 0.8)}px Onest, sans-serif`;
        ctx.fillText(nd.name[0], nd.x, nd.y + 1);
      }
      // label
      const ly = nd.y + r + 20;
      const lh = small ? 13 : 16;
      const subs = small ? `${nd.pf} · ${fmtReach(nd.reach)}` : `${fmtReach(nd.reach)} подписчиков`;
      ctx.font = `500 ${small ? 10 : 12}px Onest, sans-serif`;
      const half = ctx.measureText(subs).width / 2 + 6;
      const lx = clamp(nd.x, half, W - half);
      ctx.font = `700 ${small ? 11 : 13}px Onest, sans-serif`;
      ctx.fillStyle = '#fdf0f1';
      ctx.fillText(nd.name, lx, ly);
      ctx.font = `500 ${small ? 10 : 12}px Onest, sans-serif`;
      ctx.fillStyle = nd.linked ? '#f6adb1' : 'rgba(194, 160, 162, 0.9)';
      if (small) {
        ctx.fillText(`${nd.linked ? '✓ ' : ''}${subs}`, lx, ly + lh);
      } else {
        ctx.fillText(`${nd.linked ? '✓ ' : ''}${nd.pf}`, lx, ly + lh);
        ctx.fillText(subs, lx, ly + lh * 2);
      }
      ctx.restore();
    }

    // particles
    if (particles.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.94; p.life -= dt * 1.4;
        ctx.fillStyle = `rgba(248, 188, 190, ${Math.max(0, p.life)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      particles = particles.filter((p) => p.life > 0);
    }
    ctx = ctxB;
  }

  let lastT = 0;
  function loop(t) {
    if (!running) return;
    const dt = Math.min((t - (lastT || t)) / 1000, 0.05);
    lastT = t;
    frame(dt);
    requestAnimationFrame(loop);
  }
  function setRunning(v) {
    if (v === running) return;
    running = v;
    if (v) { lastT = 0; requestAnimationFrame(loop); }
  }

  layout();
  updateHud();
  new IntersectionObserver(([en]) => setRunning(en.isIntersecting && !document.hidden)).observe(hero);
  document.addEventListener('visibilitychange', () => {
    const r = hero.getBoundingClientRect();
    setRunning(!document.hidden && r.bottom > 0 && r.top < innerHeight);
  });
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layout(); buildThread(); }, 120); });
  setTimeout(startDemo, 1100);

  /* ---------------- scroll thread ---------------- */
  const main = $('#main');
  const svg = $('#thread');
  const line = $('#threadLine');
  const ghost = $('#threadGhost');
  const head = $('#threadHead');
  let samples = [];
  let L = 0;
  let tnodes = [];

  function buildThread() {
    const mr = main.getBoundingClientRect();
    const Wm = main.clientWidth;
    const Hm = main.scrollHeight;
    svg.setAttribute('viewBox', `0 0 ${Wm} ${Hm}`);
    svg.style.height = `${Hm}px`;
    tnodes = $$('[data-node]').filter((n) => n.offsetParent !== null).map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left - mr.left + r.width / 2, y: r.top - mr.top + r.height / 2 };
    });
    if (tnodes.length < 2) return;
    const amp = innerWidth <= 820 ? 4 : 18;
    let d = `M${tnodes[0].x.toFixed(1)},${tnodes[0].y.toFixed(1)}`;
    let side = 1;
    for (let i = 1; i < tnodes.length; i++) {
      const p0 = tnodes[i - 1];
      const p1 = tnodes[i];
      const dy = p1.y - p0.y;
      if (Math.abs(p1.x - p0.x) > 60) {
        // the big swoop out of the hero
        d += ` C${p0.x.toFixed(1)},${(p0.y + dy * 0.55).toFixed(1)} ${p1.x.toFixed(1)},${(p1.y - dy * 0.55).toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
        continue;
      }
      const parts = Math.max(1, Math.round(dy / 240));
      for (let k = 0; k < parts; k++) {
        const y0 = p0.y + (dy * k) / parts;
        const y1 = p0.y + (dy * (k + 1)) / parts;
        const x0 = p0.x + ((p1.x - p0.x) * k) / parts;
        const x1 = p0.x + ((p1.x - p0.x) * (k + 1)) / parts;
        const h = y1 - y0;
        d += ` C${(x0 + amp * side).toFixed(1)},${(y0 + h * 0.35).toFixed(1)} ${(x1 + amp * side).toFixed(1)},${(y1 - h * 0.35).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
        side = -side;
      }
    }
    line.setAttribute('d', d);
    ghost.setAttribute('d', d);
    L = line.getTotalLength();
    samples = [];
    for (let s = 0; s <= L; s += 6) samples.push([s, line.getPointAtLength(s).y]);
    samples.push([L, line.getPointAtLength(L).y]);
    line.style.strokeDasharray = `${L} ${L}`;
    updateThread();
  }

  function updateThread() {
    if (!samples.length) return;
    const mr = main.getBoundingClientRect();
    const viewY = innerHeight * 0.62 - mr.top;
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid][1] <= viewY) lo = mid; else hi = mid - 1;
    }
    const len = samples[0][1] > viewY ? 0 : samples[lo][0];
    line.style.strokeDashoffset = String(L - len);
    const pt = line.getPointAtLength(Math.max(len, 0.01));
    head.setAttribute('cx', pt.x);
    head.setAttribute('cy', pt.y);
    head.style.opacity = len > 2 && len < L - 2 ? '1' : '0';
    for (const n of tnodes) n.el.classList.toggle('lit', n.y <= viewY + 4);
  }

  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateThread(); ticking = false; });
  }, { passive: true });

  /* ---------------- reveal, counters, steps ---------------- */
  function splitWords(root) {
    let i = 0;
    const walk = (el) => {
      for (const node of [...el.childNodes]) {
        if (node.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const part of node.textContent.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.append(' '); continue; }
            const w = document.createElement('span');
            w.className = 'w';
            const inner = document.createElement('span');
            inner.textContent = part;
            inner.style.setProperty('--i', i++);
            w.append(inner);
            frag.append(w);
          }
          node.replaceWith(frag);
        } else if (node.nodeType === 1 && node.tagName !== 'BR') {
          walk(node);
        }
      }
    };
    walk(root);
    root.classList.add('split');
  }
  $$('.h2, .hero-title').forEach(splitWords);
  const revealTargets = $$('.lead, .stat, .svc, .case, .logos, .perks li, .form, .ct-links');
  revealTargets.forEach((el) => {
    el.classList.add('rv');
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains('rv'));
    const idx = sibs.indexOf(el);
    if (idx > 0) el.style.transitionDelay = `${Math.min(idx, 6) * 0.08}s`;
  });

  const fmtInt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  function countUp(el) {
    const to = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    if (reduce) { el.textContent = fmtInt(to) + suffix; return; }
    const t0 = performance.now();
    const dur = 1600;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = fmtInt(to * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.classList.add('in');
      if (el.dataset.count) countUp(el);
      io.unobserve(el);
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  revealTargets.forEach((el) => io.observe(el));
  $$('[data-count]').forEach((el) => io.observe(el));
  $$('.steps, .h2, .kicker').forEach((el) => io.observe(el));
  requestAnimationFrame(() => setTimeout(() => $('.hero-title').classList.add('in'), 150));

  /* phone: the item in the middle of the screen is the active one */
  const focusIO = new IntersectionObserver((entries) => {
    for (const en of entries) en.target.classList.toggle('on', en.isIntersecting);
  }, { rootMargin: '-40% 0px -40% 0px' });
  $$('.svc, .step').forEach((el) => focusIO.observe(el));

  /* phone: cases swipe sideways, dots show where you are */
  const caseGrid = $('.case-grid');
  const cases = $$('.case', caseGrid);
  const dots = document.createElement('div');
  dots.className = 'case-dots';
  dots.setAttribute('aria-hidden', 'true');
  cases.forEach(() => dots.append(document.createElement('i')));
  caseGrid.after(dots);
  const updDots = () => {
    const step = cases[1] ? cases[1].offsetLeft - cases[0].offsetLeft : 1;
    const idx = clamp(Math.round(caseGrid.scrollLeft / (step || 1)), 0, cases.length - 1);
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === idx));
  };
  caseGrid.addEventListener('scroll', updDots, { passive: true });
  updDots();

  /* phone: logos run in two opposite rows */
  const logoList = $('.logos');
  const logoImgs = $$('img', logoList);
  const lm = document.createElement('div');
  lm.className = 'logo-marquee';
  lm.setAttribute('aria-hidden', 'true');
  [logoImgs.slice(0, 6), logoImgs.slice(6)].forEach((set, r) => {
    const row = document.createElement('div');
    row.className = r ? 'lm-row rev' : 'lm-row';
    const track = document.createElement('div');
    track.className = 'lm-track';
    for (let k = 0; k < 2; k++) {
      for (const im of set) {
        const cell = document.createElement('span');
        const copy = im.cloneNode();
        copy.alt = '';
        cell.append(copy);
        track.append(cell);
      }
    }
    row.append(track);
    lm.append(row);
  });
  logoList.before(lm);

  /* ---------------- form ---------------- */
  const form = $('#form');
  const note = $('#formNote');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    for (const name of ['name', 'contact']) {
      const f = form.elements[name];
      const bad = !f.value.trim();
      f.closest('.field').classList.toggle('err', bad);
      if (bad) ok = false;
    }
    const agree = form.elements.agree;
    agree.closest('.check').classList.toggle('err', !agree.checked);
    if (!agree.checked) ok = false;
    if (!ok) { note.textContent = 'Заполните имя, контакт и отметьте согласие.'; return; }
    const body = `Имя: ${form.elements.name.value}\nКонтакт: ${form.elements.contact.value}\n\n${form.elements.task.value}`;
    location.href = `mailto:hello@creatorlink.ru?subject=${encodeURIComponent('Задача с сайта Creator Link')}&body=${encodeURIComponent(body)}`;
    note.textContent = 'Открываем почту. Если не открылась — напишите нам в Telegram.';
  });

  /* rebuild the thread once fonts and images settle */
  buildThread();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { layout(); buildThread(); });
  addEventListener('load', buildThread);
  if ('ResizeObserver' in window) {
    let rb;
    new ResizeObserver(() => { clearTimeout(rb); rb = setTimeout(buildThread, 150); }).observe(main);
  }
})();
