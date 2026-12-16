# 🧮 Scientific Calculator

A fast, keyboard-friendly scientific calculator built with **vanilla HTML, CSS and JavaScript** — no frameworks, no build step, no `eval()`.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

**🔗 Live demo:** `https://<your-username>.github.io/scientific-calculator/`
<!-- Replace <your-username> above once GitHub Pages is enabled -->

---

## ✨ Features

- **Arithmetic** with correct operator precedence: `+ − × ÷ ^`, parentheses, unary minus
- **Trigonometry**: `sin cos tan` and inverses `sin⁻¹ cos⁻¹ tan⁻¹`, with a **DEG / RAD** toggle
- **Hyperbolic** functions (type them): `sinh cosh tanh`
- **Logs & roots**: `ln`, `log` (base 10), `√`, `∛`, `eˣ`, `x²`, `xʸ`, `1/x`, `|x|`
- **Factorial** `x!` — including non-integers via the Gamma function (`0.5! ≈ 0.886`)
- **Percent**: `200×10%` → `20`
- **Constants**: `π`, `e`, and **Ans** (previous answer)
- **Implicit multiplication**: `2π`, `3(4+1)`, `2sin(30)`
- **Auto-closing brackets**: `sin(30` works
- **Live preview** of the result while you type
- **Memory**: `MC`, `MR`, `M+`, `M−` (persists between visits)
- **History** panel — click any entry to reuse it (saved in your browser)
- **Light / dark theme**, follows your OS by default
- **Fully responsive** — works on phones, tablets and desktops
- **Safe evaluation** — a hand-written recursive-descent parser, never `eval()`
- **Unit tested** with Node's built-in test runner + GitHub Actions CI

## ⌨️ Keyboard shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `0–9` `.` | Digits | `Enter` / `=` | Evaluate |
| `+ - * /` | Operators | `Backspace` | Delete last token |
| `^` | Power | `Esc` / `Delete` | Clear all |
| `( )` | Brackets | `d` | Toggle DEG / RAD |
| `!` `%` | Factorial, percent | `h` | Toggle history (mobile) |
| `s` `c` `t` | sin, cos, tan | `p` | π |
| `l` `g` | ln, log | `e` | Euler's number |
| `r` | Square root | `a` | Ans |

## 📁 Project structure

```
scientific-calculator/
├── index.html                 # Markup and calculator keypad
├── css/
│   └── style.css              # Styling, themes, responsive layout
├── js/
│   ├── engine.js              # Tokenizer + parser + evaluator (no DOM, testable)
│   └── app.js                 # UI: buttons, keyboard, memory, history, theme
├── tests/
│   └── engine.test.js         # Unit tests for the engine
├── .github/workflows/
│   ├── ci.yml                 # Runs tests on pull requests / branches
│   └── deploy.yml             # Tests, then deploys to GitHub Pages on push to main
├── package.json
├── LICENSE
└── README.md
```

## 🧠 How it works

The engine (`js/engine.js`) is a small **recursive-descent parser**. It turns the expression into tokens, then evaluates them using this grammar (lowest to highest precedence):

```
expression := term (('+' | '-') term)*
term       := unary (('*' | '/') unary | implicit-multiply power)*
unary      := ('-' | '+') unary | power
power      := postfix ('^' unary)?        // right-associative: 2^3^2 = 512
postfix    := primary ('!' | '%')*
primary    := number | constant | function(expression) | '(' expression ')'
```

Because only these rules are understood, anything else (like `alert(1)`) is rejected with a friendly error instead of being executed.

## 🚀 Run locally

No install needed — just open `index.html` in your browser.

Or serve it (requires [Node.js](https://nodejs.org) 18+):

```bash
npm start          # serves the folder at http://localhost:3000
npm test           # runs the unit tests
```

## 🌐 Deploy to GitHub Pages

1. Push this project to a GitHub repository named `scientific-calculator`.
2. In the repo, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Every push to `main` runs the tests and publishes the site to
   `https://<your-username>.github.io/scientific-calculator/`.

## 🤝 Contributing

Pull requests are welcome! Please run `npm test` before submitting.

## 📄 License

[MIT](LICENSE)
