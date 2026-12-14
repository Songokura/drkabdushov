(function () {
  'use strict';

  var SELF = document.currentScript;
  var VER = (SELF && SELF.src.split('?v=')[1]) || '1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var hasGsap = typeof window.gsap !== 'undefined';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var desktop = window.matchMedia('(min-width: 901px)');
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var EASE = 'cubic-bezier(.2,.7,.2,1)';
  var lenis = null;
  var afterLang = [];

  root.classList.add('js');

  /* ---------- язык ---------- */
  var ru = {};
  $$('[data-i18n]').forEach(function (el) { var k = el.getAttribute('data-i18n'); if (!(k in ru)) ru[k] = el.innerHTML; });
  $$('[data-i18n-alt]').forEach(function (el) { ru['@' + el.getAttribute('data-i18n-alt')] = el.getAttribute('alt'); });
  var ruTitle = document.title;

  var curLang = 'ru';
  function applyLang(lang) {
    curLang = lang;
    var d = lang === 'kk' ? (window.SITE_KK || {}) : null;
    $$('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      var v = d && d[k] != null ? d[k] : ru[k];
      if (el.innerHTML !== v) el.innerHTML = v;
    });
    $$('[data-i18n-alt]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-alt');
      var v = d ? (d['@' + k] || d[k]) : null;
      el.setAttribute('alt', v || ru['@' + k]);
    });
    document.title = d && d['meta.title'] ? d['meta.title'] : ruTitle;
    root.lang = lang === 'kk' ? 'kk' : 'ru';
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang)); });
    afterLang.forEach(function (fn) { fn(); });
  }
  function setLang(lang, save) {
    if (save) { try { localStorage.setItem('lang', lang); } catch (e) {} }
    if (lang === 'kk' && !window.SITE_KK) {
      var s = document.createElement('script');
      s.src = 'assets/lang/kk.js?v=' + VER;
      s.onload = function () { applyLang('kk'); };
      document.head.appendChild(s);
      return;
    }
    applyLang(lang);
  }
  $$('.lang button').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang'), true); });
  });
  (function () {
    var q = new URLSearchParams(location.search).get('lang');
    var saved = null;
    try { saved = localStorage.getItem('lang'); } catch (e) {}
    var lang = q === 'kk' || q === 'ru' ? q : saved;
    if (lang === 'kk') setLang('kk', false);
  })();

  /* ---------- шапка и меню ---------- */
  var hdr = $('.hdr'), menu = $('#menu'), burger = $('.burger');
  function onScrollHdr() { hdr.classList.toggle('is-stuck', window.scrollY > 24); }
  window.addEventListener('scroll', onScrollHdr, { passive: true });
  onScrollHdr();
  function toggleMenu(open) {
    document.body.classList.toggle('menu-open', open);
    menu.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    if (lenis) { open ? lenis.stop() : lenis.start(); }
  }
  burger.addEventListener('click', function () { toggleMenu(menu.hidden); });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) toggleMenu(false); });
  window.matchMedia('(min-width: 1341px)').addEventListener('change', function (e) { if (e.matches) toggleMenu(false); });

  /* ---------- якоря ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    var t = id.length > 1 ? $(id) : document.body;
    if (!t) return;
    e.preventDefault();
    if (!menu.hidden) toggleMenu(false);
    var y = id === '#top' ? 0 : t.getBoundingClientRect().top + window.scrollY - hdr.offsetHeight - 8;
    if (lenis) lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    history.replaceState(null, '', id === '#top' ? location.pathname + location.search : id);
  });

  /* ---------- форма: заявка уходит в WhatsApp ---------- */
  var form = $('#form');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name, phone = form.elements.phone;
    var okN = name.value.trim().length > 1;
    var okP = phone.value.replace(/\D/g, '').length >= 10;
    name.closest('.fld').classList.toggle('is-err', !okN);
    phone.closest('.fld').classList.toggle('is-err', !okP);
    if (!okN) { name.focus(); return; }
    if (!okP) { phone.focus(); return; }
    var svc = form.elements.service.value || 'Нужна консультация';
    var text = 'Здравствуйте! Заявка с сайта. Имя: ' + name.value.trim() + '. Телефон: ' + phone.value.trim() + '. Услуга: ' + svc + '.';
    window.open('https://wa.me/77004320210?text=' + encodeURIComponent(text), '_blank', 'noopener');
  });
  $$('.fld input').forEach(function (i) { i.addEventListener('input', function () { i.closest('.fld').classList.remove('is-err'); }); });

  /* ---------- шаги первого визита ----------
     ПК: блок закреплён, четыре шага делят прокрутку поровну. Полоса доходит до номера шага ровно в тот момент,
     когда шаг загорается и меняется картинка. Если блок не помещается по высоте - та же полоса идёт от линии 55% экрана. */
  var steps = $$('.step');
  var rail = $('.steps-rail i');
  var vSec = $('.sec--vizit'), vWrap = $('.sec--vizit > .wrap'), stepsBox = $('#steps');
  var V = { pin: false, top: 0, len: 0, pad: 0, h: 1, c: [] };
  var stepNow = -2;
  function setStep(n) {
    if (n === stepNow) return;
    stepNow = n;
    steps.forEach(function (s, i) { s.classList.toggle('is-on', i === n); });
  }
  function layoutSteps() {
    if (!desktop.matches) { root.classList.remove('has-pin'); V.pin = false; stepNow = -2; return; }
    var vh = window.innerHeight, hh = hdr.offsetHeight, wh = vWrap.offsetHeight;
    V.h = stepsBox.offsetHeight;
    V.c = steps.map(function (s) { return s.offsetTop + s.offsetHeight / 2; });
    V.pad = parseFloat(getComputedStyle(vSec).paddingTop);
    var need = vWrap.getBoundingClientRect().bottom - stepsBox.getBoundingClientRect().top;
    V.pin = need + 40 <= vh - hh;
    V.top = Math.round(wh + 40 <= vh - hh ? hh + (vh - hh - wh) / 2 : vh - wh - 20);
    V.len = Math.round(vh * 1.5);
    vSec.style.setProperty('--vt', V.top + 'px');
    vSec.style.setProperty('--vl', V.len + 'px');
    root.classList.toggle('has-pin', V.pin);
    syncSteps();
  }
  function syncSteps() {
    if (!desktop.matches) return;
    var vh = window.innerHeight, top = stepsBox.getBoundingClientRect().top, y, n = 0;
    if (top > vh * 0.7) { setStep(-1); rail.style.transform = 'scaleY(0)'; return; }
    if (V.pin) {
      var p = Math.max(0, Math.min(1, (V.top - V.pad - vSec.getBoundingClientRect().top) / V.len));
      n = Math.min(3, Math.floor(p * 4));
      y = V.c[n] + (p * 4 - n) * ((n < 3 ? V.c[n + 1] : V.h) - V.c[n]);
    } else {
      y = Math.max(V.c[0], Math.min(V.h, vh * 0.55 - top));
      V.c.forEach(function (c, i) { if (c <= y + 0.5) n = i; });
    }
    rail.style.transform = 'scaleY(' + (y / V.h).toFixed(4) + ')';
    setStep(n);
  }
  var stepsTick = false;
  window.addEventListener('scroll', function () {
    if (stepsTick) return;
    stepsTick = true;
    requestAnimationFrame(function () { stepsTick = false; syncSteps(); });
  }, { passive: true });
  window.addEventListener('resize', layoutSteps);
  afterLang.push(function () { layoutSteps(); if (window.ScrollTrigger) ScrollTrigger.refresh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutSteps);
  layoutSteps();
  steps.forEach(function (s, i) {
    s.addEventListener('click', function () {
      if (!desktop.matches) return;
      var y = V.pin
        ? window.scrollY + vSec.getBoundingClientRect().top + V.pad - V.top + V.len * (i + 0.12) / 4
        : window.scrollY + stepsBox.getBoundingClientRect().top + V.c[i] - window.innerHeight * 0.55 + 4;
      if (lenis) lenis.scrollTo(y, { duration: 0.9 });
      else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* ---------- сцена героя ---------- */
  var hero = $('#hero'), scene = $('#scene');
  var archLayer = $('.sc-layer--arch'), planLayer = $('.sc-layer--plan');
  var svg = $('.sc-arch'), scan = $('.sc-scan'), plan = $('#plan');
  var teeth = $$('.sc-arch .t');
  /* зубная формула: 0-15 верхний ряд слева направо, 16-31 нижний; отмечены 46, 44, 42 */
  var MARKS = [18, 20, 22];
  var pos = teeth.map(function (t) {
    var x = +t.getAttribute('data-x'), y = +t.getAttribute('data-y'), h = +t.getAttribute('data-h');
    return { x: x, y: y - h * 0.18, ax: x, ay: y - h };
  });
  /* путь лампы: верхний ряд слева направо, затем нижний справа налево */
  var ORDER = [];
  for (var oi = 0; oi < 16; oi++) ORDER.push(oi);
  for (oi = 31; oi >= 16; oi--) ORDER.push(oi);
  var lines = $$('.sc-arch .ln');
  var rows = $$('.plan-rows li');
  var planFt = $('.plan-ft');
  $$('.sc-arch .ln-dot').forEach(function (d) { d.remove(); });

  function fitHero() {
    var fit = desktop.matches && window.innerHeight >= 620 && hero.offsetHeight <= window.innerHeight + 2;
    hero.classList.toggle('hero--fit', fit);
  }

  function layoutLines() {
    if (!desktop.matches) return;
    var sr = svg.getBoundingClientRect();
    if (!sr.width) return;
    var k = 760 / sr.width;
    var pr = plan.getBoundingClientRect();
    lines.forEach(function (ln, i) {
      var cell = rows[i] && rows[i].querySelector('.cell');
      if (!cell) return;
      var cr = cell.getBoundingClientRect();
      var ex = (pr.left - sr.left) * k + 12;
      var ey = (cr.top + cr.height / 2 - sr.top) * k;
      var p = pos[MARKS[i]];
      var sx = p.ax, sy = p.ay + 30;
      var path = 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + 'C' + sx.toFixed(1) + ' ' + (sy + (ey - sy) * 0.75).toFixed(1) + ' ' + (sx + (ex - sx) * 0.35).toFixed(1) + ' ' + ey.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      ln.setAttribute('d', path);
    });
  }

  var orbit = { a: 0 };
  var litPrev = [];
  var introDone = false;
  function placeScan() {
    var w = svg.clientWidth, k = w / 760;
    var f = (orbit.a / (Math.PI * 2)) % 1; if (f < 0) f += 1;
    var q = f * ORDER.length, i0 = Math.floor(q) % ORDER.length, i1 = (i0 + 1) % ORDER.length, u = q - Math.floor(q);
    var p0 = pos[ORDER[i0]], p1 = pos[ORDER[i1]];
    var x = (p0.x + (p1.x - p0.x) * u) * k, y = (p0.y + (p1.y - p0.y) * u) * k;
    scan.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    var lit = [ORDER[u < 0.5 ? i0 : i1]];
    litPrev.forEach(function (i) { if (lit.indexOf(i) < 0) teeth[i].classList.remove('is-lit'); });
    lit.forEach(function (i) {
      if (litPrev.indexOf(i) < 0) teeth[i].classList.add('is-lit');
      if (!introDone) { var m = MARKS.indexOf(i); if (m > -1) mark(m); }
    });
    litPrev = lit;
  }
  var marked = {};
  function mark(m) {
    if (marked[m]) return;
    marked[m] = true;
    var t = teeth[MARKS[m]];
    t.classList.add('is-m');
    if (!hasGsap) return;
    gsap.fromTo(t, { scale: 1.35 }, { scale: 1, duration: 0.6, ease: 'back.out(2)', transformOrigin: '50% 50%' });
    gsap.to(lines[m], { strokeDashoffset: 0, duration: 0.9, ease: 'power2.out' });
    gsap.to(rows[m], { opacity: 1, x: 0, duration: 0.5, delay: 0.55, ease: 'power2.out' });
    if (m === MARKS.length - 1) gsap.to(planFt, { opacity: 1, y: 0, duration: 0.5, delay: 1, ease: 'power2.out' });
  }

  teeth.forEach(function (t) {
    t.addEventListener('click', function () {
      if (MARKS.indexOf(+t.getAttribute('data-i')) > -1) return;
      t.classList.toggle('is-m');
    });
  });

  function showAllStatic() {
    MARKS.forEach(function (i) { teeth[i].classList.add('is-m'); });
    introDone = true;
  }

  /* ---------- без GSAP страница остаётся рабочей ---------- */
  if (!hasGsap) {
    showAllStatic(); layoutLines(); fitHero();
    $$('.months i').forEach(function (i) { i.classList.add('on'); });
    window.addEventListener('resize', function () { layoutLines(); fitHero(); });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);
  gsap.defaults({ ease: 'power3.out', duration: 0.8 });

  /* плавная прокрутка */
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  var mm = gsap.matchMedia();

  /* --- герой: десктоп --- */
  mm.add('(min-width: 901px)', function () {
    fitHero(); layoutLines();
    if (reduce) { showAllStatic(); return; }

    gsap.set(lines, { strokeDashoffset: 1 });
    gsap.set(rows, { opacity: 0, x: -14 });
    gsap.set(planFt, { opacity: 0, y: 10 });
    var orbitLoop = null;

    var tl = gsap.timeline({ delay: 0.15 });
    tl.from('.sc-guides', { opacity: 0, scale: 0.9, transformOrigin: '50% 50%', duration: 1.2 }, 0)
      .from(teeth, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%', duration: 0.5, stagger: 0.028, ease: 'back.out(1.6)' }, 0.1)
      .from(plan, { opacity: 0, y: 40, scale: 0.96, duration: 1 }, 0.5)
      .to(scan, { opacity: 1, duration: 0.4 }, 1.0)
      .to(orbit, { a: Math.PI * 2, duration: 3.4, ease: 'power1.inOut', onUpdate: placeScan }, 1.0)
      .add(function () {
        introDone = true;
        MARKS.forEach(function (_, m) { mark(m); });
        orbitLoop = gsap.to(orbit, { a: '+=' + Math.PI * 2, duration: 18, ease: 'none', repeat: -1, onUpdate: placeScan });
      });

    /* заголовок по строкам */
    var split = null;
    var h1 = $('.hero-h1');
    function introText() {
      var items = ['.kicker--hero', '.hero-lead', '.hero-btns', '.hero-txt .tlink'];
      gsap.from(items, { opacity: 0, y: 24, duration: 0.9, stagger: 0.09, delay: 0.35, clearProps: 'all' });
      /* заголовок поднимается целиком: без SplitText текст не пересоздаётся и LCP не откладывается до конца анимации */
      gsap.from(h1, { y: 26, duration: 1, delay: 0.05, clearProps: 'transform' });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { introText(); layoutLines(); });
    else introText();

    /* глубина по курсору */
    var move = null;
    if (canHover) {
      var ax = gsap.quickTo(archLayer, 'x', { duration: 0.9, ease: 'power3.out' }), ay = gsap.quickTo(archLayer, 'y', { duration: 0.9, ease: 'power3.out' });
      var px = gsap.quickTo(planLayer, 'x', { duration: 0.9, ease: 'power3.out' }), py = gsap.quickTo(planLayer, 'y', { duration: 0.9, ease: 'power3.out' });
      move = function (e) {
        var nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
        ax(nx * -10); ay(ny * -10); px(nx * 18); py(ny * 18);
      };
      hero.addEventListener('pointermove', move);
    }

    /* уход героя под лист страницы */
    var out = gsap.timeline({ scrollTrigger: { trigger: '.sheet', start: 'top bottom', end: 'top top', scrub: true } });
    out.to(svg, { rotate: -14, scale: 0.9, opacity: 0.35, transformOrigin: '35% 50%', ease: 'none' }, 0)
       .to(plan, { yPercent: 28, ease: 'none' }, 0)
       .to('.hero-txt', { y: -60, opacity: 0.25, ease: 'none' }, 0)
       .to('.hero-bg', { opacity: 0.4, ease: 'none' }, 0);

    var vis = ScrollTrigger.create({
      trigger: hero, start: 'top bottom', end: 'bottom top',
      onToggle: function (s) {
        if (orbitLoop) { s.isActive ? orbitLoop.play() : orbitLoop.pause(); }
        hero.classList.toggle('is-off', !s.isActive);
      }
    });

    var onRes = function () { fitHero(); layoutLines(); placeScan(); };
    window.addEventListener('resize', onRes);
    afterLang.push(onRes);

    return function () {
      window.removeEventListener('resize', onRes);
      if (move) hero.removeEventListener('pointermove', move);
      if (orbitLoop) orbitLoop.kill();
      tl.kill(); vis.kill();
      gsap.set([archLayer, planLayer, svg, plan, rows, planFt, '.hero-txt', '.hero-bg', teeth], { clearProps: 'all' });
      hero.classList.remove('hero--fit');
    };
  });

  /* --- герой: телефон --- */
  mm.add('(max-width: 900px)', function () {
    hero.classList.remove('hero--fit');
    if (reduce) return;
    gsap.from('.sc-chart .tc', { opacity: 0, y: 8, duration: 0.4, stagger: { each: 0.018, from: 'start' } });
    gsap.from('.plan', { opacity: 0, y: 20, duration: 0.8, delay: 0.3 });
    gsap.from('.plan-rows li, .plan-ft', { opacity: 0, x: -10, duration: 0.5, stagger: 0.12, delay: 0.6 });
    gsap.from('.hero-txt > *', { opacity: 0, y: 20, duration: 0.8, stagger: 0.08, delay: 0.3 });
  });

  /* --- появление блоков --- */
  if (!reduce) {
    var groups = ['.sec-hd > *', '.svc', '.pay', '.fact', '.doc > p, .doc > h3', '.doc-about', '.kon-list > div', '.kon-btns .btn', '.zap-card', '.lic-doc', '.steps-cta', '.pay-cta', '.sec > .wrap > .tlink', '.ftr-in > *'];
    if (!desktop.matches) groups.push('.step-txt');
    var els = $$(groups.join(','));
    /* transition из CSS на время появления выключен: иначе он догоняет каждый кадр и блоки приезжают с опозданием */
    gsap.set(els, { opacity: 0, y: 28, transition: 'none' });
    ScrollTrigger.batch(els, {
      start: 'top 90%', once: true,
      onEnter: function (b) { gsap.to(b, { opacity: 1, y: 0, duration: 0.9, stagger: 0.07, overwrite: true, clearProps: 'transform,transition,opacity' }); }
    });

    /* рамка фото растёт из ячейки */
    var frames = $$('.frame, .ph').concat(desktop.matches ? [] : $$('.step-media'));
    frames.forEach(function (f) {
      gsap.fromTo(f, { clipPath: 'inset(38% 38% 38% 38% round 14px)', opacity: 0 }, {
        clipPath: 'inset(0% 0% 0% 0% round 28px)', opacity: 1, duration: 1.1, ease: 'power3.out', clearProps: 'clipPath',
        scrollTrigger: { trigger: f, start: 'top 88%', once: true }
      });
      var img = f.querySelector('img');
      if (img) gsap.fromTo(img, { scale: 1.18, transition: 'none' }, { scale: 1, duration: 1.4, ease: 'power3.out', clearProps: 'transform,transition', scrollTrigger: { trigger: f, start: 'top 88%', once: true } });
    });

    /* лёгкий параллакс фона тёмной секции */
    gsap.to('.hero-glow--c', { yPercent: 30, ease: 'none', scrollTrigger: { trigger: '.sec--pay', start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  /* шкала 24 месяцев */
  var months = $$('.months i');
  ScrollTrigger.create({
    trigger: '.months', start: 'top 85%', once: true,
    onEnter: function () {
      months.forEach(function (m, i) { gsap.delayedCall(reduce ? 0 : i * 0.06, function () { m.classList.add('on'); }); });
    }
  });

  /* счётчик */
  $$('[data-count]').forEach(function (el) {
    var to = +el.getAttribute('data-count'), o = { v: 0 };
    if (reduce) return;
    el.textContent = '0';
    ScrollTrigger.create({
      trigger: el, start: 'top 88%', once: true,
      onEnter: function () { gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out', onUpdate: function () { el.textContent = Math.round(o.v); } }); }
    });
  });

  window.addEventListener('load', function () { ScrollTrigger.refresh(); layoutLines(); fitHero(); });
})();

/* липкая панель прячется, пока на экране кнопки героя (иначе перекрывает их на телефоне) */
(function () {
  var b = document.querySelector('.hero-btns');
  if (!b || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (en) {
    document.body.classList.toggle('hero-cta-visible', en[0].isIntersecting);
  }, { threshold: 0.2 }).observe(b);
})();

/* шаги на телефоне: рисунок шага оживает, когда шаг на экране (на ПК это делает наведение) */
(function () {
  if (!('IntersectionObserver' in window)) return;
  var mq = window.matchMedia('(max-width: 900px)');
  var io = new IntersectionObserver(function (en) {
    if (!mq.matches) return;
    en.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('is-on'); });
  }, { threshold: 0.45 });
  document.querySelectorAll('.step').forEach(function (s) { io.observe(s); });
})();
