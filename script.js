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

  /* ---------- конверсии Google Ads ---------- */
  function fireConv(key) {
    if (typeof window.gtag_report_conversion !== 'function' || !window.AW_CONV) return;
    var sendTo = window.AW_CONV[key];
    if (sendTo) window.gtag_report_conversion(undefined, sendTo);
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="tel:"], a[href*="wa.me"]') : null;
    if (!a) return;
    fireConv(a.getAttribute('href').indexOf('tel:') === 0 ? 'phone' : 'contact');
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
    fireConv('form');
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

  /* ---------- сцена героя: рисунок зубов ----------
     появление, покачивание, блик и искры - CSS-анимации (работают и на телефоне без GSAP);
     здесь только глубина по курсору и уход героя при прокрутке на ПК */
  var hero = $('#hero');
  var artLayer = $('.sc-layer--art'), planLayer = $('.sc-layer--plan');
  var plan = $('#plan');

  function fitHero() {
    var fit = desktop.matches && window.innerHeight >= 620 && hero.offsetHeight <= window.innerHeight + 2;
    hero.classList.toggle('hero--fit', fit);
  }

  /* анимации героя на паузе, когда он ушёл с экрана (экономит батарею телефона) */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { hero.classList.toggle('is-off', !en[0].isIntersecting); }).observe(hero);
  }

  /* ---------- без GSAP страница остаётся рабочей ---------- */
  if (!hasGsap) {
    fitHero();
    $$('.months i').forEach(function (i) { i.classList.add('on'); });
    window.addEventListener('resize', fitHero);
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
    fitHero();
    if (reduce) return;

    gsap.from(['.kicker--hero', '.hero-h1', '.hero-lead', '.hero-btns', '.hero-txt .tlink'], { opacity: 0, y: 24, duration: 0.9, stagger: 0.08, delay: 0.1, clearProps: 'all' });

    /* глубина по курсору */
    var move = null;
    if (canHover) {
      var ax = gsap.quickTo(artLayer, 'x', { duration: 0.9 }), ay = gsap.quickTo(artLayer, 'y', { duration: 0.9 });
      var px = gsap.quickTo(planLayer, 'x', { duration: 0.9 }), py = gsap.quickTo(planLayer, 'y', { duration: 0.9 });
      move = function (e) {
        var nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
        ax(nx * -12); ay(ny * -12); px(nx * 18); py(ny * 18);
      };
      hero.addEventListener('pointermove', move);
    }

    /* уход героя под лист страницы */
    var out = gsap.timeline({ scrollTrigger: { trigger: '.sheet', start: 'top bottom', end: 'top top', scrub: true } });
    out.to('.sc-art', { scale: 0.92, opacity: 0.4, transformOrigin: '50% 40%', ease: 'none' }, 0)
       .to(plan, { yPercent: 24, ease: 'none' }, 0)
       .to('.hero-txt', { y: -60, opacity: 0.25, ease: 'none' }, 0);

    window.addEventListener('resize', fitHero);
    afterLang.push(fitHero);

    return function () {
      window.removeEventListener('resize', fitHero);
      if (move) hero.removeEventListener('pointermove', move);
      out.kill();
      gsap.set([artLayer, planLayer, '.sc-art', plan, '.hero-txt'], { clearProps: 'all' });
      hero.classList.remove('hero--fit');
    };
  });

  /* --- герой: телефон --- */
  mm.add('(max-width: 900px)', function () {
    hero.classList.remove('hero--fit');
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

  window.addEventListener('load', function () { ScrollTrigger.refresh(); fitHero(); });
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
  var steps = document.querySelectorAll('.step');
  /* первый шаг размечен включённым для ПК; на телефоне его рисунок должен сыграть, когда до него дошли */
  if (mq.matches) steps.forEach(function (st) { st.classList.toggle('is-on', false); });
  var io = new IntersectionObserver(function (en) {
    if (!mq.matches) return;
    en.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('is-on'); });
  }, { threshold: 0, rootMargin: '0px 0px -30% 0px' });
  steps.forEach(function (st) { io.observe(st); });
})();
