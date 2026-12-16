/**
 * Calculator engine
 * -----------------
 * A small, dependency-free recursive-descent parser and evaluator for
 * mathematical expressions. It never uses eval() or new Function(), so any
 * text typed by the user is treated strictly as math.
 *
 * Grammar (lowest to highest precedence):
 *   expression := term (('+' | '-') term)*
 *   term       := unary (('*' | '/') unary | <implicit ×> power)*
 *   unary      := ('-' | '+') unary | power
 *   power      := postfix ('^' unary)?          (right-associative)
 *   postfix    := primary ('!' | '%')*
 *   primary    := number | constant | function arg | '(' expression ')'
 *
 * Works in the browser (window.CalcEngine) and in Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CalcEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class CalcError extends Error {
    constructor(message) {
      super(message);
      this.name = 'CalcError';
    }
  }

  // ---------------------------------------------------------------------------
  // Math helpers
  // ---------------------------------------------------------------------------
  const toRad = (x, mode) => (mode === 'deg' ? (x * Math.PI) / 180 : x);
  const fromRad = (x, mode) => (mode === 'deg' ? (x * 180) / Math.PI : x);
  // Snap floating-point noise like sin(180°) = 1.22e-16 to a clean 0.
  const clean = (v) => (Math.abs(v) < 1e-15 ? 0 : v);

  const LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];

  /** Gamma function (Lanczos approximation), used for non-integer factorials. */
  function gamma(z) {
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    z -= 1;
    let x = LANCZOS[0];
    for (let i = 1; i < LANCZOS.length; i++) x += LANCZOS[i] / (z + i);
    const t = z + 7.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function factorial(n) {
    if (Number.isInteger(n)) {
      if (n < 0) throw new CalcError('Factorial of a negative integer is undefined');
      if (n > 170) throw new CalcError('Result is too large');
      let r = 1;
      for (let i = 2; i <= n; i++) r *= i;
      return r;
    }
    return gamma(n + 1);
  }

  function domain(name) {
    return new CalcError(`${name}: input out of domain`);
  }

  const FUNCTIONS = {
    sin: (x, m) => clean(Math.sin(toRad(x, m))),
    cos: (x, m) => clean(Math.cos(toRad(x, m))),
    tan: (x, m) => {
      if (m === 'deg' && Math.abs((((x % 180) + 180) % 180) - 90) < 1e-12) {
        throw new CalcError(`tan(${x}°) is undefined`);
      }
      return clean(Math.tan(toRad(x, m)));
    },
    asin: (x, m) => {
      if (x < -1 || x > 1) throw domain('asin');
      return fromRad(Math.asin(x), m);
    },
    acos: (x, m) => {
      if (x < -1 || x > 1) throw domain('acos');
      return fromRad(Math.acos(x), m);
    },
    atan: (x, m) => fromRad(Math.atan(x), m),
    sinh: (x) => Math.sinh(x),
    cosh: (x) => Math.cosh(x),
    tanh: (x) => Math.tanh(x),
    ln: (x) => {
      if (x <= 0) throw domain('ln');
      return Math.log(x);
    },
    log: (x) => {
      if (x <= 0) throw domain('log');
      return Math.log10(x);
    },
    sqrt: (x) => {
      if (x < 0) throw domain('√');
      return Math.sqrt(x);
    },
    cbrt: (x) => Math.cbrt(x),
    abs: (x) => Math.abs(x),
    exp: (x) => Math.exp(x),
  };

  const CONSTANTS = { pi: Math.PI, e: Math.E };

  // Longest names first so "sinh" wins over "sin", "exp" over "e", etc.
  const NAMES = [...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS), 'ans'].sort(
    (a, b) => b.length - a.length
  );

  const SYMBOLS = {
    '+': { type: 'op', value: '+' },
    '-': { type: 'op', value: '-' },
    '−': { type: 'op', value: '-' },
    '*': { type: 'op', value: '*' },
    '×': { type: 'op', value: '*' },
    '·': { type: 'op', value: '*' },
    '/': { type: 'op', value: '/' },
    '÷': { type: 'op', value: '/' },
    '^': { type: 'op', value: '^' },
    '!': { type: 'op', value: '!' },
    '%': { type: 'op', value: '%' },
    '(': { type: 'lparen', value: '(' },
    ')': { type: 'rparen', value: ')' },
    'π': { type: 'ident', value: 'pi' },
    '√': { type: 'ident', value: 'sqrt' },
    '∛': { type: 'ident', value: 'cbrt' },
  };

  // ---------------------------------------------------------------------------
  // Tokenizer
  // ---------------------------------------------------------------------------
  function tokenize(src) {
    const tokens = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (/[0-9.]/.test(ch)) {
        let j = i;
        while (j < src.length && /[0-9.]/.test(src[j])) j++;
        const text = src.slice(i, j);
        if (text === '.' || (text.match(/\./g) || []).length > 1) {
          throw new CalcError(`Invalid number "${text}"`);
        }
        tokens.push({ type: 'num', value: parseFloat(text) });
        i = j;
        continue;
      }

      if (/[a-zA-Z]/.test(ch)) {
        const rest = src.slice(i).toLowerCase();
        const name = NAMES.find((n) => rest.startsWith(n));
        if (!name) {
          const word = src.slice(i).match(/^[a-zA-Z]+/)[0];
          throw new CalcError(`Unknown name "${word}"`);
        }
        tokens.push({ type: 'ident', value: name });
        i += name.length;
        continue;
      }

      if (SYMBOLS[ch]) {
        tokens.push({ ...SYMBOLS[ch] });
        i++;
        continue;
      }

      throw new CalcError(`Unexpected character "${ch}"`);
    }
    return tokens;
  }

  // ---------------------------------------------------------------------------
  // Parser / evaluator
  // ---------------------------------------------------------------------------
  class Parser {
    constructor(tokens, ctx) {
      this.tokens = tokens;
      this.pos = 0;
      this.ctx = ctx;
    }

    peek() {
      return this.tokens[this.pos];
    }

    next() {
      return this.tokens[this.pos++];
    }

    isOp(value) {
      const t = this.peek();
      return !!t && t.type === 'op' && t.value === value;
    }

    /** Can the next token start a value? Used for implicit multiplication: 2π, 3(4), 2sin(30). */
    startsValue() {
      const t = this.peek();
      return !!t && (t.type === 'num' || t.type === 'ident' || t.type === 'lparen');
    }

    /** Closing parentheses are optional at the very end: "sin(30" works. */
    closeParen() {
      const t = this.peek();
      if (!t) return;
      if (t.type !== 'rparen') throw new CalcError('Expected ")"');
      this.pos++;
    }

    parseExpression() {
      let v = this.parseTerm();
      while (this.isOp('+') || this.isOp('-')) {
        const op = this.next().value;
        const r = this.parseTerm();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }

    parseTerm() {
      let v = this.parseUnary();
      for (;;) {
        if (this.isOp('*') || this.isOp('/')) {
          const op = this.next().value;
          const r = this.parseUnary();
          if (op === '/' && r === 0) throw new CalcError('Division by zero');
          v = op === '*' ? v * r : v / r;
        } else if (this.startsValue()) {
          v *= this.parsePower();
        } else {
          return v;
        }
      }
    }

    parseUnary() {
      if (this.isOp('-')) {
        this.next();
        return -this.parseUnary();
      }
      if (this.isOp('+')) {
        this.next();
        return this.parseUnary();
      }
      return this.parsePower();
    }

    parsePower() {
      const base = this.parsePostfix();
      if (this.isOp('^')) {
        this.next();
        const exponent = this.parseUnary();
        const r = Math.pow(base, exponent);
        if (Number.isNaN(r)) throw new CalcError('Invalid power');
        return r;
      }
      return base;
    }

    parsePostfix() {
      let v = this.parsePrimary();
      while (this.isOp('!') || this.isOp('%')) {
        v = this.next().value === '!' ? factorial(v) : v / 100;
      }
      return v;
    }

    parsePrimary() {
      const t = this.next();
      if (!t) throw new CalcError('Incomplete expression');

      if (t.type === 'num') return t.value;

      if (t.type === 'lparen') {
        const v = this.parseExpression();
        this.closeParen();
        return v;
      }

      if (t.type === 'ident') {
        if (t.value === 'ans') return this.ctx.ans;
        if (t.value in CONSTANTS) return CONSTANTS[t.value];

        const fn = FUNCTIONS[t.value];
        let arg;
        if (this.peek() && this.peek().type === 'lparen') {
          this.next();
          arg = this.parseExpression();
          this.closeParen();
        } else if (this.isOp('-')) {
          this.next();
          arg = -this.parsePostfix();
        } else {
          arg = this.parsePostfix(); // allows √2 or sin30
        }
        return fn(arg, this.ctx.angle);
      }

      throw new CalcError(`Unexpected "${t.value}"`);
    }
  }

  /**
   * Evaluate an expression string.
   * @param {string} expression  e.g. "2sin(30)+√16"
   * @param {{angle?: 'deg'|'rad', ans?: number}} [options]
   * @returns {number}
   * @throws {CalcError}
   */
  function evaluate(expression, options = {}) {
    const ctx = { angle: options.angle === 'rad' ? 'rad' : 'deg', ans: options.ans || 0 };
    const tokens = tokenize(String(expression));
    if (tokens.length === 0) throw new CalcError('Empty expression');

    const parser = new Parser(tokens, ctx);
    const value = parser.parseExpression();
    if (parser.pos < tokens.length) {
      throw new CalcError(`Unexpected "${parser.peek().value}"`);
    }
    if (Number.isNaN(value)) throw new CalcError('Math error');
    if (!Number.isFinite(value)) throw new CalcError('Result is too large');
    return Object.is(value, -0) ? 0 : value;
  }

  /** Format a number for display: trims float noise, switches to e-notation for extremes. */
  function format(value) {
    if (!Number.isFinite(value)) return 'Error';
    const a = Math.abs(value);
    if (a !== 0 && (a >= 1e15 || a < 1e-9)) {
      return value.toExponential(9).replace(/\.?0+e/, 'e');
    }
    return String(parseFloat(value.toPrecision(12)));
  }

  return { evaluate, format, tokenize, factorial, gamma, CalcError };
});
