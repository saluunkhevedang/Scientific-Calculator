// Run with: npm test   (uses Node's built-in test runner, no dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate, format, CalcError } = require('../js/engine.js');

const calc = (expr, opts) => evaluate(expr, opts);
const close = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);

test('basic arithmetic and precedence', () => {
  assert.equal(calc('2+3*4'), 14);
  assert.equal(calc('(2+3)*4'), 20);
  assert.equal(calc('10−4÷2'), 8);
  assert.equal(calc('7×6'), 42);
  assert.equal(calc('1.5+.5'), 2);
});

test('unary minus and powers', () => {
  assert.equal(calc('-2^2'), -4);
  assert.equal(calc('(-2)^2'), 4);
  assert.equal(calc('2^3^2'), 512); // right-associative
  assert.equal(calc('2^-1'), 0.5);
  assert.equal(calc('4^(−1)'), 0.25);
  assert.equal(calc('--3'), 3);
});

test('implicit multiplication', () => {
  close(calc('2π'), 2 * Math.PI);
  assert.equal(calc('3(4)'), 12);
  assert.equal(calc('(2)(5)'), 10);
  assert.equal(calc('2sin(30)'), 1);
  close(calc('2e'), 2 * Math.E);
});

test('trigonometry in degrees and radians', () => {
  close(calc('sin(30)'), 0.5);
  assert.equal(calc('cos(90)'), 0);
  assert.equal(calc('sin(180)'), 0);
  close(calc('tan(45)'), 1);
  close(calc('asin(1)'), 90);
  close(calc('sin(π/2)', { angle: 'rad' }), 1);
  close(calc('acos(0)', { angle: 'rad' }), Math.PI / 2);
  assert.throws(() => calc('tan(90)'), CalcError);
});

test('logs, roots and other functions', () => {
  assert.equal(calc('log(1000)'), 3);
  close(calc('ln(e)'), 1);
  assert.equal(calc('√(16)'), 4);
  assert.equal(calc('√16'), 4);
  assert.equal(calc('∛(27)'), 3);
  assert.equal(calc('abs(−7)'), 7);
  close(calc('exp(1)'), Math.E);
  close(calc('sinh(0)+cosh(0)'), 1);
});

test('factorial, gamma and percent', () => {
  assert.equal(calc('5!'), 120);
  assert.equal(calc('0!'), 1);
  assert.equal(calc('3!!'), 720);
  close(calc('0.5!'), Math.sqrt(Math.PI) / 2, 1e-7);
  assert.equal(calc('50%'), 0.5);
  assert.equal(calc('200×10%'), 20);
});

test('Ans and auto-closing parentheses', () => {
  assert.equal(calc('Ans+1', { ans: 41 }), 42);
  assert.equal(calc('ans×2', { ans: 5 }), 10);
  assert.equal(calc('(2+3'), 5);
  close(calc('sin(30'), 0.5);
});

test('errors are reported, not thrown as crashes', () => {
  const bad = ['', '1/0', '2+', '(', ')', '2)', '1..2', 'foo(2)', 'ln(0)', 'log(-1)',
    '√(-4)', 'asin(2)', '(-3)!', '171!', '#'];
  for (const expr of bad) {
    assert.throws(() => calc(expr), CalcError, `expected error for "${expr}"`);
  }
});

test('the parser never executes code', () => {
  assert.throws(() => calc('alert(1)'), CalcError);
  assert.throws(() => calc('constructor'), CalcError);
  assert.throws(() => calc('process.exit()'), CalcError);
});

test('format()', () => {
  assert.equal(format(0.1 + 0.2), '0.3');
  assert.equal(format(1 / 3), '0.333333333333');
  assert.equal(format(120), '120');
  assert.equal(format(1e21), '1e+21');
  assert.equal(format(1.5e-12), '1.5e-12');
  assert.equal(format(-0.000001), '-0.000001');
});
