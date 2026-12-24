'use strict';

// Guest previews and the server use the same schedule. Only the server posts transactions.
const GameRewards = (() => {
  const rounds = [5, 6, 8, 10, 12, 14, 16, 18, 20];

  function wordFlip(round) {
    if (!Number.isSafeInteger(round) || round < 1) throw RangeError('Invalid round');
    const values = rounds.slice(0, round);
    const repeat = Math.max(0, round - rounds.length);
    const bonus = values.at(-1);
    const win = values.reduce((n, v) => n + v, 20 * repeat);
    // The table rounds the half-coin for round one up before accumulating.
    const loss = -values.reduce((n, v) => n + Math.ceil(v / 2), 10 * repeat);
    return {bonus, win, loss, kept:win - bonus};
  }

  function meteor(duel, result) {
    if (result === 'draw') return 0;
    if (result === 'win') return duel ? 20 : 10;
    if (result === 'loss') return duel ? -10 : -5;
    throw Error('Invalid result');
  }

  function signed(value) {
    return value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '0';
  }
  return {wordFlip, meteor, signed};
})();
if (typeof module !== 'undefined') module.exports = GameRewards;
