'use strict';
/* مشهد غسيل السيارة التفاعلي وحركات الصفحة. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = s => document.querySelector(s);
  const stage = q('#stage'), car = q('#car'), dirt = q('#dirt'), fx = q('#fx'), bar = q('#bar'), msg = q('#washmsg'), btn = q('#washbtn');
  const ctx = dirt.getContext('2d', { willReadFrequently: true }), fc = fx.getContext('2d');
  const BODY = 'M70 215L70 185Q72 165 100 158L190 150Q250 100 330 92L470 92Q540 98 600 150L700 162Q740 168 745 190L745 215L660 215A50 50 0 0 0 560 215L260 215A50 50 0 0 0 160 215Z';
  let total = 1, ready = false, done = false, touched = false, auto = 0, last = 0, parts = [], nozzle = null, raf = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function soil() {
    ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, 800, 300); ctx.save();
    const p = new Path2D(BODY); p.moveTo(250, 215); p.arc(210, 215, 40, 0, 7); p.moveTo(650, 215); p.arc(610, 215, 40, 0, 7); ctx.clip(p);
    const g = ctx.createLinearGradient(0, 90, 0, 255); g.addColorStop(0, 'rgba(126,104,76,.62)'); g.addColorStop(1, 'rgba(70,54,36,.95)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 800, 300);
    for (let i = 0; i < 1100; i++) { ctx.fillStyle = `rgba(${rnd(38, 70)},${rnd(28, 50)},${rnd(16, 30)},${rnd(.2, .7)})`; ctx.beginPath(); ctx.arc(rnd(60, 750), 258 - Math.pow(Math.random(), 1.7) * 170, rnd(.8, 4.5), 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(40,30,18,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) { const x = rnd(80, 740), y = rnd(95, 190); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(-3, 3), y + rnd(18, 60)); ctx.stroke(); }
    ctx.restore(); total = count() || 1;
  }
  function count() { const d = ctx.getImageData(0, 0, 1600, 600).data; let n = 0; for (let i = 3; i < d.length; i += 64) if (d[i] > 30) n++; return n; }
  function wipe(x, y, r = 46) {
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(.55, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  function progress(force) {
    const t = performance.now(); if (!force && t - last < 170) return; last = t;
    const pct = Math.min(1, Math.max(0, 1 - count() / total)); bar.style.width = Math.round(pct * 100) + '%';
    if (pct > .86 && !done) finish();
  }
  function finish() {
    done = true; auto = 0; nozzle = null; dirt.style.opacity = 0; bar.style.width = '100%'; car.classList.add('clean'); stage.classList.remove('on');
    msg.textContent = 'هكذا تخرج سيارتك من عندنا. احجز موعدك الآن.'; btn.textContent = 'اغسلها مرة أخرى';
    for (let i = 0; i < 40; i++) emit(rnd(.1, .9) * fx.clientWidth, rnd(.3, .7) * fx.clientHeight, true);
  }
  function reset() { done = false; car.classList.remove('clean'); soil(); dirt.style.opacity = 1; bar.style.width = '0%'; msg.textContent = 'مرّر المؤشر أو إصبعك على السيارة لتغسلها'; btn.textContent = 'اغسلها تلقائيًا'; }

  /* رذاذ ورغوة على طبقة فوق المشهد */
  function size() { const r = fx.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); fx.width = r.width * d; fx.height = r.height * d; fc.setTransform(d, 0, 0, d, 0, 0); }
  function emit(x, y, burst) {
    if (still) return;
    for (let i = 0; i < (burst ? 1 : 3); i++) parts.push(Math.random() < .45
      ? { x, y, vx: rnd(-1.2, 1.2), vy: rnd(-1.6, -.2), r: rnd(3, burst ? 12 : 9), life: 1, foam: true }
      : { x, y, vx: rnd(-3.2, 3.2), vy: rnd(-4, 1), r: rnd(1.2, 3), life: 1 });
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    fc.clearRect(0, 0, fx.clientWidth, fx.clientHeight);
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += p.foam ? -.01 : .22; p.life -= p.foam ? .012 : .028;
      fc.globalAlpha = Math.max(0, p.life);
      if (p.foam) { fc.fillStyle = 'rgba(255,255,255,.16)'; fc.strokeStyle = 'rgba(255,255,255,.8)'; fc.lineWidth = 1.2; fc.beginPath(); fc.arc(p.x, p.y, p.r, 0, 7); fc.fill(); fc.stroke(); }
      else { fc.fillStyle = '#8fd0ff'; fc.beginPath(); fc.arc(p.x, p.y, p.r, 0, 7); fc.fill(); }
    }
    fc.globalAlpha = 1;
    if (nozzle) { fc.strokeStyle = '#fff'; fc.lineWidth = 2; fc.beginPath(); fc.arc(nozzle.x, nozzle.y, 22, 0, 7); fc.stroke(); fc.fillStyle = 'rgba(143,208,255,.25)'; fc.fill(); }
    raf = parts.length || nozzle ? requestAnimationFrame(tick) : 0;
  }
  /* نقطة بإحداثيات الشاشة → غسل على السيارة + رذاذ */
  function wash(cx, cy) {
    const c = dirt.getBoundingClientRect(), f = fx.getBoundingClientRect();
    wipe((cx - c.left) / c.width * 800, (cy - c.top) / c.height * 300);
    nozzle = { x: cx - f.left, y: cy - f.top }; emit(nozzle.x, nozzle.y); progress();
  }
  function autoWash() {
    if (done) return; const id = ++auto, t0 = performance.now(), D = 3400, c = () => dirt.getBoundingClientRect();
    (function step(t) {
      if (auto !== id || done) return;
      const k = Math.max(0, Math.min(1, (t - t0) / D)), row = Math.min(2, Math.floor(k * 3)), u = k * 3 - row, r = c();
      const x = (row % 2 ? 1 - u : u) * .9 + .05, y = [.4, .58, .74][row];
      wash(r.left + x * r.width, r.top + y * r.height);
      k < 1 ? requestAnimationFrame(step) : (progress(true), done || finish());
    })(t0);
  }
  function arrive() {
    car.classList.remove('drive'); ready = true; stage.classList.add('on'); size();
    setTimeout(() => { if (!touched && !done) autoWash(); }, 2600);
  }
  soil(); size(); addEventListener('resize', size);
  if (still) { ready = true; car.classList.remove('drive'); } else car.addEventListener('animationend', e => { if (e.animationName === 'drivein') arrive(); });
  stage.addEventListener('pointermove', e => { if (!ready || done || e.target.closest('.hud')) return; touched = true; auto = 0; wash(e.clientX, e.clientY); });
  stage.addEventListener('pointerleave', () => { nozzle = null; });
  btn.addEventListener('click', () => { touched = true; if (done) return reset(); if (still) { progress(true); return finish(); } autoWash(); });

  /* ظهور الأقسام مع التمرير */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
  document.querySelectorAll('.rv').forEach(el => io.observe(el));
  addEventListener('scroll', () => q('.bar').classList.toggle('scrolled', scrollY > 30), { passive: true });
  /* روابط الأقسام: تمرير صريح بدل قفزة المتصفح، مع تصحيح الموضع إن انقطع التمرير السلس (يحدث على بعض الهواتف) */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'), t = a && a.getAttribute('href').length > 1 && document.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); const off = () => t.getBoundingClientRect().top - q('.bar').offsetHeight - 8, go = b => scrollTo({ top: scrollY + off(), behavior: b });
    go(still ? 'auto' : 'smooth'); history.replaceState(null, '', a.getAttribute('href'));
    let n = 0, last = -1; const iv = setInterval(() => { if (scrollY !== last && ++n < 30) { last = scrollY; return; } clearInterval(iv); if (Math.abs(off()) > 24) go('auto'); }, 120);
  });
  /* عدّاد الأرقام */
  const n = q('[data-count]');
  if (n && !still) { const to = Number(n.dataset.count), t0 = performance.now(); (function up(t) { const k = Math.min(1, (t - t0) / 900); n.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(up); })(t0); }
  window.__wash = { state: () => ({ ready, done, pct: bar.style.width, parts: parts.length }), autoWash, reset };
})();
