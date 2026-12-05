/*!
 * Гексагон — игровой движок и ИИ.
 * Общий для сайта, Web Worker'а, Android- и Windows-приложений.
 *
 * Поле — шестиугольник из шестиугольных клеток, осевые координаты (q, r).
 * Ход: выбрать свою фишку и поставить её на пустую клетку
 *   • на расстоянии 1 — «клон»: исходная фишка остаётся;
 *   • на расстоянии 2 — «прыжок»: исходная клетка освобождается.
 * Все фишки соперника вокруг клетки назначения перекрашиваются.
 * Если ходить нечем — ход пропускается. Партия заканчивается, когда ходов
 * нет ни у кого (или у кого-то не осталось фишек). Больше фишек — победа.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HexEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EMPTY = 0, A = 1, B = 2;
  var DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  var SIZES = [4, 5, 6];
  /** Столько прыжков подряд без захвата — и партия заканчивается подсчётом. */
  var QUIET_LIMIT = 40;
  var geoCache = {};

  /** Геометрия поля радиуса size-1: клетки, соседи на 1 и на 2. */
  function geometry(size) {
    if (geoCache[size]) return geoCache[size];
    var N = size - 1, cells = [], index = {};
    for (var q = -N; q <= N; q++) {
      for (var r = -N; r <= N; r++) {
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > N) continue;
        index[q + ',' + r] = cells.length;
        cells.push({ q: q, r: r });
      }
    }
    var nb1 = [], nb2 = [];
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i], one = [], two = [];
      for (var j = 0; j < cells.length; j++) {
        if (i === j) continue;
        var d = cells[j], dq = d.q - c.q, dr = d.r - c.r;
        var dist = (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
        if (dist === 1) one.push(j); else if (dist === 2) two.push(j);
      }
      nb1.push(one); nb2.push(two);
    }
    var g = { size: size, n: cells.length, cells: cells, index: index, nb1: nb1, nb2: nb2 };
    geoCache[size] = g;
    return g;
  }

  function idx(g, q, r) { var k = g.index[q + ',' + r]; return k === undefined ? -1 : k; }

  /** Стартовая расстановка: по три фишки в чередующихся углах. */
  function initialBoard(size) {
    var g = geometry(size), N = size - 1, b = new Array(g.n);
    for (var i = 0; i < g.n; i++) b[i] = EMPTY;
    [[N, 0], [-N, N], [0, -N]].forEach(function (p) { b[idx(g, p[0], p[1])] = A; });
    [[0, N], [-N, 0], [N, -N]].forEach(function (p) { b[idx(g, p[0], p[1])] = B; });
    return b;
  }

  function other(c) { return c === A ? B : A; }

  function count(b) {
    var a = 0, bb = 0, e = 0;
    for (var i = 0; i < b.length; i++) { var v = b[i]; if (v === A) a++; else if (v === B) bb++; else e++; }
    return { a: a, b: bb, empty: e };
  }

  /**
   * Все ходы цвета. Клоны в одну и ту же клетку равноценны, поэтому для каждой
   * клетки назначения остаётся один клон. Ход: {from, to, jump}.
   */
  function moves(g, b, color) {
    var out = [], cloneSeen = {}, i, j, k, t;
    for (i = 0; i < g.n; i++) {
      if (b[i] !== color) continue;
      var one = g.nb1[i];
      for (k = 0; k < one.length; k++) {
        t = one[k];
        if (b[t] === EMPTY && !cloneSeen[t]) { cloneSeen[t] = 1; out.push({ from: i, to: t, jump: false }); }
      }
    }
    for (i = 0; i < g.n; i++) {
      if (b[i] !== color) continue;
      var two = g.nb2[i];
      for (k = 0; k < two.length; k++) {
        t = two[k];
        if (b[t] === EMPTY && !cloneSeen[t]) out.push({ from: i, to: t, jump: true });
      }
    }
    // Прыжки туда, куда можно клонироваться, не нужны ИИ — но нужны игроку.
    return out;
  }

  /** Все ходы для конкретной фишки (для подсветки у игрока). */
  function movesFrom(g, b, from) {
    var res = { clone: [], jump: [] }, k;
    for (k = 0; k < g.nb1[from].length; k++) if (b[g.nb1[from][k]] === EMPTY) res.clone.push(g.nb1[from][k]);
    for (k = 0; k < g.nb2[from].length; k++) if (b[g.nb2[from][k]] === EMPTY) res.jump.push(g.nb2[from][k]);
    return res;
  }

  function hasMove(g, b, color) {
    for (var i = 0; i < g.n; i++) {
      if (b[i] !== color) continue;
      var one = g.nb1[i], two = g.nb2[i], k;
      for (k = 0; k < one.length; k++) if (b[one[k]] === EMPTY) return true;
      for (k = 0; k < two.length; k++) if (b[two[k]] === EMPTY) return true;
    }
    return false;
  }

  /** Тип хода из from в to: 'clone' | 'jump' | null. */
  function moveType(g, from, to) {
    if (g.nb1[from].indexOf(to) >= 0) return 'clone';
    if (g.nb2[from].indexOf(to) >= 0) return 'jump';
    return null;
  }

  /** Сколько фишек перекрасит ход в клетку to. */
  function gain(g, b, to, color) {
    var o = other(color), n = 0, nb = g.nb1[to];
    for (var k = 0; k < nb.length; k++) if (b[nb[k]] === o) n++;
    return n;
  }

  /** Применить ход к копии доски. Возвращает {board, converted, type} или null. */
  function apply(g, b, from, to, color) {
    if (from < 0 || from >= g.n || to < 0 || to >= g.n) return null;
    if (b[from] !== color || b[to] !== EMPTY) return null;
    var type = moveType(g, from, to);
    if (!type) return null;
    var nb = b.slice(), o = other(color), conv = [];
    nb[to] = color;
    if (type === 'jump') nb[from] = EMPTY;
    var around = g.nb1[to];
    for (var k = 0; k < around.length; k++) if (nb[around[k]] === o) { nb[around[k]] = color; conv.push(around[k]); }
    return { board: nb, converted: conv, type: type };
  }

  /**
   * Итог: 0 — партия идёт, A/B — победитель, -1 — ничья.
   */
  function result(g, b, quiet) {
    var s = count(b);
    var over = s.a === 0 || s.b === 0 || s.empty === 0 || (quiet || 0) >= QUIET_LIMIT ||
      (!hasMove(g, b, A) && !hasMove(g, b, B));
    if (!over) return 0;
    return s.a > s.b ? A : s.b > s.a ? B : -1;
  }

  /** Чей ход после хода color: соперник, если ему есть чем ходить, иначе снова color. */
  function nextTurn(g, b, color) {
    var o = other(color);
    if (hasMove(g, b, o)) return o;
    if (hasMove(g, b, color)) return color;
    return 0;
  }

  /**
   * Партия по списку ходов — для проверки, воспроизведения и сохранения.
   * Возвращает {ok, board, turn, quiet, result}.
   */
  function replay(size, list) {
    var g = geometry(size), b = initialBoard(size), turn = A, quiet = 0;
    for (var i = 0; i < list.length; i++) {
      if (!turn || result(g, b, quiet)) return { ok: false, at: i, board: b, turn: turn, quiet: quiet, result: 0 };
      var m = list[i], r = apply(g, b, m[0], m[1], turn);
      if (!r) return { ok: false, at: i, board: b, turn: turn, quiet: quiet, result: 0 };
      b = r.board;
      quiet = quietAfter(quiet, r);
      turn = nextTurn(g, b, turn);
    }
    var res = result(g, b, quiet);
    return { ok: true, board: b, turn: res ? 0 : turn, quiet: quiet, result: res };
  }

  /** Счётчик «тихих» ходов: растёт на прыжке без захвата, иначе сбрасывается. */
  function quietAfter(quiet, r) { return r.type === 'jump' && !r.converted.length ? quiet + 1 : 0; }

  /* ================================================================
     ИИ: альфа-бета с итеративным углублением и бюджетом времени.
     ================================================================ */

  var LEVELS = {
    1: { name: 'Новичок',  depth: 1, noise: 6, blunder: 0.35, time: 60 },
    2: { name: 'Любитель', depth: 1, noise: 1.5, blunder: 0.08, time: 120 },
    3: { name: 'Мастер',   depth: 3, noise: 0.4, blunder: 0, time: 450 },
    4: { name: 'Гроссмейстер', depth: 6, noise: 0, blunder: 0, time: 1100 }
  };

  function now() { return (typeof performance !== 'undefined' ? performance : Date).now(); }

  /** Оценка позиции с точки зрения me: материал, затем пустоты-угрозы. */
  function evaluate(g, b, me) {
    var o = other(me), mine = 0, theirs = 0, i;
    for (i = 0; i < g.n; i++) { if (b[i] === me) mine++; else if (b[i] === o) theirs++; }
    if (mine === 0) return -10000;
    if (theirs === 0) return 10000;
    // Уязвимость: пустые клетки рядом с моими фишками, куда соперник может прийти.
    var exposed = 0, holes = 0;
    for (i = 0; i < g.n; i++) {
      if (b[i] !== EMPTY) continue;
      var nb = g.nb1[i], m = 0, t = 0, k;
      for (k = 0; k < nb.length; k++) { if (b[nb[k]] === me) m++; else if (b[nb[k]] === o) t++; }
      if (m && t) exposed += m - t;
      if (m >= 4) holes++;
    }
    return (mine - theirs) * 100 - exposed * 6 + holes * 2;
  }

  function orderMoves(g, b, list, color) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      m.s = gain(g, b, m.to, color) * 10 + (m.jump ? 0 : 6);
    }
    list.sort(function (x, y) { return y.s - x.s; });
    return list;
  }

  function search(g, b, color, me, depth, alpha, beta, ctx) {
    if (++ctx.nodes % 512 === 0 && now() > ctx.deadline) ctx.stop = true;
    if (ctx.stop) return 0;
    var res = result(g, b);
    if (res !== 0) {
      if (res === -1) return 0;
      var s = count(b), diff = me === A ? s.a - s.b : s.b - s.a;
      return (res === me ? 50000 : -50000) + diff * 100 + (res === me ? depth : -depth);
    }
    if (depth <= 0) return evaluate(g, b, me);
    var list = moves(g, b, color);
    if (!list.length) return search(g, b, other(color), me, depth - 1, alpha, beta, ctx);
    orderMoves(g, b, list, color);
    var maxing = color === me, best = maxing ? -Infinity : Infinity;
    for (var i = 0; i < list.length; i++) {
      var r = apply(g, b, list[i].from, list[i].to, color);
      var v = search(g, r.board, other(color), me, depth - 1, alpha, beta, ctx);
      if (ctx.stop) return best === -Infinity || best === Infinity ? v : best;
      if (maxing) { if (v > best) best = v; if (best > alpha) alpha = best; }
      else { if (v < best) best = v; if (best < beta) beta = best; }
      if (alpha >= beta) break;
    }
    return best;
  }

  /**
   * Лучший ход для color на уровне 1..4. Возвращает {from, to, jump} или null.
   * opts.time — бюджет в мс (переопределяет уровень), opts.random — генератор.
   */
  function bestMove(size, b, color, level, opts) {
    opts = opts || {};
    var L = LEVELS[level] || LEVELS[3], g = geometry(size), rnd = opts.random || Math.random;
    var list = moves(g, b, color);
    if (!list.length) return null;
    orderMoves(g, b, list, color);
    if (L.blunder && rnd() < L.blunder) return strip(list[Math.floor(rnd() * list.length)]);

    var start = now(), budget = opts.time || L.time;
    var ctx = { nodes: 0, stop: false, deadline: start + budget };
    var scored = list.map(function (m) { return { m: m, v: 0 }; });
    var bestFound = null;
    for (var depth = 1; depth <= L.depth; depth++) {
      var alpha = -Infinity, completed = true;
      for (var i = 0; i < scored.length; i++) {
        var r = apply(g, b, scored[i].m.from, scored[i].m.to, color);
        var v = search(g, r.board, other(color), color, depth - 1, alpha === -Infinity ? -Infinity : alpha - 1, Infinity, ctx);
        if (ctx.stop) { completed = false; break; }
        scored[i].v = v;
        if (v > alpha) alpha = v;
      }
      if (!completed) break;
      scored.sort(function (x, y) { return y.v - x.v; });
      bestFound = scored.slice();
      if (Math.abs(scored[0].v) >= 40000) break;
    }
    if (!bestFound) bestFound = scored;
    // Шум: слабые уровни иногда берут не лучший, но близкий ход.
    if (L.noise) {
      var pick = bestFound.map(function (x) { return { m: x.m, v: x.v + (rnd() * 2 - 1) * L.noise * 100 }; });
      pick.sort(function (x, y) { return y.v - x.v; });
      return strip(pick[0].m);
    }
    var top = bestFound[0].v, ties = bestFound.filter(function (x) { return x.v === top; });
    return strip(ties[Math.floor(rnd() * ties.length)].m);
  }

  function strip(m) { return { from: m.from, to: m.to, jump: m.jump }; }

  return {
    EMPTY: EMPTY, A: A, B: B, SIZES: SIZES, QUIET_LIMIT: QUIET_LIMIT, quietAfter: quietAfter, LEVELS: LEVELS, DIRS: DIRS,
    geometry: geometry, idx: idx, initialBoard: initialBoard, other: other, count: count,
    moves: moves, movesFrom: movesFrom, hasMove: hasMove, moveType: moveType, gain: gain,
    apply: apply, result: result, nextTurn: nextTurn, replay: replay, bestMove: bestMove,
    evaluate: evaluate
  };
});
