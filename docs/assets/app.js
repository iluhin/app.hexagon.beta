/* Hexagon client: interface, board, animations, AI and online play. */
(function () {
  'use strict';
  var E = window.HexEngine;
  var locale = window.HexLocale, tr = locale.translate;
  var CFG = window.HEX_CONFIG || {};
  var APP = window.HEX_APP || null;              // запущено внутри приложения (android | windows)
  var A = E.A, B = E.B, EMPTY = E.EMPTY;
  var SQ3 = Math.sqrt(3);
  var $ = function (id) { return document.getElementById(id); };
  var qa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var NS = 'http://www.w3.org/2000/svg';
  var SIZE_NAMES = { 4: 'Малое поле', 5: 'Классика', 6: 'Большое поле' };
  var COLOR_NAMES = { 1: 'Янтарь', 2: 'Лазурь' };
  var COLOR_GEN = { 1: 'Янтаря', 2: 'Лазури' };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function sizeName(size) { return tr(SIZE_NAMES[size]); }
  function colorName(color) { return tr(COLOR_NAMES[color]); }
  function levelName(level) { return tr(E.LEVELS[level].name); }

  /* Старые WebView (Chrome до 84 — например, Huawei на EMUI 9) не знают gap во
     flex-раскладке: кнопки слипаются. Там расставляем отступы сами. */
  (function flexGapCompat() {
    var t = document.createElement('div');
    t.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
    t.appendChild(document.createElement('div')); t.appendChild(document.createElement('div'));
    document.body.appendChild(t);
    var ok = t.scrollHeight === 1;
    document.body.removeChild(t);
    var test = !!window.HEX_NOGAP;                // проверка в современном браузере
    if (ok && !test) return;
    document.documentElement.classList.add('no-flex-gap');
    var px = function (v) { return parseFloat(v) || 0; };
    function fix() {
      qa('body *').forEach(function (el) {
        if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
        var cs = getComputedStyle(el);
        if (cs.display.indexOf('flex') < 0) return;
        if (el.__gap === undefined) el.__gap = [px(cs.columnGap), px(cs.rowGap)];
        var cg = el.__gap[0], rg = el.__gap[1];
        if (!cg && !rg) return;
        if (test) { el.style.columnGap = '0px'; el.style.rowGap = '0px'; }
        var col = cs.flexDirection.indexOf('column') === 0, side = col ? 'marginTop' : 'marginLeft';
        var kids = Array.prototype.filter.call(el.children, function (c) {
          var s = getComputedStyle(c);
          if (s.display === 'none' || s.position === 'absolute' || s.position === 'fixed') return false;
          if (c.__own === undefined) c.__own = px(s[side]) !== 0;   // свой отступ (или auto) не трогаем
          return true;
        });
        // иконка рядом с текстом: <svg/>Текст — отступ справа у иконки
        if (!col && cg) kids.forEach(function (c) {
          var n = c.nextSibling;
          if (n && n.nodeType === 3 && n.nodeValue.trim()) c.style.marginRight = cg + 'px';
        });
        kids.forEach(function (c) { if (!c.__own) c.style[side] = ''; if (!col) c.style.marginTop = ''; });
        // где ряд переносится: элемент начинается ниже конца предыдущего
        var wrap = !col && cs.flexWrap !== 'nowrap', line = 0;
        var box = kids.map(function (c) { return [c.offsetTop, c.offsetTop + c.offsetHeight]; });
        kids.forEach(function (c, i) {
          var newLine = wrap && i > 0 && box[i][0] >= box[i - 1][1] - 1;
          if (newLine) line++;
          if (!c.__own) c.style[side] = i === 0 || newLine ? '' : (col ? rg : cg) + 'px';
          if (line && rg) c.style.marginTop = rg + 'px';
        });
      });
    }
    var queued = false;
    var later = function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; fix(); }); } };
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) if (!(list[i].target instanceof SVGElement)) return later();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    addEventListener('resize', later);
    fix();
  })();

  /* ================================================================
     Настройки игрока (на устройстве)
     ================================================================ */
  var storagePrefix = CFG.standalone || CFG.beta ? 'hexagon.beta.' : 'hx1.';
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(storagePrefix + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(storagePrefix + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(storagePrefix + k); } catch (e) {} }
  };
  var prefs = Object.assign({ theme: 'auto', language: 'ru', liquidGlass: false, sound: true, haptics: true, gains: true, last: true, speed: 2,
    mode: 'cpu', level: CFG.level || 2, side: 1, size: CFG.size || 5 }, store.get('prefs', {}));
  prefs.language = locale.normalize(prefs.language);
  function savePrefs() { store.set('prefs', prefs); }
  function speed() { return prefs.speed === 0 ? 0 : prefs.speed === 1 ? 0.55 : 1; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && store.get('prefs', null) === null) prefs.speed = 1;

  function applyTheme() {
    var t = prefs.theme;
    if (t === 'auto') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = t === 'light' ? '#FFFBF4' : t === 'midnight' ? '#090F1D' : '#100B1E';
  }
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);

  function applyLocale() {
    document.documentElement.lang = locale.select(prefs.language);
    locale.apply(document.body);
    var title = tr(CFG.title || 'Гексагон');
    document.title = CFG.standalone || CFG.beta ? title + ' ' + CFG.version : title + ' — ' + tr(CFG.tagline || 'Захвати поле. Перекрась всё.');
  }
  applyLocale();

  /* ================================================================
     Сервер
     ================================================================ */
  var session = { csrf: '', user: null, guest: null, online: !CFG.standalone && navigator.onLine };
  function api(action, data, retry) {
    if (CFG.standalone) return Promise.reject(new Error(tr('Онлайн-режим сейчас выключен.')));
    var url = 'api.php?a=' + encodeURIComponent(action);
    var opt = { method: data === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: {} };
    if (data !== undefined) {
      opt.headers['Content-Type'] = 'application/json';
      opt.headers['X-CSRF'] = session.csrf;
      opt.body = JSON.stringify(data);
    }
    return fetch(url, opt).then(function (r) {
      return r.json().catch(function () { throw new Error(tr('Сервер ответил непонятно')); }).then(function (j) {
        if (j && j.csrf && r.status === 403 && !retry) { session.csrf = j.csrf; return api(action, data, true); }
        if (!r.ok || !j.ok) { var err = new Error(tr((j && j.error) || 'Не удалось связаться с сервером')); err.data = j; throw err; }
        return j;
      });
    });
  }
  function loadState() {
    return api('state').then(function (s) { applyState(s); return s; }).catch(function () { session.online = false; updateProfileUI(); });
  }
  function applyState(s) {
    if (s.csrf) session.csrf = s.csrf;
    if ('user' in s) session.user = s.user;
    if ('guest' in s) session.guest = s.guest;
    if (s.config) Object.assign(CFG, s.config);
    session.online = true;
    updateProfileUI();
    applyConfig();
  }

  function applyConfig() {
    setTimeout(function () { homeLayoutSoon(); }, 0);
    qa('[data-cfg]').forEach(function (el) {
      var k = el.dataset.cfg, v = CFG[k];
      if (v !== undefined && v !== null && v !== '') el.textContent = k === 'title' || k === 'tagline' ? tr(v) : v;
    });
    $('footer-text').hidden = !CFG.footer;
    if (APP) qa('[data-cfg="version"]').forEach(function (el) {
      el.textContent = APP.version + ' ' + tr(APP.platform === 'android' ? 'для Android' : 'для Windows') + (APP.parts ? ' · ' + tr('компоненты {version}', { version: APP.parts }) : '');
    });
    qa('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
    $('tab-online').hidden = CFG.online === false && !CFG.betaUrl;
    if (CFG.standalone && !CFG.betaUrl) {
      document.querySelector('.top-icons [data-open="rank"]').hidden = true;
      $('profile-chip').hidden = true;
    }
    if (CFG.standalone || CFG.beta) $('app-link').hidden = true;
    if (CFG.online === false && prefs.mode === 'online') setMode('cpu');
    var nt = CFG.notices || {}, bar = nt.bar, msg = nt.msg;
    if (bar && store.get('bar', '') !== bar.id) {
      $('notice-text').textContent = bar.text;
      var nb = $('notice-btn');
      nb.hidden = !bar.url; nb.textContent = bar.btn || ''; nb.href = bar.url || '#';
      $('notice').dataset.id = bar.id; $('notice').hidden = false;
    } else if (!bar) $('notice').hidden = true;
    noticeHeight();
    if (msg && store.get('msg', '') !== msg.id && !applyConfig.msgShown) {
      applyConfig.msgShown = true;
      $('msg-text').textContent = msg.text;
      setTimeout(function () { if (!openSheets.length) { openSheet('msg'); store.set('msg', msg.id); } }, 900);
    }
  }
  $('notice-close').onclick = function () { $('notice').hidden = true; store.set('bar', $('notice').dataset.id || ''); noticeHeight(); };
  // Высота плашки вычитается из высоты экранов, иначе партия не влезает и появляется прокрутка.
  function noticeHeight() {
    var n = $('notice');
    document.documentElement.style.setProperty('--nh', (n.hidden ? 0 : n.offsetHeight) + 'px');
  }
  window.addEventListener('resize', noticeHeight);
  $('notice-btn').addEventListener('click', function (e) {
    if (window.HexApp && HexApp.open) { e.preventDefault(); HexApp.open(this.href); }
  });

  /* ================================================================
     Звук и вибрация
     ================================================================ */
  var audio = null;
  function ctx() {
    if (!audio) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; audio = new C(); }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }
  function tone(f, dur, type, vol, delay, slide) {
    if (!prefs.sound) return;
    var a = ctx(); if (!a) return;
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  var sfx = {
    select: function () { tone(880, 0.07, 'sine', 0.05); },
    clone: function () { tone(420, 0.14, 'sine', 0.09, 0, 760); },
    jump: function () { tone(260, 0.2, 'triangle', 0.08, 0, 980); },
    flip: function (i) { tone(620 * Math.pow(1.12, i), 0.09, 'triangle', 0.06, 0); },
    pass: function () { tone(330, 0.12, 'sine', 0.05); tone(250, 0.16, 'sine', 0.05, 0.12); },
    error: function () { tone(160, 0.12, 'square', 0.03); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.26, 'triangle', 0.08, i * 0.11); }); },
    lose: function () { [392, 330, 262].forEach(function (f, i) { tone(f, 0.3, 'sine', 0.07, i * 0.16); }); }
  };
  function buzz(ms) { if (prefs.haptics && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) {} }

  /* ================================================================
     Поле: SVG-рисовалка с анимациями
     ================================================================ */
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function hexPoints(cx, cy, R, flat) {
    var p = [];
    for (var k = 0; k < 6; k++) {
      var ang = Math.PI / 180 * (60 * k + (flat ? 0 : 30));
      p.push((cx + R * Math.cos(ang)).toFixed(3) + ',' + (cy + R * Math.sin(ang)).toFixed(3));
    }
    return p.join(' ');
  }
  var PIECE_SHAPE = hexPoints(0, 0, 0.66, true);
  var PIECE_FACET = hexPoints(0, 0, 0.38, true);
  var PIECE_SHADOW = hexPoints(0, 0.1, 0.68, true);

  function Board(svg, size, opts) {
    this.svg = svg; this.size = size; this.opts = opts || {};
    this.g = E.geometry(size);
    this.build();
  }
  Board.prototype.pos = function (i) {
    var c = this.g.cells[i];
    return { x: 1.5 * c.q, y: SQ3 * (c.r + c.q / 2) };
  };
  Board.prototype.build = function () {
    var svg = this.svg, N = this.size - 1, self = this;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var fr = N * SQ3 + 1.35, pad = 0.25;
    var w = fr * Math.cos(Math.PI / 6) + pad, h = fr + pad;
    svg.setAttribute('viewBox', [-w, -h, w * 2, h * 2].map(function (v) { return v.toFixed(3); }).join(' '));
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    if (!this.opts.bare) {
      el('polygon', { 'class': 'frame-fill', points: hexPoints(0, 0, fr, false), 'stroke-linejoin': 'round' }, svg);
      el('polygon', { 'class': 'frame', points: hexPoints(0, 0, fr, false), 'stroke-linejoin': 'round' }, svg);
    }
    var cells = el('g', { 'class': 'cells' }, svg);
    this.lastLayer = el('g', { 'class': 'last' }, svg);
    this.pieceLayer = el('g', { 'class': 'pieces' }, svg);
    this.targetLayer = el('g', { 'class': 'targets' }, svg);
    this.hintLayer = el('g', { 'class': 'hints' }, svg);
    this.cellEls = []; this.pieces = []; this.inner = [];
    for (var i = 0; i < this.g.n; i++) {
      var p = this.pos(i);
      var c = el('polygon', { 'class': 'cell', points: hexPoints(p.x, p.y, 0.95, true) }, cells);
      el('polygon', { 'class': 'rim', points: hexPoints(p.x, p.y, 0.82, true) }, cells);
      this.cellEls.push(c);
      var outer = el('g', { transform: 'translate(' + p.x.toFixed(3) + ' ' + p.y.toFixed(3) + ')' }, this.pieceLayer);
      var inner = el('g', { 'class': 'piece empty' }, outer);
      el('polygon', { 'class': 'shadow', points: PIECE_SHADOW }, inner);
      el('polygon', { 'class': 'body-a', points: PIECE_SHAPE }, inner);
      el('polygon', { 'class': 'body-b', points: PIECE_SHAPE }, inner);
      el('polygon', { 'class': 'facet', points: PIECE_FACET }, inner);
      el('polygon', { 'class': 'shine', points: PIECE_SHAPE }, inner);
      this.pieces.push(inner);
    }
    this.board = new Array(this.g.n).fill(EMPTY);
    if (this.opts.onCell) {
      svg.onclick = function (e) { var i = self.cellAt(e.clientX, e.clientY); if (i >= 0) self.opts.onCell(i); };
      svg.onpointermove = function (e) { if (e.pointerType !== 'mouse') return; var i = self.cellAt(e.clientX, e.clientY); if (i !== self.hover) { self.hover = i; if (self.opts.onHover) self.opts.onHover(i); } };
      svg.onpointerleave = function () { self.hover = -1; if (self.opts.onHover) self.opts.onHover(-1); };
    }
  };
  Board.prototype.cellAt = function (cx, cy) {
    var m = this.svg.getScreenCTM(); if (!m) return -1;
    var pt = this.svg.createSVGPoint(); pt.x = cx; pt.y = cy;
    var p = pt.matrixTransform(m.inverse());
    var q = (2 / 3) * p.x, r = (-1 / 3) * p.x + (SQ3 / 3) * p.y, s = -q - r;
    var rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
    var dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    return E.idx(this.g, rq, rr);
  };
  Board.prototype.setPiece = function (i, v) {
    this.board[i] = v;
    this.pieces[i].setAttribute('class', 'piece ' + (v === A ? 'a' : v === B ? 'b' : 'empty'));
  };
  Board.prototype.render = function (b) { for (var i = 0; i < this.g.n; i++) this.setPiece(i, b[i]); };
  Board.prototype.clearMarks = function () {
    [this.targetLayer, this.hintLayer].forEach(function (l) { while (l.firstChild) l.removeChild(l.firstChild); });
    this.pieces.forEach(function (p) { p.classList.remove('sel'); p.classList.remove('movable'); });
  };
  Board.prototype.setSelected = function (i) { if (i >= 0) this.pieces[i].classList.add('sel'); };
  Board.prototype.setTargets = function (list, type, color, gains) {
    var self = this;
    list.forEach(function (i, k) {
      var p = self.pos(i);
      var g = el('g', { 'class': 'target ' + type + (prefs.speed ? ' target-in' : ''), style: '--tc: var(--' + (color === A ? 'a' : 'b') + ');animation-delay:' + (k * 12) + 'ms' }, self.targetLayer);
      el('polygon', { 'class': 'ring', points: hexPoints(p.x, p.y, type === 'clone' ? 0.62 : 0.56, true) }, g);
      if (gains && gains[i] !== undefined) {
        var t = el('text', { x: p.x.toFixed(3), y: p.y.toFixed(3) }, g);
        t.textContent = gains[i] ? '+' + gains[i] : '·';
        if (!gains[i]) g.classList.add('zero');
      }
    });
  };
  Board.prototype.setLast = function (from, to, type) {
    var l = this.lastLayer; while (l.firstChild) l.removeChild(l.firstChild);
    if (to === undefined || to < 0 || !prefs.last) return;
    var p = this.pos(to);
    el('polygon', { 'class': 'last-to', points: hexPoints(p.x, p.y, 0.86, true) }, l);
    if (type === 'jump' && from >= 0) { var f = this.pos(from); el('polygon', { 'class': 'last-from', points: hexPoints(f.x, f.y, 0.5, true) }, l); }
  };
  Board.prototype.markHint = function (from, to) {
    var self = this;
    [from, to].forEach(function (i) { var p = self.pos(i); el('polygon', { 'class': 'hint-mark', points: hexPoints(p.x, p.y, 0.8, true) }, self.hintLayer); });
  };
  /** Анимация хода. mv: {from, to, type, converted, color}. */
  Board.prototype.animate = function (mv) {
    var self = this, k = speed(), color = mv.color;
    if (!k || !this.pieces[mv.to].animate) {
      if (mv.type === 'jump') this.setPiece(mv.from, EMPTY);
      this.setPiece(mv.to, color);
      mv.converted.forEach(function (i) { self.setPiece(i, color); });
      return Promise.resolve();
    }
    var f = this.pos(mv.from), t = this.pos(mv.to), dx = f.x - t.x, dy = f.y - t.y, land;
    var target = this.pieces[mv.to];
    if (mv.type === 'jump') {
      this.setPiece(mv.from, EMPTY);
      this.setPiece(mv.to, color);
      target.parentNode.parentNode.appendChild(target.parentNode);
      land = target.animate([
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)' },
        { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 - 0.6) + 'px) scale(1.28)', offset: 0.5 },
        { transform: 'translate(0,0) scale(.92)', offset: 0.85 },
        { transform: 'translate(0,0) scale(1)' }
      ], { duration: 420 * k, easing: 'cubic-bezier(.45,.05,.35,1)' }).finished;
    } else {
      this.setPiece(mv.to, color);
      land = target.animate([
        { transform: 'translate(' + dx * 0.7 + 'px,' + dy * 0.7 + 'px) scale(.35)', opacity: 0.4 },
        { transform: 'translate(0,0) scale(1.12)', opacity: 1, offset: 0.7 },
        { transform: 'translate(0,0) scale(1)' }
      ], { duration: 300 * k, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished;
    }
    return land.then(function () {
      if (!mv.converted.length) return;
      return Promise.all(mv.converted.map(function (i, n) {
        var p = self.pieces[i];
        return sleep(n * 55 * k).then(function () {
          if (mv.sound) sfx.flip(n);
          return p.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(0,1.08)' }], { duration: 120 * k, easing: 'ease-in' }).finished;
        }).then(function () {
          self.setPiece(i, color);
          return p.animate([{ transform: 'scale(0,1.08)' }, { transform: 'scale(1.12,1)', offset: 0.65 }, { transform: 'scale(1,1)' }], { duration: 220 * k, easing: 'ease-out' }).finished;
        });
      }));
    }).catch(function () {});
  };

  /* ================================================================
     ИИ в фоне (с запасным вариантом без Worker)
     ================================================================ */
  // Поток собирается из того же engine.js, уже загруженного страницей: так он
  // работает и в приложении без сети, где отдельный файл воркера не перехватить.
  var worker = null, aiSeq = 0, aiWait = {};
  function failWorker() {
    worker = null;
    Object.keys(aiWait).forEach(function (id) { var w = aiWait[id]; delete aiWait[id]; w.fallback(); });
  }
  (function () {
    if (!window.Worker || !window.Blob || !window.fetch) return;
    var src = document.querySelector('script[src*="engine.js"]').src;
    fetch(src).then(function (r) { return r.text(); }).then(function (code) {
      var body = code + '\nself.onmessage=function(e){var d=e.data;self.postMessage({id:d.id,move:HexEngine.bestMove(d.size,d.board,d.color,d.level,{time:d.time})});};';
      var w = new Worker(URL.createObjectURL(new Blob([body], { type: 'application/javascript' })));
      w.onmessage = function (e) { var cb = aiWait[e.data.id]; delete aiWait[e.data.id]; if (cb) cb.done(e.data.move); };
      w.onerror = failWorker;
      worker = w;
    }).catch(function () { worker = null; });
  })();
  function think(size, board, color, level, time) {
    return new Promise(function (resolve) {
      var local = function () { setTimeout(function () { resolve(E.bestMove(size, board, color, level, { time: time })); }, 20); };
      if (!worker) { local(); return; }
      var id = ++aiSeq, settled = false;
      var finish = function (fn) { return function (v) { if (settled) return; settled = true; clearTimeout(t); fn(v); }; };
      aiWait[id] = { done: finish(resolve), fallback: finish(local) };
      var t = setTimeout(function () { if (aiWait[id]) { var w = aiWait[id]; delete aiWait[id]; w.fallback(); } }, (time || 500) + 4000);
      try { worker.postMessage({ id: id, size: size, board: board, color: color, level: level, time: time }); } catch (e) { failWorker(); }
    });
  }

  var heroDemo = (function () {
    var art = $('hero-art');
    var motion = matchMedia('(prefers-reduced-motion: reduce)');
    var timer = 0, generation = 0, nextMatch = 0;
    // Alternate two legal mini-matches featuring jumps, clones and captures for both colours.
    var matches = [
      [[18, 13], [0, 8], [16, 17], [11, 14], [2, 9], [7, 4], [14, 5], [8, 7], [13, 12], [17, 15], [13, 18]],
      [[2, 4], [11, 14], [4, 5], [14, 9], [7, 8], [5, 3], [9, 6], [4, 2]]
    ];

    function showLogo(winner, run) {
      art.dataset.heroState = 'logo';
      art.dataset.heroLead = winner === B ? 'azure' : 'amber';
      timer = setTimeout(function () { startMatch(run); }, 3900);
    }

    function startMatch(run) {
      if (run !== generation) return;
      var demo = new Board($('hero-board'), 3, {});
      var cells = E.initialBoard(3), turn = A, quiet = 0;
      var line = matches[nextMatch];
      nextMatch = (nextMatch + 1) % matches.length;
      demo.render(cells);
      art.dataset.heroState = 'board';

      function play(index) {
        if (run !== generation) return;
        var winner = E.result(demo.g, cells, quiet);
        if (winner || index === line.length) {
          timer = setTimeout(function () { showLogo(winner, run); }, 1200);
          return;
        }
        var move = line[index];
        var color = turn;
        var outcome = E.apply(demo.g, cells, move[0], move[1], color);
        if (!outcome) { showLogo(color, run); return; }
        art.dataset.heroLead = color === B ? 'azure' : 'amber';
        cells = outcome.board;
        quiet = E.quietAfter(quiet, outcome);
        turn = E.nextTurn(demo.g, cells, color);
        demo.animate({ from: move[0], to: move[1], type: outcome.type, converted: outcome.converted, color: color }).then(function () {
          if (run !== generation) return;
          demo.render(cells);
          timer = setTimeout(function () { play(index + 1); }, 420);
        });
      }

      timer = setTimeout(function () { play(0); }, 850);
    }

    function sync() {
      clearTimeout(timer);
      generation++;
      var runs = document.body.dataset.screen === 'home' && !document.hidden && !motion.matches && Boolean(prefs.speed);
      if (runs) art.setAttribute('data-hero-running', ''); else art.removeAttribute('data-hero-running');
      art.dataset.heroState = 'logo';
      if (runs) showLogo(nextMatch === 1 ? B : A, generation);
    }

    document.addEventListener('visibilitychange', sync);
    if (motion.addEventListener) motion.addEventListener('change', sync);
    else if (motion.addListener) motion.addListener(sync);
    return { sync: sync };
  })();

  /* ================================================================
     Экраны, окна, уведомления
     ================================================================ */
  function show(screen) {
    document.body.dataset.screen = screen;
    heroDemo.sync();
    if (screen === 'home') { refreshResume(); homeLayoutSoon(); }
    window.scrollTo(0, 0);
  }
  var openSheets = [];
  function openSheet(name) {
    var s = $('sheet-' + name); if (!s || !s.hidden) return;
    s.hidden = false; s.classList.remove('out');
    openSheets.push(name);
    s.style.zIndex = 50 + openSheets.length;
    var f = s.querySelector('input:not([type=checkbox]),.btn-primary'); if (f && window.innerWidth > 560) setTimeout(function () { f.focus(); }, 60);
    if (name === 'rank') loadRank();
    if (name === 'rules') rulesArt.start();
    if (name === 'profile') updateProfileUI();
    if (name === 'settings') syncSettings();
  }
  function closeSheet(name) {
    var s = $('sheet-' + name); if (!s || s.hidden) return;
    openSheets = openSheets.filter(function (n) { return n !== name; });
    if (name === 'rules') rulesArt.stop();
    if (!speed()) { s.hidden = true; return; }
    s.classList.add('out');
    setTimeout(function () { if (s.classList.contains('out')) { s.hidden = true; s.classList.remove('out'); } }, 200);
  }
  qa('.sheet').forEach(function (s) {
    var name = s.id.replace('sheet-', '');
    s.addEventListener('click', function (e) {
      if (e.target === s && ['result', 'wait'].indexOf(name) < 0) closeSheet(name);
      if (e.target.closest('[data-close]')) closeSheet(name);
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openSheets.length) { var n = openSheets[openSheets.length - 1]; if (n !== 'wait') closeSheet(n); }
  });
  function openBeta(view) {
    if (!CFG.standalone || !CFG.betaUrl) return false;
    if (!navigator.onLine) { toast(tr('Нужна связь с интернетом'), true); return true; }
    var url = new URL(CFG.betaUrl);
    url.searchParams.set('view', view);
    window.location.assign(url.href);
    return true;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-open]');
    if (!b) return;
    var view = b.dataset.open;
    if ((view === 'rank' || view === 'profile') && openBeta(view)) return;
    openSheet(view);
  });

  function toast(msg, err, ms) {
    var t = document.createElement('div');
    t.className = 'toast' + (err ? ' err' : '');
    t.textContent = msg;
    $('toasts').appendChild(t);
    while ($('toasts').children.length > 3) $('toasts').removeChild($('toasts').firstChild);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 260); }, ms || 2600);
  }

  var confirmCb = null;
  function confirmBox(title, text, ok, cb) {
    $('confirm-title').textContent = title; $('confirm-text').textContent = text; $('confirm-ok').textContent = ok;
    confirmCb = cb; openSheet('confirm');
  }
  $('confirm-ok').onclick = function () { closeSheet('confirm'); var cb = confirmCb; confirmCb = null; if (cb) cb(); };

  /* ================================================================
     Главная: выбор режима
     ================================================================ */
  var setup = document.querySelector('.setup');
  // Use the tallest mode to anchor the tabs while the card fits its active mode.
  function homeLayout() {
    var home = $('screen-home'), root = document.documentElement;
    var mobile = window.innerWidth <= 520, desktop = window.innerWidth >= 900;
    if ((!mobile && !desktop) || document.body.dataset.screen !== 'home') { root.style.removeProperty('--hx-space'); return; }
    root.style.setProperty('--hx-space', '0px');
    var cur = setup.dataset.mode, best = cur, tallest = 0;
    var modes = CFG.online === false ? ['cpu', 'pvp'] : ['cpu', 'pvp', 'online'];
    modes.forEach(function (m) {
      setup.dataset.mode = m;
      var height = setup.getBoundingClientRect().height;
      if (height > tallest) { tallest = height; best = m; }
    });
    if (desktop) {
      setup.dataset.mode = cur;
      home.style.setProperty('--hx-setup-height', tallest + 'px');
      return;
    }
    setup.dataset.mode = best;
    // при самом высоком режиме: всё, что между карточкой и подвалом, сверх обычного промежутка
    var foot = home.querySelector('.home-foot');
    var free = foot.getBoundingClientRect().top - setup.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(home).rowGap) || 0);
    setup.dataset.mode = cur;
    root.style.setProperty('--hx-space', Math.max(0, Math.floor(free / 3)) + 'px');
  }
  var homeLayoutT = 0;
  function homeLayoutSoon() { clearTimeout(homeLayoutT); homeLayoutT = setTimeout(homeLayout, 60); }
  addEventListener('resize', homeLayoutSoon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(homeLayoutSoon);

  function setMode(m) {
    prefs.mode = m; savePrefs();
    setup.dataset.mode = m;
    qa('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.mode === m)); });
  }
  qa('.tab').forEach(function (t) { t.onclick = function () {
    if (t.dataset.mode === 'online' && openBeta('online')) return;
    setMode(t.dataset.mode); sfx.select();
  }; });
  function syncSetup() {
    qa('.level').forEach(function (b) { b.classList.toggle('on', +b.dataset.level === prefs.level); });
    qa('#side-seg button').forEach(function (b) { b.classList.toggle('on', +b.dataset.side === prefs.side); });
    qa('#size-seg button').forEach(function (b) { b.classList.toggle('on', +b.dataset.size === prefs.size); });
  }
  qa('.level').forEach(function (b) { b.onclick = function () { prefs.level = +b.dataset.level; savePrefs(); syncSetup(); sfx.select(); }; });
  qa('#side-seg button').forEach(function (b) { b.onclick = function () { prefs.side = +b.dataset.side; savePrefs(); syncSetup(); sfx.select(); }; });
  qa('#size-seg button').forEach(function (b) { b.onclick = function () { prefs.size = +b.dataset.size; savePrefs(); syncSetup(); sfx.select(); }; });
  $('start-btn').onclick = function () {
    ctx();
    if (prefs.mode === 'pvp') startLocal({ mode: 'pvp', size: prefs.size });
    else startLocal({ mode: 'cpu', size: prefs.size, level: prefs.level, human: prefs.side || (Math.random() < 0.5 ? A : B) });
  };

  function refreshResume() {
    var s = store.get('save', null);
    if (!s || !s.moves) { $('resume').hidden = true; return; }
    var who = s.mode === 'pvp' ? tr('Вдвоём') : tr('Компьютер') + ' · ' + levelName(s.level);
    $('resume-sub').textContent = [who, sizeName(s.size), tr('Ход {number}', { number: s.moves.length + 1 })].join(' · ');
    $('resume').hidden = false;
  }
  $('resume-btn').onclick = function () { var s = store.get('save', null); if (s) { ctx(); startLocal(s, true); } };

  /* ================================================================
     Партия
     ================================================================ */
  var G = null, board = null;
  var ui = {
    game: $('screen-game'), mode: $('game-mode'), sub: $('game-sub'), status: $('status'), statusText: $('status-text'),
    pa: $('player-a'), pb: $('player-b'), na: $('name-a'), nb: $('name-b'), ra: $('role-a'), rb: $('role-b'),
    sa: $('score-a'), sb: $('score-b'), shareA: $('share-a'), shareB: $('share-b'),
    undo: $('act-undo'), hint: $('act-hint'), resign: $('act-resign'), again: $('act-new')
  };

  function newGameState(o) {
    return {
      mode: o.mode, size: o.size, level: o.level || 0, human: o.human || 0,
      moves: [], board: E.initialBoard(o.size), turn: A, quiet: 0, result: 0,
      selected: -1, busy: false, assisted: !!o.assisted, cpuId: o.cpuId || null, last: null, token: Math.random()
    };
  }

  function startLocal(o, resume) {
    stopOnline();
    G = newGameState(o);
    if (resume && o.moves && o.moves.length) {
      var r = E.replay(o.size, o.moves);
      if (!r.ok) { store.del('save'); toast(tr('Сохранённая партия повреждена'), true); return; }
      G.moves = o.moves.slice(); G.board = r.board; G.turn = r.turn; G.quiet = r.quiet; G.result = r.result;
      var lm = o.moves[o.moves.length - 1];
      G.last = { from: lm[0], to: lm[1], type: E.moveType(E.geometry(o.size), lm[0], lm[1]) };
    }
    setupGameScreen();
    if (G.mode === 'cpu' && !G.cpuId && session.online) {
      var tok = G.token;
      api('cpu_start', { size: G.size, level: G.level, human: G.human }).then(function (r) { if (G && G.token === tok) { G.cpuId = r.id; save(); } }).catch(function () {});
    }
    save();
    show('game');
    if (G.result) { finish(); return; }
    next();
  }

  function setupGameScreen() {
    if (!board || board.size !== G.size) board = new Board($('board'), G.size, { onCell: onCell, onHover: onHover });
    board.render(G.board);
    board.clearMarks();
    board.setLast(G.last ? G.last.from : -1, G.last ? G.last.to : -1, G.last && G.last.type);
    ui.game.dataset.mode = G.mode;
    var me = session.user ? session.user.name : tr('Вы');
    if (G.mode === 'cpu') {
      ui.mode.textContent = tr('Против компьютера');
      ui.sub.textContent = sizeName(G.size) + ' · ' + levelName(G.level);
      setNames(G.human === A ? me : tr('Компьютер'), G.human === A ? colorName(A) : levelName(G.level),
               G.human === B ? me : tr('Компьютер'), G.human === B ? colorName(B) : levelName(G.level));
    } else if (G.mode === 'pvp') {
      ui.mode.textContent = tr('Вдвоём');
      ui.sub.textContent = tr('{board} · одно устройство', { board: sizeName(G.size) });
      setNames(colorName(A), tr('Игрок 1'), colorName(B), tr('Игрок 2'));
    }
    ui.undo.hidden = ui.hint.hidden = G.mode === 'online';
    ui.again.hidden = G.mode === 'online';
    updateGameUI();
  }
  function setNames(na, ra, nb, rb) { ui.na.textContent = na; ui.ra.textContent = ra; ui.nb.textContent = nb; ui.rb.textContent = rb; }

  function isHumanTurn() {
    if (!G || G.result || G.busy) return false;
    if (G.mode === 'pvp') return true;
    if (G.mode === 'cpu') return G.turn === G.human;
    if (G.mode === 'online') return O && O.status === 'playing' && G.turn === O.color;
    return false;
  }

  function updateGameUI() {
    var s = E.count(G.board);
    ui.sa.textContent = s.a; ui.sb.textContent = s.b;
    ui.shareA.style.flexGrow = Math.max(s.a, 0.3); ui.shareB.style.flexGrow = Math.max(s.b, 0.3);
    ui.pa.classList.toggle('turn', !G.result && G.turn === A);
    ui.pb.classList.toggle('turn', !G.result && G.turn === B);
    var thinkingA = G.mode === 'cpu' && G.turn === A && G.human !== A && !G.result;
    var thinkingB = G.mode === 'cpu' && G.turn === B && G.human !== B && !G.result;
    ui.pa.classList.toggle('thinking', thinkingA); ui.pb.classList.toggle('thinking', thinkingB);
    if (thinkingA) ui.ra.textContent = tr('думает'); else if (G.mode === 'cpu' && G.human !== A) ui.ra.textContent = levelName(G.level);
    if (thinkingB) ui.rb.textContent = tr('думает'); else if (G.mode === 'cpu' && G.human !== B) ui.rb.textContent = levelName(G.level);
    var text, cls = G.turn === A ? 'a' : 'b';
    if (G.result) { text = 'Партия окончена'; cls = ''; }
    else if (G.mode === 'cpu') text = G.turn === G.human ? 'Ваш ход' : 'Ход компьютера';
    else if (G.mode === 'online') {
      if (!O || O.status !== 'playing') { text = 'Ожидание'; cls = ''; }
      else text = G.turn === O.color ? 'Ваш ход' : 'Ход соперника';
    } else text = 'Ход ' + COLOR_GEN[G.turn];
    text = tr(text);
    if (ui.statusText.textContent !== text) { ui.status.classList.remove('flash'); void ui.status.offsetWidth; ui.status.classList.add('flash'); }
    ui.statusText.textContent = text;
    ui.status.className = 'status ' + cls + (ui.status.classList.contains('flash') ? ' flash' : '');
    var canUndo = G.mode !== 'online' && !G.busy && G.moves.length > 0 && (G.mode === 'pvp' || G.moves.some(function (_, i) { return turnBefore(i) === G.human; }));
    ui.undo.disabled = !canUndo || G.mode === 'online';
    ui.hint.disabled = !isHumanTurn();
    ui.resign.disabled = !!G.result || (G.mode === 'online' && (!O || O.status !== 'playing'));
    board.svg.classList.toggle('locked', !isHumanTurn());
    if (isHumanTurn()) markMovable();
  }

  function markMovable() {
    var c = G.turn;
    for (var i = 0; i < board.g.n; i++) {
      if (G.board[i] !== c) continue;
      var m = E.movesFrom(board.g, G.board, i);
      if (m.clone.length || m.jump.length) board.pieces[i].classList.add('movable');
    }
  }

  var timeline = [];
  function turnBefore(i) {
    if (timeline.length !== G.moves.length + 1 || timeline.key !== G.token + ':' + G.moves.length) {
      timeline = [A]; timeline.key = G.token + ':' + G.moves.length;
      var g = E.geometry(G.size), b = E.initialBoard(G.size), t = A;
      for (var k = 0; k < G.moves.length; k++) {
        var r = E.apply(g, b, G.moves[k][0], G.moves[k][1], t); if (!r) break;
        b = r.board; t = E.nextTurn(g, b, t) || t; timeline.push(t);
      }
    }
    return timeline[i];
  }

  function select(i) {
    G.selected = i;
    board.clearMarks();
    if (isHumanTurn()) markMovable();
    if (i < 0) return;
    board.setSelected(i);
    var m = E.movesFrom(board.g, G.board, i), gains = null;
    if (prefs.gains) {
      gains = {};
      m.clone.concat(m.jump).forEach(function (t) { gains[t] = E.gain(board.g, G.board, t, G.turn); });
    }
    board.setTargets(m.jump, 'jump', G.turn, gains);
    board.setTargets(m.clone, 'clone', G.turn, gains);
  }

  /** Наведение мышью на клетку-цель: фишки, которые перекрасятся, слегка подсвечиваются. */
  function onHover(i) {
    qa('.piece.threat').forEach(function (p) { p.classList.remove('threat'); });
    if (!G || G.selected < 0 || i < 0 || G.board[i] !== EMPTY || !E.moveType(board.g, G.selected, i)) return;
    var o = E.other(G.turn);
    board.g.nb1[i].forEach(function (k) { if (G.board[k] === o) board.pieces[k].classList.add('threat'); });
  }

  function onCell(i) {
    if (!G) return;
    if (!isHumanTurn()) { if (G.mode === 'online' && O && O.status === 'playing' && !G.result) toast(tr('Сейчас ход соперника')); return; }
    var v = G.board[i], c = G.turn;
    if (v === c) {
      if (G.selected === i) { select(-1); return; }
      var m = E.movesFrom(board.g, G.board, i);
      if (!m.clone.length && !m.jump.length) { sfx.error(); toast(tr('Этой фишке некуда ходить')); return; }
      select(i); sfx.select(); buzz(6); return;
    }
    if (v === EMPTY) {
      if (G.selected >= 0) {
        var type = E.moveType(board.g, G.selected, i);
        if (type) { play(G.selected, i); return; }
      }
      // Пустая соседняя клетка — сразу клон от любой своей фишки рядом.
      var src = board.g.nb1[i].filter(function (k) { return G.board[k] === c; });
      if (src.length) { play(src[0], i); return; }
      if (G.selected >= 0) select(-1); else { sfx.error(); }
      return;
    }
    select(-1);
  }

  /** Ход текущего игрока (человек, компьютер, соперник онлайн). */
  function play(from, to, fromServer) {
    var color = G.turn;
    var r = E.apply(board.g, G.board, from, to, color);
    if (!r) { sfx.error(); return Promise.resolve(false); }
    var tok = G.token;
    G.busy = true;
    select(-1); board.clearMarks();
    board.setLast(-1, -1);
    (r.type === 'clone' ? sfx.clone : sfx.jump)(); buzz(r.converted.length ? 14 : 8);
    if (G.mode === 'online' && !fromServer) sendOnlineMove(from, to);
    G.moves.push([from, to]);
    G.board = r.board;
    G.quiet = E.quietAfter(G.quiet, r);
    G.last = { from: from, to: to, type: r.type };
    var res = E.result(board.g, G.board, G.quiet);
    var nextColor = res ? 0 : E.nextTurn(board.g, G.board, color);
    if (G.mode !== 'online') { G.result = res; G.turn = res ? 0 : nextColor; save(); }
    else { G.turn = res ? 0 : nextColor; }
    return board.animate({ from: from, to: to, type: r.type, converted: r.converted, color: color, sound: true }).then(function () {
      if (!G || G.token !== tok) return false;
      board.render(G.board);
      board.setLast(from, to, r.type);
      G.busy = false;
      if (!res && nextColor === color) {
        sfx.pass();
        toast(tr('{color} пропускает ход — ходить некуда', { color: colorName(E.other(color)) }));
      }
      if (G.mode !== 'online') next();
      else updateGameUI();
      return true;
    });
  }

  function next() {
    updateGameUI();
    if (G.result) { finish(); return; }
    if (G.mode === 'cpu' && G.turn !== G.human) cpuTurn();
  }

  function cpuTurn() {
    var tok = G.token, started = Date.now();
    G.busy = true; updateGameUI();
    var lvl = G.level, budget = E.LEVELS[lvl].time;
    think(G.size, G.board.slice(), G.turn, lvl, budget).then(function (mv) {
      var wait = Math.max(0, (speed() ? 520 : 150) - (Date.now() - started));
      return sleep(wait).then(function () {
        if (!G || G.token !== tok) return;
        G.busy = false;
        if (!mv) { G.turn = E.nextTurn(board.g, G.board, G.turn) || 0; next(); return; }
        play(mv.from, mv.to);
      });
    });
  }

  function save() {
    if (!G || G.mode === 'online') return;
    if (G.result || !G.moves.length) { store.del('save'); return; }
    store.set('save', { mode: G.mode, size: G.size, level: G.level, human: G.human, moves: G.moves, assisted: G.assisted, cpuId: G.cpuId });
  }

  ui.undo.onclick = function () {
    if (!G || G.busy || G.mode === 'online') return;
    var keep;
    if (G.mode === 'pvp') keep = G.moves.length - 1;
    else {
      keep = -1;
      for (var i = G.moves.length - 1; i >= 0; i--) if (turnBefore(i) === G.human) { keep = i; break; }
      if (keep < 0) return;
      G.assisted = true;
    }
    var moves = G.moves.slice(0, keep);
    var r = E.replay(G.size, moves);
    G.token = Math.random();
    G.moves = moves; G.board = r.board; G.turn = r.turn || A; G.quiet = r.quiet; G.result = 0; G.busy = false;
    var lm = moves[moves.length - 1];
    G.last = lm ? { from: lm[0], to: lm[1], type: E.moveType(board.g, lm[0], lm[1]) } : null;
    board.render(G.board); select(-1);
    board.setLast(G.last ? G.last.from : -1, G.last ? G.last.to : -1, G.last && G.last.type);
    sfx.select(); save(); next();
  };

  ui.hint.onclick = function () {
    if (!isHumanTurn()) return;
    var tok = G.token;
    ui.hint.disabled = true;
    if (G.mode === 'cpu') G.assisted = true;
    think(G.size, G.board.slice(), G.turn, 3, 500).then(function (mv) {
      if (!G || G.token !== tok || !mv) return;
      select(mv.from);
      board.markHint(mv.from, mv.to);
      ui.hint.disabled = false;
      save();
    });
  };

  ui.resign.onclick = function () {
    if (!G || G.result) return;
    if (G.mode === 'online') {
      confirmBox(tr('Сдаться?'), tr('Партия закончится, победа достанется сопернику.'), tr('Сдаться'), function () { onlineCall('resign'); });
      return;
    }
    confirmBox(tr('Сдаться?'), G.mode === 'cpu' ? tr('Партия будет засчитана как поражение.') : tr('{color} признаёт поражение.', { color: colorName(G.turn) }), tr('Сдаться'), function () {
      var loser = G.mode === 'cpu' ? G.human : G.turn;
      G.result = E.other(loser); G.resigned = loser; G.turn = 0;
      store.del('save');
      finish();
    });
  };
  ui.again.onclick = function () {
    if (!G) return;
    var fresh = function () { startLocal({ mode: G.mode, size: G.size, level: G.level, human: G.mode === 'cpu' ? (prefs.side || G.human) : 0 }); };
    if (G.moves.length && !G.result) confirmBox(tr('Начать заново?'), tr('Текущая партия не сохранится.'), tr('Заново'), fresh);
    else fresh();
  };
  $('game-back').onclick = function () {
    if (G && G.mode === 'online' && O && (O.status === 'playing')) {
      confirmBox(tr('Покинуть партию?'), tr('Уход из-за стола засчитывается как поражение.'), tr('Уйти'), function () { onlineCall('leave'); stopOnline(); show('home'); });
      return;
    }
    if (G && G.mode === 'online') { onlineCall('leave'); stopOnline(); }
    G && (G.token = Math.random());
    show('home');
  };
  $('sound-btn').onclick = function () { prefs.sound = !prefs.sound; savePrefs(); syncSoundBtn(); if (prefs.sound) sfx.select(); };
  function syncSoundBtn() { $('sound-btn').querySelector('use').setAttribute('href', prefs.sound ? '#i-sound' : '#i-mute'); }

  /* ================================================================
     Итог партии
     ================================================================ */
  function finish() {
    var s = E.count(G.board), res = G.result, card = document.querySelector('.result');
    var title, sub = '', cls = '';
    var meColor = G.mode === 'cpu' ? G.human : G.mode === 'online' && O ? O.color : 0;
    if (res === -1) { title = 'Ничья'; cls = 'draw'; sub = 'Поровну фишек — редкий исход.'; }
    else if (meColor) {
      var won = res === meColor;
      title = won ? 'Победа!' : 'Поражение';
      cls = (meColor === B ? 'cb' : 'ca') + (won ? '' : ' lose');   // значок — цвета фишек игрока
      if (G.resigned) sub = G.resigned === meColor ? 'Вы сдались.' : 'Соперник сдался.';
      else if (G.reason === 'timeout') sub = 'Соперник пропал со связи.';
      else if (G.reason === 'left') sub = won ? 'Соперник покинул стол.' : 'Вы покинули стол.';
      else sub = won ? (s[res === A ? 'b' : 'a'] === 0 ? 'Ни одной фишки соперника не осталось!' : 'Поле за вами.') : 'Соперник оказался сильнее. Попробуйте ещё.';
    } else {
      title = tr('Победа: {color}', { color: colorName(res) });
      cls = res === B ? 'cb' : 'ca';
      sub = G.resigned ? tr('{color} сдаётся.', { color: colorName(G.resigned) }) : 'Больше фишек на поле.';
    }
    card.className = 'sheet-card result ' + cls;
    $('result-title').textContent = tr(title);
    $('result-sub').textContent = tr(sub);
    $('result-a').textContent = s.a; $('result-b').textContent = s.b;
    $('result-extra').textContent = '';
    $('result-why').hidden = true;
    $('result-again').querySelector('span').textContent = tr(G.mode === 'online' ? 'Реванш' : 'Ещё партию');
    $('result-again').disabled = false;
    updateGameUI();
    var good = res === -1 ? null : (meColor ? res === meColor : true);
    setTimeout(function () {
      if (good) { sfx.win(); if (speed()) confetti(res === B ? 'b' : 'a'); } else if (good === false) sfx.lose();
      openSheet('result');
    }, speed() ? 650 : 100);
    if (G.mode === 'cpu') reportCpu();
    if (G.mode === 'pvp' && session.online && !G.resigned) api('pvp_finish', { size: G.size, moves: G.moves }).catch(function () {});
    if (G.mode === 'online') resultExtraOnline();
    store.del('save');
  }

  var CPU_ELO = { 1: 900, 2: 1100, 3: 1350, 4: 1600 };
  var CPU_CASES = { 1: ['Новичком', 'Новичка'], 2: ['Любителем', 'Любителя'], 3: ['Мастером', 'Мастера'], 4: ['Гроссмейстером', 'Гроссмейстера'] };
  function eloLine(d, now) {
    if (!d) return tr('Рейтинг не изменился: {rating}', { rating: esc(now) });
    var delta = '<b class="' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '+' : '−') + Math.abs(d) + '</b>';
    return tr('Рейтинг: {delta} → {rating}', { delta: delta, rating: esc(now) });
  }
  function reportCpu() {
    var g = G;
    if (CFG.standalone) return;
    if (!g.cpuId || !session.online) { if (!session.user) $('result-extra').textContent = tr('Войдите в профиль — победы будут сохраняться.'); return; }
    api('cpu_finish', { id: g.cpuId, moves: g.moves, resign: !!g.resigned, assisted: g.assisted }).then(function (r) {
      g.cpuId = null;
      if (!r.recorded) { $('result-extra').textContent = tr('Войдите в профиль — победы будут сохраняться.'); return; }
      session.user = r.user; updateProfileUI();
      var x = $('result-extra');
      if (!r.rated) x.textContent = tr('С подсказками и отменой — без рейтинга.');
      else {
        var lost = g.result !== -1 && g.result !== g.human;
        var level = locale.language() === 'ru' ? CPU_CASES[g.level][lost && !g.resigned ? 1 : 0] : levelName(g.level);
        var event = g.resigned ? 'Сдача в партии с {level}' : g.result === -1 ? 'Ничья с {level}' : lost ? 'Поражение от {level}' : 'Победа над {level}';
        var what = tr(event, { level: level + ' (' + CPU_ELO[g.level] + ')' });
        x.innerHTML = eloLine(r.delta, r.user.rating) + '<small>' + esc(what) + '</small>';
        $('result-why').hidden = false;
      }
    }).catch(function () {});
  }

  $('result-again').onclick = function () {
    if (G && G.mode === 'online') {
      $('result-again').disabled = true;
      $('result-extra').textContent = tr('Ждём согласия соперника…');
      onlineCall('rematch');
      return;
    }
    closeSheet('result');
    startLocal({ mode: G.mode, size: G.size, level: G.level, human: G.mode === 'cpu' ? (prefs.side || (Math.random() < 0.5 ? A : B)) : 0 });
  };
  $('result-view').onclick = function () { closeSheet('result'); };
  $('result-menu').onclick = function () {
    closeSheet('result');
    if (G && G.mode === 'online') { onlineCall('leave'); stopOnline(); }
    show('home');
  };

  function confetti(side) {
    var c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
    var dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    c.width = W * dpr; c.height = H * dpr; var x = c.getContext('2d'); x.scale(dpr, dpr);
    var css = getComputedStyle(document.documentElement);
    var cols = [css.getPropertyValue('--' + side + '-hi'), css.getPropertyValue('--' + side + '-lo'), css.getPropertyValue('--accent'), '#ffffff'];
    var parts = [];
    for (var i = 0; i < 90; i++) parts.push({ x: W / 2 + (Math.random() - 0.5) * 120, y: H * 0.42, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 5, r: 4 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length] });
    var t0 = performance.now();
    (function frame(t) {
      var dt = t - t0; x.clearRect(0, 0, W, H);
      parts.forEach(function (p) {
        p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.globalAlpha = Math.max(0, 1 - dt / 2400); x.fillStyle = p.c;
        x.beginPath(); for (var k = 0; k < 6; k++) { var an = Math.PI / 3 * k; x.lineTo(Math.cos(an) * p.r, Math.sin(an) * p.r); } x.fill(); x.restore();
      });
      if (dt < 2400) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  /* ================================================================
     Онлайн
     ================================================================ */
  var O = null, pollTimer = 0;
  function stopOnline() { clearTimeout(pollTimer); O = null; closeSheet('wait'); }

  function onlineStart(action, data) {
    if (!session.online) { toast(tr('Нет связи с сервером'), true); return; }
    ctx();
    var btns = [$('online-quick'), $('online-create')];
    btns.forEach(function (b) { b.disabled = true; });
    api(action, data).then(function (v) {
      O = { room: v.room, token: v.token, color: v.color, seq: 0, status: '', round: 0, code: v.code, private: v.private, size: v.size };
      onlineApply(v);
      schedulePoll();
    }).catch(function (e) { toast(e.message, true); }).then(function () { btns.forEach(function (b) { b.disabled = false; }); });
  }
  $('online-quick').onclick = function () { onlineStart('quick', { size: prefs.size }); };
  $('online-create').onclick = function () { onlineStart('create', { size: prefs.size }); };
  $('code-form').onsubmit = function (e) {
    e.preventDefault();
    var code = $('code-input').value.trim().toUpperCase();
    if (code.length < 5) { toast(tr('Код стола — 5 символов'), true); return; }
    onlineStart('join', { code: code });
  };
  $('wait-cancel').onclick = function () { onlineCall('leave'); stopOnline(); };
  $('invite-copy').onclick = function () {
    if (!O) return;
    var link = (APP ? 'https://hexagon.iluh.in/' : location.origin + location.pathname) + '?join=' + O.code;
    var done = function () { toast(tr('Ссылка скопирована')); };
    var invitation = tr('Сыграем в Гексагон? Код стола: {code}', { code: O.code });
    if (APP && APP.platform === 'android' && window.HexApp && HexApp.share) { HexApp.share(tr('Позвать друга'), invitation + '\n' + link); return; }
    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) navigator.share({ title: tr('Гексагон'), text: invitation, url: link }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, function () { prompt(tr('Ссылка на стол'), link); });
    else prompt(tr('Ссылка на стол'), link);
  };

  function schedulePoll() {
    clearTimeout(pollTimer);
    if (!O) return;
    pollTimer = setTimeout(function () {
      if (!O) return;
      var o = O;
      api('poll', { room: o.room, token: o.token, seq: o.seq }).then(function (v) {
        if (O !== o) return;
        if (!v.same) onlineApply(v);
      }).catch(function (e) {
        if (O !== o) return;
        if (e.data && e.data.gone) { toast(tr('Стол закрыт'), true); stopOnline(); show('home'); return; }
      }).then(function () { if (O === o) schedulePoll(); });
    }, O.status === 'playing' && G && G.turn === O.color ? 2200 : 900);
  }

  function onlineCall(action) {
    if (!O) return Promise.resolve();
    var o = O;
    return api(action, { room: o.room, token: o.token }).then(function (v) { if (O === o && v.room) onlineApply(v); }).catch(function (e) { if (action !== 'leave') toast(e.message, true); });
  }

  function sendOnlineMove(from, to) {
    var o = O;
    api('move', { room: o.room, token: o.token, from: from, to: to }).then(function (v) {
      if (O === o) { o.moves = v.moves; onlineApply(v, true); }
    }).catch(function (e) {
      if (O !== o) return;
      toast(e.message, true);
      if (e.data && e.data.room) { o.seq = -1; onlineApply(e.data, false, true); }
    });
  }

  function onlineApply(v, own, force) {
    var o = O; if (!o) return;
    var newRound = v.round !== o.round;
    // Пока идёт анимация, состояние не трогаем: следующий опрос принесёт его снова.
    if (G && G.mode === 'online' && G.busy && !newRound && !force) return;
    var wasPlaying = o.status === 'playing';
    o.status = v.status; o.color = v.color; o.token = v.token; o.names = v.names; o.ratings = v.ratings;
    o.seq = v.seq;
    if (v.status === 'waiting') {
      $('wait-title').textContent = tr(v.private ? 'Стол для друга' : 'Ищем соперника');
      $('wait-sub').textContent = tr(v.private ? 'Отправьте другу код или ссылку. Партия начнётся, когда он зайдёт.' : 'Как только кто-то зайдёт — партия начнётся.');
      $('invite').hidden = !v.private;
      $('invite-code').textContent = v.code;
      openSheet('wait');
      return;
    }
    closeSheet('wait');
    if (!G || G.mode !== 'online' || newRound || force) {
      // Новая партия (или реванш) — строим поле с нуля по данным сервера.
      G = newGameState({ mode: 'online', size: v.size });
      G.board = v.board.slice(); G.turn = v.turn; G.quiet = v.quiet; G.moves = new Array(v.moves);
      o.round = v.round;
      o.ratings0 = (v.ratings || []).slice();
      G.last = v.last ? { from: v.last.from, to: v.last.to, type: v.last.type } : null;
      if (!board || board.size !== G.size) board = new Board($('board'), G.size, { onCell: onCell, onHover: onHover });
      setupGameScreen();
      setOnlineNames();
      closeSheet('result');
      show('game');
      if (newRound && v.round > 1) toast(tr('Реванш! Вы играете за {color}', { color: colorName(o.color) }));
      else if (!wasPlaying) { sfx.win(); toast(tr('Соперник найден. Вы — {color}', { color: colorName(o.color) })); }
    } else if (!own && v.last && v.moves > G.moves.length && v.last.by !== o.color && v.moves === G.moves.length + 1 && !G.busy) {
      // Ход соперника: проигрываем анимацию.
      G.turn = v.last.by;
      play(v.last.from, v.last.to, true).then(function () { syncOnline(v); });
      return;
    }
    syncOnline(v);
  }

  function syncOnline(v) {
    if (!G || G.busy) return;
    var differs = v.board.some(function (x, i) { return x !== G.board[i]; });
    G.board = v.board.slice(); G.turn = v.turn; G.quiet = v.quiet;
    G.moves.length = v.moves;
    if (differs) { board.render(G.board); select(-1); }
    if (v.last) board.setLast(v.last.from, v.last.to, v.last.type);
    setOnlineNames();
    if (v.status === 'finished' && !G.result) {
      G.result = v.winner; G.reason = v.reason;
      G.resigned = v.reason === 'resign' ? E.other(v.winner) : 0;
      finish();
    } else if (v.status === 'finished' && G.result) {
      if (v.again[O.color - 1]) $('result-extra').textContent = tr('Ждём согласия соперника…');
      else if (v.again[2 - O.color]) $('result-extra').textContent = tr('Соперник хочет реванш!');
      if (v.reason === 'left') { $('result-extra').textContent = tr('Соперник ушёл из-за стола.'); $('result-again').disabled = true; }
    }
    updateGameUI();
  }

  function setOnlineNames() {
    if (!O || !O.names) return;
    var r = function (i) { return O.ratings && O.ratings[i] ? tr('рейтинг {rating}', { rating: O.ratings[i] }) : tr('гость'); };
    var me = O.color - 1;
    setNames(O.names[0] || '…', (me === 0 ? tr('Вы') + ' · ' : '') + r(0), O.names[1] || '…', (me === 1 ? tr('Вы') + ' · ' : '') + r(1));
    ui.mode.textContent = tr('Онлайн');
    ui.sub.textContent = sizeName(O.size || G.size) + (O.private ? ' · ' + tr('стол {code}', { code: O.code }) : '');
  }

  function resultExtraOnline() {
    if (!session.user) { $('result-extra').textContent = tr('Войдите в профиль, чтобы получать рейтинг.'); return; }
    var before = session.user.rating, o = O;
    var oi = o ? 2 - o.color : 1, oname = o && o.names ? o.names[oi] : null, orat = o && o.ratings0 ? o.ratings0[oi] : null;
    setTimeout(function () {
      loadState().then(function () {
        if (!session.user) return;
        var d = session.user.rating - before;
        if (!orat) { $('result-extra').textContent = tr('Соперник играл гостем — рейтинг не меняется.'); return; }
        var opponent = tr('Соперник: {name} ({rating})', { name: oname || '—', rating: orat });
        $('result-extra').innerHTML = eloLine(d, session.user.rating) + '<small>' + esc(opponent) + '</small>';
        $('result-why').hidden = false;
      });
    }, 400);
  }

  /* ================================================================
     Профиль, рейтинг, настройки
     ================================================================ */
  function initials(name) { return (name || '?').trim().slice(0, 1).toUpperCase(); }
  function updateProfileUI() {
    var u = session.user;
    $('chip-name').textContent = u ? u.name : tr('Гость');
    $('chip-sub').textContent = u ? tr('рейтинг {rating}', { rating: u.rating }) : tr(session.online || CFG.betaUrl ? 'Войти' : 'офлайн');
    $('chip-avatar').textContent = u ? initials(u.name) : '?';
    $('chip-avatar').classList.toggle('user', !!u);
    $('profile-guest').hidden = !!u; $('profile-user').hidden = !u;
    if (!u) return;
    $('me-name').textContent = u.name;
    $('me-avatar').textContent = initials(u.name);
    $('me-avatar').classList.add('user');
    var since = new Date(u.created * 1000);
    var date = since.toLocaleDateString(locale.language(), { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, '');
    $('me-since').textContent = tr('В игре с {date}', { date: date });
    var rate = u.games ? Math.round(u.wins / u.games * 100) : 0;
    $('me-stats').innerHTML =
      eloCard(u.rating) +
      stat(u.games, 'партий') + stat(u.wins, 'побед') + stat(rate + '%', 'успех') +
      stat(u.best_streak, 'лучшая серия') + stat(u.online, 'онлайн') + stat(u.best_score, 'рекорд фишек');
    var rows = '';
    [1, 2, 3, 4].forEach(function (l) {
      var x = (u.cpu && u.cpu[l]) || [0, 0];
      var p = x[0] ? Math.round(x[1] / x[0] * 100) : 0;
      rows += '<div class="cpu-row"><span>' + esc(levelName(l)) + '</span><span class="bar"><i style="width:' + p + '%"></i></span><span>' + x[1] + ' / ' + x[0] + '</span></div>';
    });
    $('me-cpu').innerHTML = '<div class="opt-label">' + tr('Победы над компьютером') + '</div>' + rows;
  }
  function eloCard(r) {
    var d = r - 1200;
    var delta = '<b class="' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '+' : '−') + Math.abs(d) + '</b>';
    var sub = d === 0 ? tr('Старт — 1200') : tr('{delta} от старта 1200', { delta: delta });
    return '<button class="elo-hero" type="button" data-open="elo" aria-label="' + esc(tr('Рейтинг {rating}. Как считается рейтинг', { rating: r })) + '">' +
      '<span class="elo-ic"><svg><use href="#i-trophy"/></svg></span>' +
      '<span class="elo-txt"><span class="elo-name">' + tr('Рейтинг') + '</span><span class="elo-sub">' + sub + '</span></span>' +
      '<span class="elo-num">' + r + '</span><svg class="elo-chev"><use href="#i-back"/></svg></button>';
  }
  function stat(v, l) { return '<div class="stat"><b>' + v + '</b><small>' + tr(l) + '</small></div>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  $('auth-form').onsubmit = function (e) {
    e.preventDefault();
    var btn = $('auth-submit'); btn.disabled = true; $('auth-error').textContent = '';
    api('auth', { name: $('auth-name').value, pass: $('auth-pass').value }).then(function (r) {
      var message = r.message || 'Готово';
      if (r.user) {
        var welcome = 'С возвращением, {name}!';
        var created = 'Профиль создан. Удачной игры, {name}!';
        if (message === welcome.replace('{name}', r.user.name)) message = tr(welcome, { name: r.user.name });
        else if (message === created.replace('{name}', r.user.name)) message = tr(created, { name: r.user.name });
      }
      applyState(r); toast(tr(message)); closeSheet('profile'); $('auth-pass').value = '';
      if (G && G.mode === 'cpu' && !G.result) setupGameScreen();
    }).catch(function (err) { $('auth-error').textContent = err.message; sfx.error(); }).then(function () { btn.disabled = false; });
  };
  $('delete-open').onclick = function () {
    var f = $('delete-form'); f.hidden = !f.hidden;
    if (!f.hidden) { $('delete-error').textContent = ''; $('delete-pass').focus(); }
  };
  $('delete-form').onsubmit = function (e) {
    e.preventDefault();
    var btn = $('delete-submit'); btn.disabled = true; $('delete-error').textContent = '';
    api('delete', { pass: $('delete-pass').value }).then(function (r) {
      $('delete-pass').value = ''; $('delete-form').hidden = true;
      applyState(r); closeSheet('profile'); toast(tr(r.message || 'Профиль удалён'));
    }).catch(function (err) { $('delete-error').textContent = err.message; sfx.error(); }).then(function () { btn.disabled = false; });
  };
  $('logout-btn').onclick = function () { api('logout', {}).then(function (r) { applyState(r); closeSheet('profile'); toast(tr('Вы вышли из профиля')); }); };

  function loadRank() {
    var list = $('rank-list');
    api('leaderboard').then(function (r) {
      if (!r.rows.length) { list.innerHTML = '<li class="empty">' + tr('Пока никого. Сыграйте первую партию!') + '</li>'; return; }
      list.innerHTML = r.rows.map(function (x, i) {
        var stats = tr('{wins} побед из {games} · {rate}%', { wins: x.wins, games: x.games, rate: x.rate });
        return '<li class="' + (x.me ? 'me' : '') + '"><span class="pos">' + (i + 1) + '</span><span class="who"><b>' + esc(x.name) + '</b><small>' + esc(stats) + '</small></span><span class="elo">' + x.rating + '</span></li>';
      }).join('');
    }).catch(function () { list.innerHTML = '<li class="empty">' + tr('Рейтинг доступен при подключении к сети.') + '</li>'; });
  }

  function syncSettings() {
    qa('#language-seg button').forEach(function (b) {
      var active = b.dataset.language === prefs.language;
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', String(active));
    });
    qa('#theme-seg button').forEach(function (b) { b.classList.toggle('on', b.dataset.themeSet === prefs.theme); });
    qa('#speed-seg button').forEach(function (b) { b.classList.toggle('on', +b.dataset.speed === prefs.speed); });
    $('set-glass').checked = prefs.liquidGlass === true;
    $('set-sound').checked = prefs.sound; $('set-haptics').checked = prefs.haptics;
    $('set-gains').checked = prefs.gains; $('set-last').checked = prefs.last;
  }
  qa('#language-seg button').forEach(function (b) {
    b.onclick = function () {
      var language = locale.normalize(b.dataset.language);
      if (language === prefs.language) return;
      prefs.language = language;
      savePrefs();
      applyLocale();
      applyConfig();
      updateProfileUI();
      refreshResume();
      renderAppLink();
      homeVersion();
      syncSettings();
    };
  });
  qa('#theme-seg button').forEach(function (b) { b.onclick = function () { prefs.theme = b.dataset.themeSet; savePrefs(); applyTheme(); syncSettings(); }; });
  $('set-glass').onchange = function () {
    prefs.liquidGlass = this.checked;
    savePrefs();
    document.documentElement.dataset.liquidGlass = this.checked ? 'on' : 'off';
  };
  qa('#speed-seg button').forEach(function (b) { b.onclick = function () { prefs.speed = +b.dataset.speed; savePrefs(); syncSettings(); document.body.classList.toggle('calm', !prefs.speed); heroDemo.sync(); }; });
  [['set-sound', 'sound'], ['set-haptics', 'haptics'], ['set-gains', 'gains'], ['set-last', 'last']].forEach(function (x) {
    $(x[0]).onchange = function () { prefs[x[1]] = this.checked; savePrefs(); syncSoundBtn(); if (G && board) { select(G.selected); if (G.last) board.setLast(G.last.from, G.last.to, G.last.type); else board.setLast(-1, -1); } };
  });

  /* ================================================================
     Rule illustrations
     ================================================================ */

  var rulesArt = (function () {
    var arts = [], timer = 0, on = false;
    function make(id, setupFn) {
      var svg = $(id), bd = new Board(svg, 3, { bare: true });
      return { bd: bd, setup: setupFn };
    }
    function cycle() {
      if (!on) return;
      arts.forEach(function (a) { a.setup(a.bd); });
      timer = setTimeout(function () {
        if (!on) return;
        arts.forEach(function (a) { if (a.move) a.bd.animate(a.move); });
        timer = setTimeout(cycle, 2200);
      }, 900);
    }
    return {
      start: function () {
        if (!arts.length) {
          var g = E.geometry(3), I = function (q, r) { return E.idx(g, q, r); };
          var blank = function () { return new Array(g.n).fill(EMPTY); };
          arts = [
            make('rule-clone', function (bd) { var b = blank(); b[I(0, 0)] = A; bd.render(b); bd.clearMarks(); bd.setTargets([I(1, 0)], 'clone', A); this.move = { from: I(0, 0), to: I(1, 0), type: 'clone', converted: [], color: A }; }),
            make('rule-jump', function (bd) { var b = blank(); b[I(-1, 0)] = A; bd.render(b); bd.clearMarks(); bd.setTargets([I(1, 0)], 'jump', A); this.move = { from: I(-1, 0), to: I(1, 0), type: 'jump', converted: [], color: A }; }),
            make('rule-capture', function (bd) { var b = blank(); b[I(-1, 0)] = A; b[I(1, -1)] = B; b[I(0, 1)] = B; b[I(1, 0)] = B; bd.render(b); bd.clearMarks(); bd.setTargets([I(0, 0)], 'clone', A, (function () { var o = {}; o[I(0, 0)] = 3; return o; })()); this.move = { from: I(-1, 0), to: I(0, 0), type: 'clone', converted: [I(1, -1), I(0, 1), I(1, 0)], color: A }; })
          ];
          arts.forEach(function (a) { a.setup = a.setup.bind(a); });
        }
        on = true; clearTimeout(timer); cycle();
      },
      stop: function () { on = false; clearTimeout(timer); }
    };
  })();

  /* ================================================================
     Запуск
     ================================================================ */
  if (!CFG.standalone) window.addEventListener('online', function () { session.online = true; loadState(); });
  window.addEventListener('offline', function () { session.online = false; updateProfileUI(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && O) schedulePoll(); });
  window.addEventListener('resize', function () { /* SVG масштабируется сам */ });
  document.body.classList.toggle('calm', !prefs.speed);

  /* ================================================================
     Приложение: кнопка «Назад» и обновления
     ================================================================ */
  // Системная «Назад» в Android: закрыть окно, выйти из партии в меню, иначе — выход.
  window.HexBack = function () {
    if (openSheets.length) {
      var top = openSheets[openSheets.length - 1];
      if (top === 'wait') $('wait-cancel').click(); else closeSheet(top);
      return true;
    }
    if (document.body.dataset.screen === 'game') { $('game-back').click(); return true; }
    return false;
  };

  // Обновления. Окно показываем, если игру поставили файлом; если магазином —
  // обновляет он. Установщик при установке файлом — не пустая строка, а
  // «Установщик пакетов» или браузер, поэтому магазины перечислены явно.
  var STORES = ['ru.vk.store', 'com.android.vending', 'com.huawei.appmarket',
    'com.sec.android.app.samsungapps', 'com.xiaomi.mipicks', 'com.xiaomi.market', 'com.nearme.gamecenter',
    'com.heytap.market', 'com.oppo.market', 'com.bbk.appstore', 'com.vivo.appstore', 'com.amazon.venezia'];
  function fromStore() { return !!(APP && APP.from && STORES.indexOf(String(APP.from)) > -1); }
  function newer(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < 3; i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d > 0; }
    return false;
  }
  function fmtSize(b) {
    b = +b || 0;
    if (b < 1048576) return tr('{size} КБ', { size: Math.max(1, Math.round(b / 1024)) });
    var size = (b / 1048576).toLocaleString(locale.language(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return tr('{size} МБ', { size: size });
  }
  /** Заметки: первая строка — подзаголовок, строки с «•» или «-» — пункты списка. */
  function notesHtml(list) {
    var many = list.length > 1;
    return list.map(function (x) {
      var head = [], items = [];
      String(x.notes || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (l) {
        if (/^[•\-*]\s*/.test(l)) items.push(l.replace(/^[•\-*]\s*/, ''));
        else if (items.length) items[items.length - 1] += ' ' + l;
        else head.push(l);
      });
      return (many ? '<div class="upd-v">' + esc(tr('Версия {version}', { version: x.version })) + '</div>' : '') +
        (head.length ? '<p>' + esc(head.join(' ')) + '</p>' : '') +
        (items.length ? '<ul>' + items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' : '');
    }).join('') || '<p>' + tr('Исправления и улучшения.') + '</p>';
  }
  function showUpdate(version, size, list, key) {
    if (Date.now() < +store.get('updSnooze.' + key, 0)) return;   // «Позже» — на сутки
    $('upd-title').textContent = tr('Гексагон') + ' ' + version;
    $('upd-size').textContent = tr('Версия {version}', { version: version }) + ' · ' + fmtSize(size) + (APP.platform === 'windows' ? ' · Windows' : '');
    $('upd-notes').innerHTML = notesHtml(list);
    $('sheet-update').dataset.key = key;
    var go = function () { if (openSheets.length) return setTimeout(go, 1500); openSheet('update'); };
    setTimeout(go, 600);
  }
  function checkUpdate() {
    if (!APP || !session.online) return;
    if (APP.platform === 'windows') {
      fetch('update.php?a=check&p=windows', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (u) {
        if (u && u.ok && newer(u.version, APP.version)) showUpdate(u.version, u.size, [{ version: u.version, notes: u.notes }], 'win' + u.version);
      }).catch(function () {});
      return;
    }
    if (APP.platform !== 'android' || fromStore()) return;
    fetch('update.php?a=check&code=' + (APP.code || 0), { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (u) {
      if (!u || !u.ok || u.versionCode <= (APP.code || 0)) return;
      // Имя версии то же, а сборка новее — так и пишем, иначе «1.0.1» поверх 1.0.1 сбивает с толку.
      var title = u.versionName === APP.version ? u.versionName + ' · ' + tr('сборка {version}', { version: u.versionCode }) : u.versionName;
      showUpdate(title, u.size, u.notesList && u.notesList.length ? u.notesList : [{ version: u.versionName, notes: u.notes }], 'apk' + u.versionCode);
    }).catch(function () {});
  }
  $('upd-later').onclick = function () { store.set('updSnooze.' + ($('sheet-update').dataset.key || ''), Date.now() + 24 * 3600e3); closeSheet('update'); };
  $('upd-go').onclick = function () { closeSheet('update'); if (window.HexApp) HexApp.update(); };
  if (APP) document.documentElement.classList.add('in-app', 'app-' + APP.platform);

  function renderAppLink() {
    var ua = navigator.userAgent, t;
    if (APP && APP.platform === 'android') t = 'Игра на других устройствах';
    else if (APP && APP.platform === 'windows') t = 'Игра на телефоне';
    else if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) t = 'Поставить игру на iPhone';
    else if (/Android/i.test(ua)) t = 'Скачать приложение для Android';
    else t = 'Приложение для телефона и Windows';
    $('app-link-text').textContent = tr(t);
  }
  renderAppLink();
  $('app-link').addEventListener('click', function (e) {
    if (APP && !navigator.onLine) { e.preventDefault(); toast(tr('Нужна связь с интернетом')); }
  });

  /* ================================================================
     Обновление по частям (docs/ota.md): приложение докачивает новую
     ревизию страницы и стилей в фоне; применяем её на главном экране, когда
     нет открытых окон, — посреди партии ничего не подменяется.
     ================================================================ */
  var OTA = { ready: '', applying: false, watch: 0 };
  function otaOk() { return APP && APP.platform === 'android' && window.HexApp && HexApp.otaState; }
  function otaAlive() { try { if (otaOk() && HexApp.otaAlive) HexApp.otaAlive(); } catch (e) {} }
  function otaQuiet() {
    return document.body.dataset.screen === 'home' && !openSheets.length && document.visibilityState === 'visible';
  }
  function otaWatch() {
    clearInterval(OTA.watch);
    OTA.watch = setInterval(function () {
      if (!OTA.ready || OTA.applying) return clearInterval(OTA.watch);
      if (!otaQuiet()) return;
      clearInterval(OTA.watch);
      OTA.applying = true;
      toast(tr('Обновляю игру…'), false, 1600);
      setTimeout(function () {
        // за эти секунды игрок мог начать партию или открыть окно
        if (!otaQuiet()) { OTA.applying = false; otaWatch(); return; }
        store.set('partsFrom', String(APP.parts || ''));
        try { HexApp.otaApply(); } catch (e) { OTA.applying = false; }
      }, 1400);
    }, 1500);
  }
  /** Сюда приложение присылает стадии: found, dl, ready, fail. */
  window.HEX_OTA = function (ev) {
    if (!ev || OTA.applying) return;
    if (ev.stage === 'ready') { OTA.ready = ev.version || 'новая'; otaWatch(); }
  };
  if (otaOk()) {
    var partsFrom = store.get('partsFrom', null);
    if (partsFrom !== null) {
      store.del('partsFrom');
      if (APP.parts && partsFrom !== String(APP.parts)) {
        setTimeout(function () { toast(tr('Игра обновлена') + ' · ' + tr('компоненты {version}', { version: APP.parts }), false, 3600); }, 900);
        var hv = $('home-ver'); if (hv) hv.classList.add('ota-new');
      }
    }
    try {
      var otaSt = JSON.parse(HexApp.otaState() || '{}');
      if (otaSt.ready) { OTA.ready = otaSt.ready; otaWatch(); }
    } catch (e) {}
  }

  /* ================================================================
     Version label
     ================================================================ */
  function homeVersion() {
    var el = $('home-ver'); if (!el) return;
    if (APP && APP.platform === 'android') el.textContent = APP.version + ' (' + (APP.code || 0) + ') · ' + tr('компоненты {version}', { version: APP.parts || tr('из сборки') });
    else if (APP && APP.platform === 'windows') el.textContent = tr('Программа {app} для Windows · Сайт {web}', { app: APP.version, web: CFG.version || '' });
    else el.textContent = tr('Версия {version}', { version: CFG.version || '' });
  }
  homeVersion();

  window.HexDebug = function () { return { G: G, O: O, prefs: prefs }; };
  applyTheme();
  setMode(CFG.online === false && prefs.mode === 'online' ? 'cpu' : prefs.mode);
  syncSetup(); syncSoundBtn(); applyConfig(); updateProfileUI();
  show('home');
  homeLayout();
  otaAlive();          // интерфейс построен — ревизия компонентов рабочая
  if (!CFG.standalone) loadState().then(function () {
    checkUpdate();
    var m = /[?&]join=([A-Za-z0-9]{5})/.exec(location.search);
    if (m) {
      history.replaceState(null, '', location.pathname);
      setMode('online');
      onlineStart('join', { code: m[1].toUpperCase() });
      return;
    }
    if (!CFG.beta) return;
    var view = new URLSearchParams(location.search).get('view');
    if (view === 'online' && CFG.online !== false) setMode('online');
    if (view === 'rank' || view === 'profile') openSheet(view);
  });
  if (!APP && 'serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
