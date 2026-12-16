/**
 * UI controller: wires the buttons, keyboard, memory, history and theme
 * to the CalcEngine (js/engine.js).
 */
(function () {
  'use strict';

  const { evaluate, format } = window.CalcEngine;

  const STORAGE = {
    history: 'calc-history',
    angle: 'calc-angle',
    theme: 'calc-theme',
    memory: 'calc-memory',
  };
  const MAX_HISTORY = 50;

  // ---------------------------------------------------------------------------
  // Safe localStorage helpers (private mode / blocked storage must not break the app)
  // ---------------------------------------------------------------------------
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        /* ignore */
      }
    },
  };

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const state = {
    expr: '',
    ans: 0,
    memory: Number(store.get(STORAGE.memory, 0)) || 0,
    angle: store.get(STORAGE.angle, 'deg') === 'rad' ? 'rad' : 'deg',
    justEvaluated: false,
    history: Array.isArray(store.get(STORAGE.history, [])) ? store.get(STORAGE.history, []) : [],
  };

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const el = {
    keys: $('keys'),
    expression: $('expression'),
    result: $('result'),
    angleBadge: $('angleBadge'),
    angleKey: $('angleKey'),
    memBadge: $('memBadge'),
    copyBtn: $('copyBtn'),
    history: $('history'),
    historyList: $('historyList'),
    historyEmpty: $('historyEmpty'),
    historyToggle: $('historyToggle'),
    clearHistory: $('clearHistory'),
    themeToggle: $('themeToggle'),
  };

  // Tokens removed as a whole by Backspace.
  const BACKSPACE_RE = /(asin\(|acos\(|atan\(|sinh\(|cosh\(|tanh\(|sin\(|cos\(|tan\(|log\(|ln\(|abs\(|exp\(|√\(|∛\(|\^\(−1\)|Ans)$/;

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function render(resultText, mode) {
    el.expression.textContent = state.expr;
    el.expression.classList.toggle('is-empty', state.expr === '');

    el.result.classList.remove('is-preview', 'is-error');
    if (mode === 'error') {
      el.result.textContent = resultText;
      el.result.classList.add('is-error');
    } else if (mode === 'final') {
      el.result.textContent = resultText;
    } else {
      // Live preview while typing.
      const preview = livePreview();
      el.result.textContent = preview;
      el.result.classList.add('is-preview');
    }

    const label = state.angle.toUpperCase();
    el.angleBadge.textContent = label;
    el.angleKey.textContent = label;
    el.memBadge.hidden = state.memory === 0;
  }

  function livePreview() {
    if (!state.expr) return '0';
    try {
      return format(evaluate(state.expr, { angle: state.angle, ans: state.ans }));
    } catch (e) {
      return '';
    }
  }

  function renderHistory() {
    el.historyList.innerHTML = '';
    state.history.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      btn.title = 'Reuse this expression';

      const expr = document.createElement('span');
      expr.className = 'history-expr';
      expr.textContent = `${item.expr} =`;

      const value = document.createElement('span');
      value.className = 'history-value';
      value.textContent = item.result;

      btn.append(expr, value);
      btn.addEventListener('click', () => {
        state.expr = item.expr;
        state.justEvaluated = false;
        render();
      });
      li.appendChild(btn);
      el.historyList.appendChild(li);
    });
    el.historyEmpty.hidden = state.history.length > 0;
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------
  /**
   * Append text to the expression.
   * After "=", an operator continues from the previous answer (Ans ×…),
   * while a number or function starts a fresh expression.
   */
  function insert(text, kind) {
    if (state.justEvaluated) {
      state.expr = kind === 'op' ? 'Ans' + text : text;
      state.justEvaluated = false;
    } else {
      state.expr += text;
    }
    render();
  }

  function clearAll() {
    state.expr = '';
    state.justEvaluated = false;
    render();
  }

  function backspace() {
    if (state.justEvaluated) {
      state.justEvaluated = false;
    }
    const match = state.expr.match(BACKSPACE_RE);
    state.expr = match
      ? state.expr.slice(0, -match[0].length)
      : state.expr.slice(0, -1);
    render();
  }

  function equals() {
    if (!state.expr) return;
    try {
      const value = evaluate(state.expr, { angle: state.angle, ans: state.ans });
      const text = format(value);
      state.history.unshift({ expr: state.expr, result: text });
      state.history = state.history.slice(0, MAX_HISTORY);
      store.set(STORAGE.history, state.history);
      state.ans = value;
      state.justEvaluated = true;
      renderHistory();
      render(text, 'final');
    } catch (e) {
      render(e.message || 'Error', 'error');
    }
  }

  /** Current value for memory operations: the last answer if just evaluated, else the live expression. */
  function currentValue() {
    if (state.justEvaluated || !state.expr) return state.ans;
    return evaluate(state.expr, { angle: state.angle, ans: state.ans });
  }

  /** Turn a number into text the parser accepts, e.g. 1.2e+21 -> 1.2×10^(21), -5 -> (−5). */
  function toLiteral(value) {
    let s = format(value).replace(/e\+?(-?\d+)/, '×10^($1)').replace(/-/g, '−');
    if (value < 0 || s.includes('×')) s = `(${s})`;
    return s;
  }

  function memory(action) {
    try {
      if (action === 'mc') state.memory = 0;
      if (action === 'mplus') state.memory += currentValue();
      if (action === 'mminus') state.memory -= currentValue();
      if (action === 'mr') {
        insert(toLiteral(state.memory), 'value');
        return;
      }
      store.set(STORAGE.memory, state.memory);
      render(state.justEvaluated ? format(state.ans) : undefined, state.justEvaluated ? 'final' : undefined);
    } catch (e) {
      render(e.message, 'error');
    }
  }

  function toggleAngle() {
    state.angle = state.angle === 'deg' ? 'rad' : 'deg';
    store.set(STORAGE.angle, state.angle);
    render(state.justEvaluated ? format(state.ans) : undefined, state.justEvaluated ? 'final' : undefined);
  }

  function toggleTheme() {
    const root = document.documentElement;
    const current =
      root.dataset.theme ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE.theme, next);
    } catch (e) {
      /* ignore */
    }
  }

  async function copyResult() {
    const text = el.result.textContent;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      flashCopy('Copied!');
    } catch (e) {
      flashCopy('Copy failed');
    }
  }

  function flashCopy(label) {
    el.copyBtn.textContent = label;
    setTimeout(() => (el.copyBtn.textContent = 'Copy'), 1200);
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------
  const ACTIONS = {
    clear: clearAll,
    backspace,
    equals,
    angle: toggleAngle,
    mc: () => memory('mc'),
    mr: () => memory('mr'),
    mplus: () => memory('mplus'),
    mminus: () => memory('mminus'),
  };

  el.keys.addEventListener('click', (event) => {
    const key = event.target.closest('.key');
    if (!key) return;
    if (key.dataset.action) ACTIONS[key.dataset.action]();
    else if (key.dataset.insert) insert(key.dataset.insert, key.dataset.kind || 'value');
  });

  // Keyboard support
  const KEYMAP = {
    '+': ['+', 'op'],
    '-': ['−', 'op'],
    '*': ['×', 'op'],
    'x': ['×', 'op'],
    '/': ['÷', 'op'],
    '^': ['^', 'op'],
    '!': ['!', 'op'],
    '%': ['%', 'op'],
    ')': [')', 'op'],
    '(': ['(', 'value'],
    '.': ['.', 'value'],
    ',': ['.', 'value'],
    'p': ['π', 'value'],
    'e': ['e', 'value'],
    's': ['sin(', 'value'],
    'c': ['cos(', 'value'],
    't': ['tan(', 'value'],
    'l': ['ln(', 'value'],
    'g': ['log(', 'value'],
    'r': ['√(', 'value'],
    'a': ['Ans', 'value'],
  };

  function pressVisual(selector) {
    const btn = el.keys.querySelector(selector);
    if (!btn) return;
    btn.classList.add('is-pressed');
    setTimeout(() => btn.classList.remove('is-pressed'), 100);
  }

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const k = event.key;

    if (/^[0-9]$/.test(k)) {
      insert(k, 'value');
      pressVisual(`[data-insert="${k}"]`);
    } else if (k === 'Enter' || k === '=') {
      event.preventDefault();
      equals();
      pressVisual('[data-action="equals"]');
    } else if (k === 'Backspace') {
      backspace();
      pressVisual('[data-action="backspace"]');
    } else if (k === 'Escape' || k === 'Delete') {
      clearAll();
      pressVisual('[data-action="clear"]');
    } else if (k === 'd') {
      toggleAngle();
    } else if (k === 'h') {
      toggleHistory();
    } else if (KEYMAP[k]) {
      const [text, kind] = KEYMAP[k];
      insert(text, kind);
      pressVisual(`[data-insert="${CSS.escape(text)}"]`);
    } else {
      return;
    }
    event.preventDefault();
  });

  function toggleHistory() {
    const open = el.history.classList.toggle('is-open');
    el.historyToggle.setAttribute('aria-expanded', String(open));
  }

  el.historyToggle.addEventListener('click', toggleHistory);
  el.themeToggle.addEventListener('click', toggleTheme);
  el.copyBtn.addEventListener('click', copyResult);
  el.clearHistory.addEventListener('click', () => {
    state.history = [];
    store.set(STORAGE.history, state.history);
    renderHistory();
  });

  // Initial paint
  renderHistory();
  render();
})();
