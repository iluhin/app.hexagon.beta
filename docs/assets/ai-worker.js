/* Гексагон — ИИ в отдельном потоке, чтобы интерфейс не замирал. */
importScripts('engine.js');
self.onmessage = function (e) {
  var d = e.data;
  var move = HexEngine.bestMove(d.size, d.board, d.color, d.level, { time: d.time });
  self.postMessage({ id: d.id, move: move });
};
