(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  if (root) root.ChessEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FILES = 'abcdefgh';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const DIRECTIONS = {
    n: [-33, -31, -18, -14, 14, 18, 31, 33],
    b: [-17, -15, 15, 17],
    r: [-16, -1, 1, 16],
    k: [-17, -16, -15, -1, 1, 15, 16, 17]
  };
  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const onBoard = i => Number.isInteger(i) && i >= 0 && i < 128 && (i & 0x88) === 0;
  const colorOf = p => !p || p === '.' ? 0 : p === p.toUpperCase() ? 1 : -1;
  const squareName = i => FILES[i & 7] + String(8 - (i >> 4));
  const squareIndex = name => {
    if (!/^[a-h][1-8]$/.test(String(name))) return -1;
    return (8 - Number(name[1])) * 16 + FILES.indexOf(name[0]);
  };
  const clone = s => ({ b: s.b.slice(), t: s.t, c: s.c, ep: s.ep, half: s.half, full: s.full });

  function parseFen(fen = START_FEN) {
    const fields = String(fen).trim().split(/\s+/);
    if (fields.length < 4) throw new Error('Некорректная шахматная позиция (FEN).');
    const rows = fields[0].split('/');
    if (rows.length !== 8 || !/^[wb]$/.test(fields[1]) || !/^(?:-|K?Q?k?q?)$/.test(fields[2]) || !/^(?:-|[a-h][36])$/.test(fields[3])) throw new Error('Некорректная шахматная позиция (FEN).');
    const b = Array(128).fill('.');
    rows.forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (/^[1-8]$/.test(ch)) file += Number(ch);
        else {
          if (!/^[prnbqkPRNBQK]$/.test(ch) || file >= 8) throw new Error('Некорректная строка FEN.');
          b[r * 16 + file++] = ch;
        }
      }
      if (file !== 8) throw new Error('Некорректная строка FEN.');
    });
    if (b.filter(p => p === 'K').length !== 1 || b.filter(p => p === 'k').length !== 1) throw new Error('В позиции должны быть ровно два короля.');
    const castling = fields[2];
    const c = (castling.includes('K') ? 1 : 0) | (castling.includes('Q') ? 2 : 0) | (castling.includes('k') ? 4 : 0) | (castling.includes('q') ? 8 : 0);
    const state = { b, t: fields[1] === 'w' ? 1 : -1, c, ep: fields[3] === '-' ? -1 : squareIndex(fields[3]), half: Math.max(0, Number(fields[4]) || 0), full: Math.max(1, Number(fields[5]) || 1) };
    if (state.ep >= 0 && !onBoard(state.ep)) throw new Error('Некорректное поле en passant.');
    return state;
  }

  function toFen(s) {
    const ranks = [];
    for (let r = 0; r < 8; r++) {
      let row = '', empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = s.b[r * 16 + f];
        if (p === '.') empty++;
        else { if (empty) row += empty; empty = 0; row += p; }
      }
      if (empty) row += empty;
      ranks.push(row);
    }
    const castle = (s.c & 1 ? 'K' : '') + (s.c & 2 ? 'Q' : '') + (s.c & 4 ? 'k' : '') + (s.c & 8 ? 'q' : '') || '-';
    return `${ranks.join('/')} ${s.t === 1 ? 'w' : 'b'} ${castle} ${s.ep < 0 ? '-' : squareName(s.ep)} ${s.half} ${s.full}`;
  }

  function isAttacked(s, target, byColor) {
    for (let from = 0; from < 128; from++) {
      if (!onBoard(from) || colorOf(s.b[from]) !== byColor) continue;
      const p = s.b[from].toLowerCase();
      if (p === 'p') {
        if (target === from - 16 * byColor - 1 || target === from - 16 * byColor + 1) return true;
        continue;
      }
      for (const d of (DIRECTIONS[p] || DIRECTIONS.k)) {
        for (let to = from + d; onBoard(to); to += d) {
          if (to === target) return true;
          if (s.b[to] !== '.' || p === 'n' || p === 'k') break;
        }
      }
    }
    return false;
  }

  function isInCheck(s, color = s.t) {
    const king = s.b.indexOf(color === 1 ? 'K' : 'k');
    return king < 0 || isAttacked(s, king, -color);
  }

  function applyMove(s, move) {
    const { from, to, promotion = '', flag = '' } = move;
    const b = s.b.slice(), piece = b[from], captured = b[to];
    let c = s.c;
    b[from] = '.';
    b[to] = promotion ? (s.t === 1 ? promotion.toUpperCase() : promotion) : piece;
    if (flag === 'ep') b[to + 16 * s.t] = '.';
    if (flag === 'castle') {
      const rookFrom = to > from ? from + 3 : from - 4;
      const rookTo = to > from ? from + 1 : from - 1;
      b[rookTo] = b[rookFrom]; b[rookFrom] = '.';
    }
    if (piece === 'K') c &= ~3;
    if (piece === 'k') c &= ~12;
    const rookBits = { 112: 2, 119: 1, 0: 8, 7: 4 };
    if (piece.toLowerCase() === 'r') c &= ~(rookBits[from] || 0);
    if (captured.toLowerCase() === 'r') c &= ~(rookBits[to] || 0);
    const pawnMove = piece.toLowerCase() === 'p';
    return {
      b, t: -s.t, c,
      ep: pawnMove && Math.abs(to - from) === 32 ? (to + from) / 2 : -1,
      half: pawnMove || captured !== '.' || flag === 'ep' ? 0 : s.half + 1,
      full: s.full + (s.t === -1 ? 1 : 0)
    };
  }

  function pseudoMoves(s) {
    const moves = [];
    const add = (from, to, flag = '') => {
      if (colorOf(s.b[to]) === -s.t && s.b[to].toLowerCase() === 'k') return;
      const p = s.b[from].toLowerCase();
      if (p === 'p' && ((to >> 4) === 0 || (to >> 4) === 7)) {
        for (const promotion of ['q', 'r', 'b', 'n']) moves.push({ from, to, promotion, flag });
      } else moves.push({ from, to, promotion: '', flag });
    };
    for (let from = 0; from < 128; from++) {
      if (!onBoard(from) || colorOf(s.b[from]) !== s.t) continue;
      const p = s.b[from].toLowerCase();
      if (p === 'p') {
        const to = from - 16 * s.t;
        if (onBoard(to) && s.b[to] === '.') {
          add(from, to);
          const two = to - 16 * s.t;
          if ((from >> 4) === (s.t === 1 ? 6 : 1) && s.b[two] === '.') add(from, two);
        }
        for (const d of [-1, 1]) {
          const target = to + d;
          if (!onBoard(target)) continue;
          if (colorOf(s.b[target]) === -s.t) add(from, target);
          else if (target === s.ep && s.b[target] === '.' && s.b[target + 16 * s.t] === (s.t === 1 ? 'p' : 'P')) add(from, target, 'ep');
        }
      } else {
        for (const d of (DIRECTIONS[p] || DIRECTIONS.k)) {
          for (let to = from + d; onBoard(to); to += d) {
            if (colorOf(s.b[to]) === s.t) break;
            add(from, to);
            if (s.b[to] !== '.' || p === 'n' || p === 'k') break;
          }
        }
        const home = s.t === 1 ? 116 : 4;
        const rook = s.t === 1 ? 'R' : 'r';
        const kingSide = s.t === 1 ? 1 : 4, queenSide = s.t === 1 ? 2 : 8;
        if (p === 'k' && from === home && !isInCheck(s)) {
          if ((s.c & kingSide) && s.b[from + 3] === rook && s.b[from + 1] === '.' && s.b[from + 2] === '.' && !isAttacked(s, from + 1, -s.t) && !isAttacked(s, from + 2, -s.t)) add(from, from + 2, 'castle');
          if ((s.c & queenSide) && s.b[from - 4] === rook && s.b[from - 1] === '.' && s.b[from - 2] === '.' && s.b[from - 3] === '.' && !isAttacked(s, from - 1, -s.t) && !isAttacked(s, from - 2, -s.t)) add(from, from - 2, 'castle');
        }
      }
    }
    return moves;
  }

  function legalMoves(s) { return pseudoMoves(s).filter(m => !isInCheck(applyMove(s, m), s.t)); }
  const moveToUci = m => squareName(m.from) + squareName(m.to) + (m.promotion || '');
  function parseUci(uci) {
    const value = String(uci || '').toLowerCase();
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(value)) return null;
    return { from: squareIndex(value.slice(0, 2)), to: squareIndex(value.slice(2, 4)), promotion: value[4] || '' };
  }
  function playUci(s, uci) {
    const wanted = parseUci(uci);
    if (!wanted) return null;
    const found = legalMoves(s).find(m => m.from === wanted.from && m.to === wanted.to && (m.promotion || '') === wanted.promotion);
    return found ? applyMove(s, found) : null;
  }
  function positionKey(s) {
    const epCanBeTaken = s.ep >= 0 && legalMoves(s).some(m => m.flag === 'ep');
    return s.b.join('') + ':' + s.t + ':' + s.c + ':' + (epCanBeTaken ? s.ep : -1);
  }
  function insufficientMaterial(s) {
    const pieces = [];
    for (let i = 0; i < 128; i++) if (onBoard(i) && s.b[i] !== '.' && !['k', 'K'].includes(s.b[i])) pieces.push({ type: s.b[i].toLowerCase(), squareColor: ((i >> 4) + (i & 7)) % 2 });
    if (!pieces.length) return true;
    if (pieces.length === 1 && ['b', 'n'].includes(pieces[0].type)) return true;
    return pieces.every(p => p.type === 'b') && new Set(pieces.map(p => p.squareColor)).size === 1;
  }
  function gameStatus(s, historyKeys = []) {
    const moves = legalMoves(s), check = isInCheck(s), repetitions = historyKeys.filter(k => k === positionKey(s)).length;
    if (!moves.length) return check ? { done: true, status: 'won', winnerColor: -s.t, check: true, text: `Мат — победили ${s.t === 1 ? 'чёрные' : 'белые'}.`, legalMoves: [] } : { done: true, status: 'draw', winnerColor: 0, check: false, text: 'Пат — ничья.', legalMoves: [] };
    if (insufficientMaterial(s)) return { done: true, status: 'draw', winnerColor: 0, check, text: 'Ничья: недостаточно материала.', legalMoves: moves.map(moveToUci) };
    if (s.half >= 100) return { done: true, status: 'draw', winnerColor: 0, check, text: 'Ничья по правилу 50 ходов.', legalMoves: moves.map(moveToUci) };
    if (repetitions >= 3) return { done: true, status: 'draw', winnerColor: 0, check, text: 'Ничья: троекратное повторение позиции.', legalMoves: moves.map(moveToUci) };
    return { done: false, status: 'active', winnerColor: 0, check, text: `${s.t === 1 ? 'Ход белых' : 'Ход чёрных'}${check ? ' · Шах' : ''}`, legalMoves: moves.map(moveToUci) };
  }
  function evaluate(s) {
    let score = 0;
    for (let i = 0; i < 128; i++) {
      if (!onBoard(i)) continue;
      const p = s.b[i]; if (p === '.') continue;
      const sign = colorOf(p), type = p.toLowerCase(), file = i & 7, rank = 7 - (i >> 4);
      const center = 3.5 - (Math.abs(3.5 - file) + Math.abs(3.5 - rank)) / 2;
      const pawnAdvance = sign === 1 ? rank : 7 - rank;
      score += sign * (PIECE_VALUES[type] + (type === 'p' ? pawnAdvance * 7 : type === 'n' || type === 'b' ? center * 7 : type === 'q' ? center * 2 : 0));
    }
    return score * s.t;
  }
  function chooseBotMove(s, depth = 2) {
    const moves = legalMoves(s);
    if (!moves.length) return null;
    function search(pos, remaining, alpha, beta, ply) {
      const opts = legalMoves(pos);
      if (!opts.length) return isInCheck(pos) ? -100000 + ply : 0;
      if (insufficientMaterial(pos) || pos.half >= 100) return 0;
      if (remaining <= 0) return evaluate(pos);
      let best = -Infinity;
      for (const move of opts) {
        const score = -search(applyMove(pos, move), remaining - 1, -beta, -alpha, ply + 1);
        if (score > best) best = score;
        if (score > alpha) alpha = score;
        if (alpha >= beta) break;
      }
      return best;
    }
    let bestScore = -Infinity, best = [];
    for (const move of moves) {
      const score = -search(applyMove(s, move), Math.max(0, depth - 1), -Infinity, Infinity, 1);
      if (score > bestScore) { bestScore = score; best = [move]; }
      else if (score === bestScore) best.push(move);
    }
    return best[Math.floor(Math.random() * best.length)] || moves[0];
  }
  return { START_FEN, parseFen, toFen, legalMoves, applyMove, moveToUci, parseUci, playUci, positionKey, gameStatus, isInCheck, chooseBotMove, squareName, squareIndex, colorOf };
});
