/* Trachtenberg step engine — shared by the game and the verification script.
   Each rule returns, for every position, the value produced BEFORE adding the carry. */
(function (root) {
  const RULES = {
    11: {
      name: 'Multiply by 11',
      rule: 'Add each digit to its neighbor.',
      front: 'Under the 0 in front: 0 + the first digit.',
    },
    12: {
      name: 'Multiply by 12',
      rule: 'Double each digit and add its neighbor.',
      front: 'Under the 0 in front: just the first digit (it is the neighbor).',
    },
    6: {
      name: 'Multiply by 6',
      rule: 'Add half the neighbor to each digit, and add 5 more if the digit is odd.',
      front: 'Under the 0 in front: just half the first digit.',
    },
    7: {
      name: 'Multiply by 7',
      rule: 'Double each digit, add half the neighbor, and add 5 more if the digit is odd.',
      front: 'Under the 0 in front: just half the first digit.',
    },
    5: {
      name: 'Multiply by 5',
      rule: 'Take half the neighbor, and add 5 if the digit is odd. (The digit itself is not used.)',
      front: 'Under the 0 in front: just half the first digit.',
    },
    9: {
      name: 'Multiply by 9',
      rule: 'Last digit: 10 minus the digit. Other digits: 9 minus the digit, plus the neighbor.',
      front: 'Under the 0 in front: the first digit minus 1.',
    },
    8: {
      name: 'Multiply by 8',
      rule: 'Last digit: 10 minus the digit, doubled. Other digits: 9 minus the digit, doubled, plus the neighbor.',
      front: 'Under the 0 in front: the first digit minus 2.',
    },
  };

  const half = (x) => Math.floor(x / 2);

  /* Returns { value, parts:[{text,label}], ... } for the padded position i
     padded = [0, d0, d1, ..., d(n-1)]; positions are processed from i = n down to i = 0. */
  function stepValue(m, padded, i) {
    const n = padded.length - 1;
    const d = padded[i];
    const nb = i < n ? padded[i + 1] : 0; // neighbor = digit to the right; none for last digit
    const last = i === n;
    const front = i === 0;
    const odd = d % 2 === 1;
    const P = [];
    let v;
    switch (m) {
      case 11:
        v = d + nb;
        if (front) P.push({ t: String(nb), l: 'first digit (neighbor of 0)' });
        else if (last) P.push({ t: String(d), l: 'the digit (no neighbor)' });
        else P.push({ t: String(d), l: 'the digit' }, { t: '+', op: 1 }, { t: String(nb), l: 'neighbor' });
        break;
      case 12:
        v = 2 * d + nb;
        if (front) P.push({ t: String(nb), l: 'first digit (neighbor of 0)' });
        else if (last) P.push({ t: String(d), l: 'the digit' }, { t: '×', op: 1 }, { t: '2', l: 'double it' });
        else P.push({ t: String(d), l: 'the digit' }, { t: '×', op: 1 }, { t: '2', l: 'double it' }, { t: '+', op: 1 }, { t: String(nb), l: 'neighbor' });
        break;
      case 6:
        if (front) { v = half(nb); P.push({ t: String(half(nb)), l: 'half of ' + nb }); }
        else {
          v = d + half(nb) + (odd ? 5 : 0);
          P.push({ t: String(d), l: 'the digit' });
          if (!last) P.push({ t: '+', op: 1 }, { t: String(half(nb)), l: 'half of neighbor ' + nb });
          if (odd) P.push({ t: '+', op: 1 }, { t: '5', l: 'digit is odd' });
        }
        break;
      case 7:
        if (front) { v = half(nb); P.push({ t: String(half(nb)), l: 'half of ' + nb }); }
        else {
          v = 2 * d + half(nb) + (odd ? 5 : 0);
          P.push({ t: String(d), l: 'the digit' }, { t: '×', op: 1 }, { t: '2', l: 'double it' });
          if (!last) P.push({ t: '+', op: 1 }, { t: String(half(nb)), l: 'half of neighbor ' + nb });
          if (odd) P.push({ t: '+', op: 1 }, { t: '5', l: 'digit is odd' });
        }
        break;
      case 5:
        if (front) { v = half(nb); P.push({ t: String(half(nb)), l: 'half of ' + nb }); }
        else {
          v = half(nb) + (odd ? 5 : 0);
          if (last) { if (odd) P.push({ t: '5', l: 'digit is odd' }); else P.push({ t: '0', l: 'no neighbor, digit is even' }); }
          else P.push({ t: String(half(nb)), l: 'half of neighbor ' + nb });
          if (odd && !last) P.push({ t: '+', op: 1 }, { t: '5', l: 'digit is odd' });
        }
        break;
      case 9:
      case 8: {
        const k = m === 9 ? 1 : 2;
        if (front) { v = nb - k; P.push({ t: String(nb), l: 'first digit' }, { t: '−', op: 1 }, { t: String(k) }); }
        else if (last) {
          v = k * (10 - d);
          if (k === 2) P.push({ t: '(', op: 1 });
          P.push({ t: '10', l: 'start from 10' }, { t: '−', op: 1 }, { t: String(d), l: 'last digit' });
          if (k === 2) P.push({ t: ')', op: 1 }, { t: '×', op: 1 }, { t: '2', l: 'double it' });
        } else {
          v = k * (9 - d) + nb;
          if (k === 2) P.push({ t: '(', op: 1 });
          P.push({ t: '9', l: 'start from 9' }, { t: '−', op: 1 }, { t: String(d), l: 'the digit' });
          if (k === 2) P.push({ t: ')', op: 1 }, { t: '×', op: 1 }, { t: '2', l: 'double it' });
          P.push({ t: '+', op: 1 }, { t: String(nb), l: 'neighbor' });
        }
        break;
      }
      default:
        throw new Error('no rule for ' + m);
    }
    return { value: v, parts: P, digit: d, neighbor: nb, last, front };
  }

  /* Full worked solution. steps are in working order: right to left. */
  function solve(number, m) {
    const digits = String(number).split('').map(Number);
    const padded = [0].concat(digits);
    const n = digits.length;
    const steps = [];
    let carry = 0;
    const out = []; // digits written, left to right as we unshift
    for (let i = n; i >= 0; i--) {
      const s = stepValue(m, padded, i);
      const carryIn = carry;
      const total = s.value + carryIn;
      let written, carryOut;
      if (i === 0) {
        written = String(Math.max(total, 0));
        carryOut = 0;
        // leading zeros of the final answer are not written
        if (total === 0) written = '';
      } else {
        written = String(total % 10);
        carryOut = Math.floor(total / 10);
      }
      steps.push({
        index: i, digit: s.digit, neighbor: s.neighbor, last: s.last, front: s.front,
        value: s.value, parts: s.parts, carryIn, total, written, carryOut,
      });
      if (written !== '') out.unshift(written);
      carry = carryOut;
    }
    return { number: String(number), multiplier: m, padded, steps, answer: out.join('') || '0' };
  }

  const api = { RULES, solve, stepValue, half };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Trachtenberg = api;
})(typeof window !== 'undefined' ? window : globalThis);
