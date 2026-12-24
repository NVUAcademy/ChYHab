'use strict';

// The browser in Single and the room server in 1v1 use the same clock and grid.
const FlipRules = (() => {
  const rounds = [
    // columns, rows, starting seconds, preview seconds, bonus seconds
    [3, 2,  30, 3, 2],
    [4, 2,  40, 3, 2],
    [4, 3,  60, 4, 2.5],
    [4, 4,  85, 5, 2.5],
    [5, 4, 105, 6, 3],
    [6, 4, 130, 7, 3],
    [6, 5, 165, 8, 3],
    [6, 5, 150, 7, 3],
    [6, 5, 140, 6, 3]
  ];

  function level(round, available = Infinity) {
    if (!Number.isSafeInteger(round) || round < 1) throw RangeError('Invalid round');
    const [cols, rows, seconds, preview, bonus] = rounds[Math.min(round, 9) - 1];
    const target = cols * rows / 2;
    const pairs = Math.min(target, available);
    const columns = Math.min(cols, pairs === 1 ? 2 : pairs === 2 ? 2 : Math.ceil(pairs * 2 / rows));
    return {round, target, pairs, columns, rows:Math.ceil(2 * pairs / columns),
      seconds, preview, bonus, max:seconds + pairs * bonus};
  }

  function create(ids, round, now, delay = 0) {
    const unique = [...new Set(ids)];
    if (!unique.length) throw Error('No shared words');
    const spec = level(round, unique.length);
    // Even card = English, odd card = Vietnamese. Pair index is shared.
    const deck = Array.from({length:spec.pairs * 2}, (_, i) => i);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return {spec, ids:unique.slice(0, spec.pairs), deck, peek:now + delay,
      start:now + delay + spec.preview * 1000};
  }

  function player(board) {
    return {matched:[], end:board.start + board.spec.seconds * 1000, ready:false};
  }
  function complete(board, p) {
    return p.matched.length === board.spec.pairs * 2;
  }
  function phase(board, p, now) {
    if (complete(board, p)) return 'complete';
    if (now < board.peek) return 'ready';
    if (now < board.start) return 'preview';
    return now < p.end ? 'play' : 'timeout';
  }
  function match(board, p, a, b, now) {
    if (phase(board, p, now) !== 'play' || a === b ||
        ![a, b].every(i => Number.isInteger(i) && i >= 0 && i < board.deck.length && !p.matched.includes(i)) ||
        Math.floor(board.deck[a] / 2) !== Math.floor(board.deck[b] / 2)) return false;
    p.matched.push(a, b);
    p.end = Math.min(board.start + board.spec.max * 1000, p.end + board.spec.bonus * 1000);
    return true;
  }
  return {level, create, player, phase, match, complete};
})();
if (typeof module !== 'undefined') module.exports = FlipRules;
