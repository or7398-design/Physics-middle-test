/* מחברת שרטוט וחישוב לשאלות התרגול.
   מבנה: מתמטיקה (מפענח ביטויים, גאומטריה) → מחשבון צף → שרטוט כוחות (SVG) → אזור חישוב → חיבור לבנק השאלות.
   שמירה: localStorage במפתח phys-ws-v1 (עבודה לכל שאלה) ו-phys-calc-v1 (מחשבון). לא נוגע ב-phys-tracker-v1. */
(() => {
'use strict';
const D = document;
const $ = (s, r = D) => r.querySelector(s);
const $$ = (s, r = D) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RAD = Math.PI / 180;

/* =========================== מתמטיקה =========================== */
const SUPIN = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
const SUPOUT = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
function normalize(s) {
  s = String(s);
  s = s.replace(/(sin|cos|tan|tg)\s*⁻¹/gi, 'a$1').replace(/(sin|cos|tan|tg)\s*\^\s*\(?\s*[-−]\s*1\s*\)?/gi, 'a$1');
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, m => '^(' + [...m].map(c => SUPIN[c]).join('') + ')');
  s = s.replace(/[×·∙⋅*]/g, '*').replace(/[÷⁄∕/:]/g, '/').replace(/[−–—]/g, '-').replace(/√/g, ' sqrt ').replace(/π/g, ' pi ');
  s = s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  return s;
}
function tokenize(s) {
  const t = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const rest = s.slice(i);
    let m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest);
    if (m) { t.push({ k: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    m = /^[a-z]+/i.exec(rest);
    if (m) { t.push({ k: 'id', v: m[0].toLowerCase(), o: m[0] }); i += m[0].length; continue; }
    if ('+-*/^()°'.includes(c)) { t.push({ k: c }); i++; continue; }
    throw new Error('יש בביטוי תו שהמחשבון לא מכיר: ' + c);
  }
  return t;
}
/* מחשב ביטוי. deg=true: זוויות במעלות (ברירת המחדל, כמו בקורס). זורק Error עם הסבר בעברית. */
function evaluate(src, opt = {}) {
  const deg = opt.deg !== false, ans = opt.ans ?? 0;
  const t = tokenize(normalize(src)); let p = 0;
  if (!t.length) throw new Error('אין מה לחשב');
  const peek = () => t[p], take = () => t[p++];
  const close = () => { if (!t[p]) return; if (t[p].k !== ')') throw new Error('חסר סוגר )'); p++; };
  const trigIn = x => deg ? x * RAD : x;
  const trigOut = x => { if (isNaN(x)) throw new Error('הערך מחוץ לתחום של הפונקציה ההפוכה (צריך להיות בין 1− ל-1)'); return deg ? x / RAD : x; };
  const tan = x => { if (deg && Math.abs((((x % 180) + 180) % 180) - 90) < 1e-9) throw new Error('tan 90° לא מוגדר'); return Math.tan(trigIn(x)); };
  const FN = {
    sin: x => Math.sin(trigIn(x)), cos: x => Math.cos(trigIn(x)), tan, tg: tan,
    asin: x => trigOut(Math.asin(x)), acos: x => trigOut(Math.acos(x)), atan: x => trigOut(Math.atan(x)), atg: x => trigOut(Math.atan(x)),
    sqrt: x => { if (x < 0) throw new Error('אין שורש למספר שלילי'); return Math.sqrt(x); }
  };
  const starts = tk => tk && (tk.k === 'n' || tk.k === 'id' || tk.k === '(');
  function expr() { let v = term(); while (peek() && (peek().k === '+' || peek().k === '-')) { const o = take().k, r = term(); v = o === '+' ? v + r : v - r; } return v; }
  function term() {
    let v = unary();
    for (;;) {
      const tk = peek();
      if (tk && (tk.k === '*' || tk.k === '/')) { take(); const r = unary(); if (tk.k === '/') { if (r === 0) throw new Error('אי אפשר לחלק באפס'); v /= r; } else v *= r; }
      else if (starts(tk)) v *= power();
      else break;
    }
    return v;
  }
  function unary() { const tk = peek(); if (tk && tk.k === '-') { take(); return -unary(); } if (tk && tk.k === '+') { take(); return unary(); } return power(); }
  function power() { const b = postfix(); if (peek() && peek().k === '^') { take(); const v = Math.pow(b, unary()); if (!isFinite(v)) throw new Error('התוצאה לא מוגדרת'); return v; } return b; }
  function postfix() { let v = primary(); while (peek() && peek().k === '°') { take(); if (!deg) v *= RAD; } return v; }
  function arg() { const tk = peek(); if (tk && tk.k === '-') { take(); return -arg(); } return postfix(); }
  function primary() {
    const tk = take();
    if (!tk) throw new Error('הביטוי לא שלם');
    if (tk.k === 'n') return tk.v;
    if (tk.k === '(') { const v = expr(); close(); return v; }
    if (tk.k === 'id') {
      if (tk.v === 'pi') return Math.PI;
      if (tk.v === 'ans') return ans;
      const f = FN[tk.v];
      if (!f) throw new Error('"' + tk.o + '" לא מוכר. אפשר לכתוב רק מספרים ופעולות, בלי יחידות או שמות משתנים.');
      if (peek() && peek().k === '(') { take(); const v = expr(); close(); return f(v); }
      return f(arg());
    }
    throw new Error('הביטוי לא תקין');
  }
  const v = expr();
  if (p < t.length) throw new Error(t[p].k === ')' ? 'יש סוגר ) מיותר' : 'הביטוי לא תקין');
  if (!isFinite(v)) throw new Error('התוצאה לא מוגדרת');
  return v;
}
const toSup = n => String(n).split('').map(c => SUPOUT[c] ?? c).join('');
function fmt(x, sig = 10) {
  if (!isFinite(x)) return '—';
  if (Math.abs(x) < 1e-10) return '0';
  const a = Math.abs(x);
  if (a >= 1e10 || a < 1e-4) { const [m, e] = x.toExponential(sig - 1).split('e'); return String(+m) + '×10' + toSup(+e); }
  return String(+x.toPrecision(sig));
}
/* תצוגות של תוצאה: עשרוני מלא, כתיב מדעי, וכתיב הנדסי עם קידומת (כמו בטבלת הקידומות של "מימדים וגדלים") */
const PREF = { 9: ['G', 'ג\'יגה'], 6: ['M', 'מגה'], 3: ['k', 'קילו'], 0: ['', ''], '-3': ['m', 'מילי'], '-6': ['μ', 'מיקרו'], '-9': ['n', 'נאנו'], '-12': ['p', 'פיקו'] };
function fmtDec(x) { if (!isFinite(x)) return '—'; if (Math.abs(x) < 1e-15) return '0'; return new Intl.NumberFormat('en-US', { maximumSignificantDigits: 10, useGrouping: false }).format(x); }
function fmtSci(x) { if (!isFinite(x)) return '—'; if (x === 0) return '0'; const [m, e] = x.toExponential(9).split('e'); return String(+m) + '×10' + toSup(+e); }
function fmtEng(x) {
  if (!isFinite(x) || x === 0) return { s: fmt(x), p: '' };
  let e = Math.floor(Math.log10(Math.abs(x)) / 3) * 3; let m = +(x / Math.pow(10, e)).toPrecision(10);
  if (Math.abs(m) >= 1000) { m = +(m / 1000).toPrecision(10); e += 3; }
  const pr = PREF[e];
  return { s: String(m) + (e ? '×10' + toSup(e) : ''), p: pr && e ? `${m} ${pr[0]}` : '', n: pr && e ? pr[1] : '' };
}
const r2 = x => { const v = Math.round(x * 100) / 100; return String(Object.is(v, -0) ? 0 : v); };
const norm360 = a => { let v = ((a % 360) + 360) % 360; v = Math.round(v * 1e6) / 1e6; return v >= 360 ? 0 : v; };
function comps(F, a) { const fx = F * Math.cos(a * RAD), fy = F * Math.sin(a * RAD); return [Math.abs(fx) < 1e-9 ? 0 : fx, Math.abs(fy) < 1e-9 ? 0 : fy]; }
const REF = { '+X': 0, '+Y': 90, '-X': 180, '-Y': 270 };
const AXN = { '+X': '+X', '+Y': '+Y', '-X': '−X', '-Y': '−Y' };
const toConv = (std, c) => norm360((std - REF[c.ref]) * c.dir);
const fromConv = (v, c) => norm360(REF[c.ref] + c.dir * v);
/* הזווית הקטנה בין שני כיוונים, 0 עד 180 */
const between = (a, b) => { const d = norm360(b - a); return d > 180 ? 360 - d : d; };
function resultant(vecs) { let rx = 0, ry = 0; vecs.forEach(v => { const [x, y] = comps(v.F, v.a); rx += x; ry += y; }); if (Math.abs(rx) < 1e-9) rx = 0; if (Math.abs(ry) < 1e-9) ry = 0; return { rx, ry, R: Math.hypot(rx, ry), a: norm360(Math.atan2(ry, rx) / RAD) }; }
function num(s) { s = String(s ?? '').trim(); if (!s) return null; try { return evaluate(s); } catch (e) { return NaN; } }

window.PhysWS = { evaluate, fmt, fmtDec, fmtSci, fmtEng, comps, toConv, fromConv, between, resultant, norm360 };

/* =========================== שמירה =========================== */
const KEY = 'phys-ws-v1';
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { store = {}; }
let saveT;
const savedCbs = new Set();
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(store)); savedCbs.forEach(f => f(true)); } catch (e) { savedCbs.forEach(f => f(false)); } }, 300);
}
addEventListener('pagehide', () => { clearTimeout(saveT); try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} });

/* השדה האחרון שהתלמידה עבדה בו, כדי שהמחשבון וסרגל הסימנים ידעו לאן להכניס */
let lastInput = null;
D.addEventListener('focusin', e => { if (e.target.matches('.ws input[type=text]')) lastInput = e.target; });
function insertAt(inp, txt) {
  if (!inp || !inp.isConnected) return false;
  const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? s;
  inp.value = inp.value.slice(0, s) + txt + inp.value.slice(e);
  const p = s + txt.length;
  try { inp.setSelectionRange(p, p); } catch (er) {}
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

/* =========================== מחשבון =========================== */
const CK = 'phys-calc-v1';
const cs = { deg: true, hist: [], ans: 0 };
try { Object.assign(cs, JSON.parse(localStorage.getItem(CK) || '{}')); } catch (e) {}
const saveCalc = () => { try { localStorage.setItem(CK, JSON.stringify({ deg: cs.deg, hist: cs.hist.slice(0, 40), ans: cs.ans })); } catch (e) {} };
let calcEl, calcIn, calcOut, shift = false, justEval = false, lastRes = null, resMode = 'auto';
const KEYS = [
  ['SHIFT', 'shift', 'f sh'], ['DEG', 'mode', 'f'], ['(', '('], [')', ')'], ['DEL', 'del', 'f dl'], ['AC', 'ac', 'f dl'],
  ['sin', 'sin(', 'f', 'sin⁻¹', 'sin⁻¹('], ['cos', 'cos(', 'f', 'cos⁻¹', 'cos⁻¹('], ['tan', 'tan(', 'f', 'tan⁻¹', 'tan⁻¹('], ['√', '√(', 'f'], ['x²', '²', 'f'], ['xʸ', '^', 'f'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '÷', 'op'], ['π', 'π', 'f'], ['EXP', '×10^', 'f'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['×', '×', 'op'], ['°', '°', 'f'], ['Ans', 'Ans', 'f'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['−', '−', 'op'], ['=', 'eq', 'eq'],
  ['0', '0', 'z'], ['.', '.'], ['+', '+', 'op']
];
const MULTI = ['sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(', 'sin(', 'cos(', 'tan(', '√(', '×10^', 'Ans'];
function buildCalc() {
  const fab = D.createElement('button');
  fab.type = 'button'; fab.className = 'calc-fab'; fab.textContent = 'מחשבון'; fab.style.fontSize = '12px';
  fab.setAttribute('aria-label', 'פתיחת המחשבון המדעי'); fab.setAttribute('aria-expanded', 'false');
  calcEl = D.createElement('div');
  calcEl.className = 'calc'; calcEl.hidden = true; calcEl.setAttribute('role', 'dialog'); calcEl.setAttribute('aria-label', 'מחשבון מדעי');
  calcEl.innerHTML = `<div class="calc-h"><b>מחשבון מדעי</b><span class="calc-mode" title="מצב זווית">D</span><button type="button" class="ws-btn sm" data-c="close" aria-label="סגירת המחשבון">✕</button></div>
<div class="calc-scr"><input class="calc-in" type="text" inputmode="none" autocomplete="off" spellcheck="false" aria-label="ביטוי לחישוב"><div class="calc-out" aria-live="polite"></div></div>
<div class="calc-conv"><button type="button" class="ws-btn sm" data-c="sd" title="מעבר בין כתיב מדעי למספר עשרוני">S⇔D  מדעי ⇄ עשרוני</button><button type="button" class="ws-btn sm" data-c="eng" title="חזקה שמתחלקת ב-3 וקידומת: מילי, מיקרו, קילו...">ENG  קידומות</button></div>
<div class="calc-keys">${KEYS.map(k => `<button type="button" class="${k[2] || ''}" data-k="${esc(k[1])}"${k[3] ? ` data-s="${esc(k[4])}" data-l="${esc(k[0])}" data-sl="${esc(k[3])}"` : ''}${k[1] === 'shift' ? ' aria-pressed="false"' : ''}>${esc(k[0])}</button>`).join('')}</div>
<div class="calc-act"><button type="button" class="ws-btn sm" data-c="ins" disabled>להכניס את התוצאה לשדה</button><button type="button" class="ws-btn sm" data-c="clrh">ניקוי היסטוריה</button></div>
<p class="calc-note">SHIFT ואז tan נותן tan⁻¹, כמו במחשבון של הכיתה. אפשר גם להקליד מהמקלדת ו-Enter.</p>
<ol class="calc-hist" aria-label="היסטוריית חישובים"></ol>`;
  D.body.append(calcEl, fab);
  calcIn = $('.calc-in', calcEl); calcOut = $('.calc-out', calcEl);
  fab.addEventListener('click', () => toggleCalc());
  calcEl.addEventListener('pointerdown', e => { if (e.target.closest('.calc-keys button,.calc-act button')) e.preventDefault(); });
  calcEl.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c === 'close') return toggleCalc(false);
    if (b.dataset.c === 'ins') { if (lastRes != null && insertAt(lastInput, resStr(lastRes))) { lastInput.focus(); } return; }
    if ((b.dataset.c === 'sd' || b.dataset.c === 'eng') && !justEval && calcIn.value.trim()) { key('eq'); if (calcOut.classList.contains('err')) return; }
    if (b.dataset.c === 'sd') { if (lastRes == null) return; resMode = resMode === 'sci' ? 'dec' : resMode === 'dec' ? 'sci' : (fmt(lastRes).includes('×10') ? 'dec' : 'sci'); return showRes(lastRes, true); }
    if (b.dataset.c === 'eng') { if (lastRes == null) return; resMode = 'eng'; return showRes(lastRes, true); }
    if (b.dataset.c === 'clrh') { cs.hist = []; saveCalc(); drawHist(); return; }
    if (b.dataset.k) key(b.dataset.k, b.dataset.s);
  });
  calcIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); key('eq'); } else if (e.key === 'Escape') toggleCalc(false); else justEval = false; });
  $('.calc-hist', calcEl).addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; const h = cs.hist[+li.dataset.i]; if (h) { calcIn.value = h.e; justEval = false; showRes(h.r); } });
  // גרירת המחשבון בכותרת
  const hd = $('.calc-h', calcEl); let drag = null;
  hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = calcEl.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; hd.setPointerCapture(e.pointerId); });
  hd.addEventListener('pointermove', e => { if (!drag) return; const x = Math.max(4, Math.min(innerWidth - calcEl.offsetWidth - 4, e.clientX - drag.dx)), y = Math.max(4, Math.min(innerHeight - 60, e.clientY - drag.dy)); Object.assign(calcEl.style, { left: x + 'px', top: y + 'px', bottom: 'auto' }); });
  hd.addEventListener('pointerup', () => { drag = null; });
  setMode(); drawHist();
  calcEl._fab = fab;
}
function toggleCalc(on) {
  if (!calcEl) buildCalc();
  const show = on ?? calcEl.hidden;
  calcEl.hidden = !show; calcEl._fab.setAttribute('aria-expanded', String(show));
  if (show && !matchMedia('(pointer:coarse)').matches) calcIn.focus();
}
function setMode() {
  const m = $('.calc-mode', calcEl), b = $('[data-k=mode]', calcEl);
  m.textContent = cs.deg ? 'D · מעלות' : 'R · רדיאנים'; m.classList.toggle('rad', !cs.deg);
  b.textContent = cs.deg ? 'DEG' : 'RAD';
  m.title = cs.deg ? 'מצב מעלות, כמו בקורס' : 'מצב רדיאנים: בקורס עובדים במעלות!';
}
function setShift(v) { shift = v; const sb = $('[data-k=shift]', calcEl); sb.setAttribute('aria-pressed', String(v)); $$('[data-s]', calcEl).forEach(b => { b.textContent = v ? b.dataset.sl : b.dataset.l; }); }
function resStr(v) { return resMode === 'sci' ? fmtSci(v) : resMode === 'dec' ? fmtDec(v) : resMode === 'eng' ? fmtEng(v).s : fmt(v); }
function showRes(v, keep) {
  if (!keep) resMode = 'auto';
  lastRes = v; calcOut.classList.remove('err');
  const pe = resMode === 'eng' ? fmtEng(v).p : '';
  const pn = resMode === 'eng' ? fmtEng(v).n : '';
  calcOut.innerHTML = '= ' + esc(resStr(v)) + (pe ? `<div class="calc-pre" dir="rtl"><bdi dir="ltr">= ${esc(pe)}</bdi> (${esc(pn)})</div>` : '');
  $$('[data-c=ins],[data-c=sd],[data-c=eng]', calcEl).forEach(b => { b.disabled = false; });
}
function key(k, sk) {
  const ins = s => {
    const el = calcIn; const a = D.activeElement === el ? el.selectionStart : el.value.length, b = D.activeElement === el ? el.selectionEnd : el.value.length;
    el.value = el.value.slice(0, a) + s + el.value.slice(b);
    const q = a + s.length; if (D.activeElement === el) el.setSelectionRange(q, q);
  };
  if (k === 'shift') return setShift(!shift);
  if (k === 'mode') { cs.deg = !cs.deg; saveCalc(); setMode(); return; }
  if (k === 'ac') { calcIn.value = ''; calcOut.textContent = ''; calcOut.classList.remove('err'); justEval = false; setShift(false); return; }
  if (k === 'del') { justEval = false; const v = calcIn.value; const m = MULTI.find(x => v.endsWith(x)); calcIn.value = m ? v.slice(0, -m.length) : v.slice(0, -1); return; }
  if (k === 'eq') {
    const e = calcIn.value.trim(); if (!e) return;
    try {
      const v = evaluate(e, { deg: cs.deg, ans: cs.ans });
      showRes(v); cs.ans = v; cs.hist.unshift({ e, r: v }); cs.hist = cs.hist.slice(0, 40); saveCalc(); drawHist(); justEval = true;
    } catch (er) { calcOut.textContent = er.message; calcOut.classList.add('err'); }
    setShift(false); return;
  }
  let s = shift && sk ? sk : k;
  if (justEval) { if (/^[+−×÷^²]/.test(s) || s === '×10^') calcIn.value = 'Ans'; else calcIn.value = ''; justEval = false; }
  ins(s); if (shift) setShift(false);
}
function drawHist() { $('.calc-hist', calcEl).innerHTML = cs.hist.map((h, i) => `<li data-i="${i}" title="לחיצה מחזירה את הביטוי"><span>${esc(h.e)}</span><b>= ${esc(fmt(h.r))}</b></li>`).join(''); }

/* =========================== שרטוט כוחות =========================== */
const PAL = ['--F', '--n', '--w', '--fr', '--b', '--a'];
const ZOOM = [5, 8, 12, 18, 26];
const SCALES = [0.5, 1, 2, 5, 10, 20, 50, 100];
const ARCN = ['α', 'β', 'γ', 'θ', 'φ'];
const uid = () => Math.random().toString(36).slice(2, 9);
const SVGNS = 'http://www.w3.org/2000/svg';
const fN = v => fmt(Math.round(v * 100) / 100);

function Diagram(root, st, ws) {
  const dg = st.dg;
  const cv = $('.ws-cv', root), svg = $('svg', cv), props = $('.ws-props', root), autoBox = $('.ws-autobox', root);
  let sel = null, mode = 'sel', pick = null, drag = null, undo = [], redo = [], geo = null;
  const is1d = () => dg.mode === '1d';
  const snap = () => JSON.stringify({ vec: dg.vec, arcs: dg.arcs });
  const push = () => { undo.push(snap()); if (undo.length > 80) undo.shift(); redo = []; tbState(); };
  const restore = s => { const o = JSON.parse(s); dg.vec = o.vec; dg.arcs = o.arcs; if (sel && !findSel()) sel = null; commit(); renderProps(); };
  const findV = id => dg.vec.find(v => v.id === id);
  const findSel = () => sel && (sel.t === 'v' ? findV(sel.id) : dg.arcs.find(a => a.id === sel.id));
  const commit = () => { save(); render(); ws.onDiagram && ws.onDiagram(); };

  function tbState() {
    $('[data-a=undo]', root).disabled = !undo.length; $('[data-a=redo]', root).disabled = !redo.length;
    $('[data-a=del]', root).disabled = !sel;
    $('[data-a=add]', root).setAttribute('aria-pressed', String(mode === 'add'));
    cv.classList.toggle('adding', mode === 'add');
    cv.classList.toggle('d1', is1d());
    $('.ws-hint', cv).textContent = pick ? 'לחצי על כוח שני כדי לסמן את הזווית ביניהם' : mode === 'add' ? (is1d() ? 'לחצי על הציר וגררי ימינה או שמאלה' : 'לחצי במקום שבו הכוח פועל וגררי לכיוון הכוח') : dg.vec.length ? 'גרירת ראש החץ: כיוון וגודל. גרירת הגוף: הזזה. לחיצה: בחירה' : 'לחצי "כוח חדש" כדי להתחיל';
  }
  function setup() {
    const r = svg.getBoundingClientRect();
    const W = Math.max(200, r.width || 600), H = Math.max(120, r.height || W * (is1d() ? 7 / 16 : 0.75));
    const HW = ZOOM[dg.zoom] ?? 8, ppu = W / (2 * HW);
    geo = { W, H, HW, HH: H / 2 / ppu, ppu, cx: W / 2, cy: H / 2 };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }
  const S = (x, y) => [geo.cx + x * geo.ppu, geo.cy - y * geo.ppu];
  const head = v => { const L = v.F / dg.scale; return [v.x + L * Math.cos(v.a * RAD), v.y + L * Math.sin(v.a * RAD)]; };
  function world(e) { const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) * geo.W / r.width, py = (e.clientY - r.top) * geo.H / r.height; return [(px - geo.cx) / geo.ppu, (geo.cy - py) / geo.ppu]; }
  const txt = (x, y, s, attrs = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" direction="ltr" ${attrs}>${esc(s)}</text>`;

  function render() {
    if (!svg.isConnected) return;
    setup();
    const { W, H, HW, HH, ppu, cx, cy } = geo;
    let s = '';
    const step = HW > 14 ? 5 : HW > 7 ? 2 : 1;
    for (let i = -Math.ceil(HW); i <= Math.ceil(HW); i++) { const x = cx + i * ppu; s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" class="${i % 5 ? 'g1' : 'g5'}"/>`; }
    for (let j = -Math.ceil(HH); j <= Math.ceil(HH); j++) { const y = cy - j * ppu; s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="${j % 5 ? 'g1' : 'g5'}"/>`; }
    // צירים
    const ah = (x, y, ang) => { const L = 10, w = 5, ux = Math.cos(ang), uy = -Math.sin(ang); return `<polygon points="${x},${y} ${x - L * ux - w * uy},${y - L * uy + w * ux} ${x - L * ux + w * uy},${y - L * uy - w * ux}" style="fill:var(--ink)"/>`; };
    s += `<line x1="4" y1="${cy}" x2="${W - 4}" y2="${cy}" class="ax"/>` + ah(W - 4, cy, 0) + txt(W - 18, cy - 10, '+X', 'text-anchor="end" style="font-weight:700"') + txt(8, cy - 10, '−X', 'style="font-weight:700"');
    if (!is1d()) s += `<line x1="${cx}" y1="${H - 4}" x2="${cx}" y2="4" class="ax"/>` + ah(cx, 4, Math.PI / 2) + txt(cx + 10, 20, '+Y', 'style="font-weight:700"') + txt(cx + 10, H - 10, '−Y', 'style="font-weight:700"');
    for (let i = -Math.floor(HW); i <= Math.floor(HW); i += step) { if (!i || Math.abs(i) > HW - 0.6) continue; const x = cx + i * ppu; s += txt(x, cy + 15, fmt(i * dg.scale), 'text-anchor="middle" class="tick"'); }
    if (!is1d()) for (let j = -Math.floor(HH); j <= Math.floor(HH); j += step) { if (!j || Math.abs(j) > HH - 0.5) continue; const y = cy - j * ppu; s += txt(cx - 5, y + 4, fmt(j * dg.scale), 'text-anchor="end" class="tick"'); }
    s += `<text x="8" y="16" class="tick" direction="rtl" text-anchor="end" style="font-size:12px">משבצת = ${esc(fmt(dg.scale))} N</text>`;
    // רכיבים ושקול (רק כשמבקשים ערכים מחושבים)
    if (dg.showAuto && dg.showComp && !is1d()) dg.vec.forEach(v => {
      const [hx, hy] = head(v), [a1, b1] = S(v.x, v.y), [a2, b2] = S(hx, hy), col = `var(${PAL[v.c % PAL.length]})`;
      s += `<line x1="${a1}" y1="${b1}" x2="${a2}" y2="${b1}" style="stroke:${col};stroke-width:2.5;stroke-dasharray:6 4;opacity:.8"/><line x1="${a1}" y1="${b1}" x2="${a1}" y2="${b2}" style="stroke:${col};stroke-width:2.5;stroke-dasharray:6 4;opacity:.8"/>`;
      s += `<line x1="${a2}" y1="${b2}" x2="${a2}" y2="${b1}" style="stroke:var(--mut);stroke-width:1;stroke-dasharray:3 3"/><line x1="${a2}" y1="${b2}" x2="${a1}" y2="${b2}" style="stroke:var(--mut);stroke-width:1;stroke-dasharray:3 3"/>`;
    });
    if (dg.showAuto && dg.showR && dg.vec.length > 1) {
      const R = resultant(dg.vec);
      if (R.R > 1e-9) { const o = dg.vec[0]; const v = { x: o.x, y: o.y, F: R.R, a: R.a, label: 'R', c: -1 }; s += arrow(v, 'var(--mut)', true); }
    }
    // קשתות זווית
    dg.arcs.forEach(a => { s += arcSvg(a); });
    // וקטורים
    dg.vec.forEach(v => { s += arrow(v, `var(${PAL[v.c % PAL.length]})`); });
    // נקודת הפעלה (מרכז המסה)
    const [ox, oy] = S(0, 0); s += `<circle cx="${ox}" cy="${oy}" r="4" style="fill:var(--ink)"/>`;
    svg.innerHTML = s;
    tbState();
    renderAuto();
  }
  function arrow(v, col, ghost) {
    const [hx, hy] = head(v), [x1, y1] = S(v.x, v.y), [x2, y2] = S(hx, hy);
    const L = Math.hypot(x2 - x1, y2 - y1), on = sel && sel.t === 'v' && sel.id === v.id;
    let s = '';
    if (L > 0.5) {
      const ux = (x2 - x1) / L, uy = (y2 - y1) / L, AL = Math.min(16, L * 0.6), AW = 7;
      const bx = x2 - AL * ux, by = y2 - AL * uy;
      s += `<line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" style="stroke:${col};stroke-width:${on ? 5 : 3.5};stroke-linecap:round${ghost ? ';stroke-dasharray:8 5' : ''}"/>`;
      s += `<polygon points="${x2},${y2} ${bx - AW * uy},${by + AW * ux} ${bx + AW * uy},${by - AW * ux}" style="fill:${col}"/>`;
      if (!ghost) s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="hit" data-h="body:${v.id}"/>`;
      // תווית ליד ראש החץ
      const c = Math.cos(v.a * RAD), sn = Math.sin(v.a * RAD);
      const flat = Math.abs(sn) <= 0.3, tx = x2 + (flat ? 4 : 12) * c, ty = flat ? y2 - 12 : y2 - 12 * sn + (sn > 0.3 ? -4 : 14);
      const anc = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle';
      const lbl = (v.label || '') + (dg.showMag !== false ? ' = ' + fN(v.F) + ' N' : '');
      s += txt(tx, ty, lbl, `text-anchor="${anc}" style="fill:${col};font-weight:700"`);
    }
    if (!ghost) {
      s += `<circle cx="${x2}" cy="${y2}" r="18" class="hh" data-h="head:${v.id}"/>`;
      if (on) s += `<circle cx="${x2}" cy="${y2}" r="9" style="fill:none;stroke:${col};stroke-width:2"/><circle cx="${x1}" cy="${y1}" r="6" style="fill:${col}"/>`;
    }
    return s;
  }
  function arcInfo(a) {
    const A = findV(a.a); if (!A) return null;
    let from, span, val;
    if (a.t === 'vv') {
      const B = findV(a.b); if (!B) return null;
      const d = norm360(B.a - A.a); if (d <= 180) { from = A.a; span = d; } else { from = B.a; span = 360 - d; }
      val = span;
    } else {
      const ax = REF[a.axis], dir = a.dir || 1;
      val = norm360((A.a - ax) * dir); span = val;
      from = dir === 1 ? ax : A.a;
    }
    return { A, from, span, val };
  }
  function arcSvg(a) {
    const I = arcInfo(a); if (!I) return '';
    const k = dg.arcs.filter(o => o.a === a.a).indexOf(a);
    const r = 30 + 16 * Math.max(0, k), [vx, vy] = S(I.A.x, I.A.y);
    const P = ang => [vx + r * Math.cos(ang * RAD), vy - r * Math.sin(ang * RAD)];
    const [p1x, p1y] = P(I.from), [p2x, p2y] = P(I.from + I.span), mid = I.from + I.span / 2;
    const on = sel && sel.t === 'a' && sel.id === a.id;
    let s = I.span > 0.2 ? `<path d="M${p1x},${p1y} A${r},${r} 0 ${I.span > 180 ? 1 : 0} 0 ${p2x},${p2y}" style="fill:none;stroke:var(--c);stroke-width:${on ? 3.5 : 2}"/>` : '';
    if (a.t === 'va' && !is1d()) { const [ex, ey] = S(I.A.x + (r + 22) / geo.ppu * Math.cos(REF[a.axis] * RAD), I.A.y + (r + 22) / geo.ppu * Math.sin(REF[a.axis] * RAD)); s += `<line x1="${vx}" y1="${vy}" x2="${ex}" y2="${ey}" style="stroke:var(--c);stroke-width:1.2;stroke-dasharray:4 3"/>`; }
    const lr = r + 16, lx = vx + lr * Math.cos(mid * RAD), ly = vy - lr * Math.sin(mid * RAD) + 5;
    const man = a.man != null && String(a.man).trim() !== '';
    const t = (a.label ? a.label + ' = ' : '') + (man ? String(a.man).trim() + (/°$/.test(String(a.man).trim()) ? '' : '°') : fmt(Math.round(I.val * 10) / 10) + '°');
    const anc = Math.cos(mid * RAD) > 0.3 ? 'start' : Math.cos(mid * RAD) < -0.3 ? 'end' : 'middle';
    s += txt(lx, ly, t, `text-anchor="${anc}" class="arcl${man ? ' man' : ''}" style="fill:var(--c);font-weight:700${on ? ';text-decoration:underline' : ''}" data-h="arc:${a.id}"`);
    s += `<circle cx="${lx}" cy="${ly - 5}" r="16" class="hh arcl" data-h="arc:${a.id}"/>`;
    return s;
  }

  // ---------- גרירה ומגע ----------
  const snapA = a => dg.snap ? Math.round(a / 5) * 5 : Math.round(a);
  const snapF = F => { const q = dg.snap ? (dg.scale <= 1 ? 0.5 : dg.scale >= 10 ? dg.scale / 5 : 1) : (dg.scale >= 10 ? 0.5 : 0.1); return Math.max(q, Math.round(F / q) * q); };
  const snapP = x => dg.snap ? Math.round(x * 2) / 2 : Math.round(x * 100) / 100;
  function setHead(v, p) {
    const dx = p[0] - v.x, dy = is1d() ? 0 : p[1] - v.y, L = Math.hypot(dx, dy);
    if (L < 1e-6) return;
    v.F = +snapF(L * dg.scale).toFixed(4);
    v.a = is1d() ? (dx >= 0 ? 0 : 180) : norm360(snapA(Math.atan2(dy, dx) / RAD));
  }
  svg.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const p = world(e), h = e.target.closest('[data-h]'), [kind, id] = h ? h.dataset.h.split(':') : [];
    if (pick && kind && kind !== 'arc') {
      if (id !== pick) { push(); dg.arcs.push({ id: uid(), t: 'vv', a: pick, b: id, label: nextArc() }); sel = { t: 'a', id: dg.arcs.at(-1).id }; }
      pick = null; commit(); renderProps(); return;
    }
    pick = null;
    if (mode === 'add') {
      push();
      const n = dg.vec.length;
      const v = { id: uid(), label: 'F' + nextNum(), F: 0, a: 0, x: snapP(p[0]), y: is1d() ? lane() : snapP(p[1]), c: n };
      dg.vec.push(v); sel = { t: 'v', id: v.id };
      drag = { k: 'new', v, p0: p };
    } else if (kind === 'head') { push(); sel = { t: 'v', id }; drag = { k: 'head', v: findV(id) }; }
    else if (kind === 'body') { push(); sel = { t: 'v', id }; const v = findV(id); drag = { k: 'move', v, p0: p, x0: v.x, y0: v.y }; }
    else if (kind === 'arc') { sel = { t: 'a', id }; drag = null; render(); renderProps(); return; }
    else { sel = null; render(); renderProps(); return; }
    drag.moved = false;
    svg.setPointerCapture(e.pointerId); e.preventDefault();
    render(); renderProps();
  });
  let raf = 0;
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const p = world(e); drag.moved = true;
    if (drag.k === 'new' || drag.k === 'head') setHead(drag.v, p);
    else { drag.v.x = snapP(drag.x0 + p[0] - drag.p0[0]); drag.v.y = snapP(drag.y0 + p[1] - drag.p0[1]); }
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); syncProps(); });
  });
  const end = () => {
    if (!drag) return;
    if (drag.k === 'new') { if (!drag.v.F) { drag.v.F = 3 * dg.scale; drag.v.a = 0; } mode = 'sel'; }
    else if (!drag.moved) undo.pop();
    drag = null; commit(); renderProps();
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  /* בציר אחד כל כוח מקבל "נתיב" משלו מעל הציר, כמו בשרטוט במצגת, כדי שחצים לא יסתירו זה את זה */
  const lane = () => { let k = 0; while (dg.vec.some(v => Math.abs(v.y - k) < 0.3)) k += 1; return k; };
  const nextNum = () => { let n = 1; while (dg.vec.some(v => v.label === 'F' + n)) n++; return n; };
  const nextArc = () => ARCN.find(l => !dg.arcs.some(a => a.label === l)) || '';
  function fitScale() {
    // אם כוח יוצא מהשרטוט, מגדילים את קנה המידה (N למשבצת), לא את הכוח
    const lim = Math.min(geo.HW, is1d() ? geo.HW : geo.HH) * 0.9;
    const need = Math.max(0, ...dg.vec.map(v => Math.hypot(...head(v)) ));
    if (need > lim) { const maxF = Math.max(...dg.vec.map(v => v.F + Math.hypot(v.x, v.y) * dg.scale)); const sc = SCALES.find(s => maxF / s <= lim) || SCALES.at(-1); if (sc !== dg.scale) { dg.scale = sc; const ss = $('[data-s=scale]', root); if (ss) ss.value = sc; return true; } }
    return false;
  }

  // ---------- לוח מאפיינים ----------
  const convTxt = () => `מ-${AXN[dg.conv.ref]}, ${dg.conv.dir === 1 ? 'נגד כיוון השעון' : 'עם כיוון השעון'}`;
  function renderProps() {
    const o = findSel();
    if (!o) { props.innerHTML = dg.vec.length ? '<span class="note">לחצי על חץ או על זווית כדי לערוך אותם.</span>' : ''; tbState(); return; }
    if (sel.t === 'v') {
      const v = o;
      props.innerHTML = `<div class="row"><b>כוח</b><label>תווית <input type="text" class="m lb" data-p="label" value="${esc(v.label)}" aria-label="תווית הכוח"></label>
<label>גודל <input type="text" class="m" inputmode="decimal" data-p="F" value="${fN(v.F)}" aria-label="גודל הכוח בניוטון"> N</label>
${is1d() ? `<label>כיוון <select data-p="dir"><option value="0"${v.a === 0 ? ' selected' : ''}>ימינה →</option><option value="180"${v.a === 180 ? ' selected' : ''}>שמאלה ←</option></select></label>`
    : `<label>זווית <input type="text" class="m" inputmode="decimal" data-p="a" value="${fN(toConv(v.a, dg.conv))}" aria-label="זווית הכוח במעלות">°</label><small class="note">${convTxt()}</small>`}</div>
<div class="row">${is1d() ? '' : `<button type="button" class="ws-btn sm" data-x="va">סימון זווית לציר</button><button type="button" class="ws-btn sm" data-x="vv"${dg.vec.length < 2 ? ' disabled' : ''}>זווית בין שני כוחות</button>`}<button type="button" class="ws-btn sm" data-x="delv">מחיקת הכוח</button></div>
<div class="row ws-vauto"></div>`;
    } else {
      const a = o, I = arcInfo(a);
      props.innerHTML = `<div class="row"><b>זווית</b><label>תווית <input type="text" class="m lb" data-q="label" value="${esc(a.label)}" aria-label="תווית הזווית"></label>
${a.t === 'va' ? `<label>מציר <select data-q="axis">${Object.keys(REF).map(k => `<option value="${k}"${a.axis === k ? ' selected' : ''}>${AXN[k]}</option>`).join('')}</select></label>
<label><select data-q="dir"><option value="1"${a.dir !== -1 ? ' selected' : ''}>נגד כיוון השעון</option><option value="-1"${a.dir === -1 ? ' selected' : ''}>עם כיוון השעון</option></select></label>` : `<small class="note">בין ${esc(findV(a.a)?.label)} ל-${esc(findV(a.b)?.label)}</small>`}</div>
<div class="row">לפי השרטוט: <span class="ws-av" title="מחושב מהכיוונים של החצים">${I ? fmt(Math.round(I.val * 100) / 100) + '°' : '—'}</span>
<label>סימון ידני <input type="text" class="m" data-q="man" value="${esc(a.man ?? '')}" placeholder="לא חובה" aria-label="ערך ידני לזווית"></label>
<button type="button" class="ws-btn sm" data-x="dela">מחיקת הזווית</button></div><div class="row ws-warn" aria-live="polite"></div>`;
      arcWarn();
    }
    syncProps(); tbState();
  }
  function arcWarn() {
    const w = $('.ws-warn', props); const a = sel && sel.t === 'a' && findSel(); if (!w || !a) return;
    const I = arcInfo(a), m = num(String(a.man ?? '').replace('°', ''));
    w.textContent = I && m != null && !isNaN(m) && Math.abs(m - I.val) > 0.5 ? `הערך הידני (${fmt(m)}°) לא תואם לשרטוט (${fmt(Math.round(I.val * 10) / 10)}°). אפשר לסובב את החץ או לתקן את הערך.` : '';
  }
  function syncProps() {
    const o = sel && sel.t === 'v' && findSel(); if (!o) return;
    const f = $('[data-p=F]', props), a = $('[data-p=a]', props), d = $('[data-p=dir]', props);
    if (f && D.activeElement !== f) f.value = fN(o.F);
    if (a && D.activeElement !== a) a.value = fN(toConv(o.a, dg.conv));
    if (d) d.value = String(o.a);
    const va = $('.ws-vauto', props);
    if (va) { if (dg.showAuto) { const [x, y] = comps(o.F, o.a); va.innerHTML = `<span class="ws-av" title="חושב אוטומטית">${esc(o.label)}x = ${r2(x)} N</span>` + (is1d() ? '' : `<span class="ws-av" title="חושב אוטומטית">${esc(o.label)}y = ${r2(y)} N</span>`); } else va.innerHTML = ''; }
  }
  let editSnap = null;
  props.addEventListener('focusin', e => { if (e.target.matches('input')) editSnap = snap(); });
  props.addEventListener('input', e => {
    const o = findSel(); if (!o) return; const t = e.target;
    if (t.dataset.p === 'label') o.label = t.value.slice(0, 8);
    else if (t.dataset.p === 'F') { const v = num(t.value); if (v == null || isNaN(v) || v <= 0) return; o.F = v; }
    else if (t.dataset.p === 'a') { const v = num(t.value); if (v == null || isNaN(v)) return; o.a = fromConv(v, dg.conv); }
    else if (t.dataset.q === 'label') o.label = t.value.slice(0, 8);
    else if (t.dataset.q === 'man') { o.man = t.value; arcWarn(); }
    else return;
    save(); render(); syncProps(); ws.onDiagram && ws.onDiagram();
  });
  props.addEventListener('change', e => {
    const o = findSel(); if (!o) return; const t = e.target;
    if (t.matches('select')) {
      push();
      if (t.dataset.p === 'dir') o.a = +t.value;
      if (t.dataset.q === 'axis') o.axis = t.value;
      if (t.dataset.q === 'dir') o.dir = +t.value;
      commit(); renderProps(); return;
    }
    if (editSnap && editSnap !== snap()) { undo.push(editSnap); redo = []; }
    editSnap = snap();
    if (t.dataset.p === 'F' && fitScale()) render();
    if (t.dataset.p === 'F' || t.dataset.p === 'a') syncProps();
    tbState();
  });
  props.addEventListener('click', e => {
    const b = e.target.closest('[data-x]'); if (!b) return; const o = findSel();
    if (b.dataset.x === 'delv' || b.dataset.x === 'dela') return del();
    if (b.dataset.x === 'va' && o) { push(); dg.arcs.push({ id: uid(), t: 'va', a: o.id, axis: dg.conv.ref, dir: dg.conv.dir, label: nextArc() }); sel = { t: 'a', id: dg.arcs.at(-1).id }; commit(); renderProps(); }
    if (b.dataset.x === 'vv' && o) { pick = o.id; tbState(); }
  });
  function del() {
    const o = findSel(); if (!o) return; push();
    if (sel.t === 'v') { dg.vec = dg.vec.filter(v => v !== o); dg.arcs = dg.arcs.filter(a => a.a !== o.id && a.b !== o.id); }
    else dg.arcs = dg.arcs.filter(a => a !== o);
    sel = null; commit(); renderProps();
  }

  // ---------- ערכים מחושבים ----------
  function renderAuto() {
    if (!autoBox) return;
    autoBox.hidden = !dg.showAuto;
    if (!dg.showAuto) return;
    if (!dg.vec.length) { autoBox.innerHTML = '<span class="ttl">חושב אוטומטית מהשרטוט</span>אין עדיין כוחות בשרטוט.'; return; }
    const R = resultant(dg.vec);
    const raw = R.rx ? Math.atan(R.ry / R.rx) / RAD : null;
    autoBox.innerHTML = `<span class="ttl">חושב אוטומטית מהשרטוט (לא העבודה שלך). השווי לחישוב שלך.</span>
<div class="scroll"><table><tr><th>כוח</th><th>F (N)</th><th>${is1d() ? 'כיוון' : 'α (°)'}</th><th>Fx = F·cos α</th>${is1d() ? '' : '<th>Fy = F·sin α</th>'}</tr>
${dg.vec.map(v => { const [x, y] = comps(v.F, v.a); return `<tr><td>${esc(v.label)}</td><td>${fN(v.F)}</td><td>${is1d() ? (v.a ? '←' : '→') : fN(toConv(v.a, dg.conv))}</td><td>${r2(x)}</td>${is1d() ? '' : `<td>${r2(y)}</td>`}</tr>`; }).join('')}
<tr><td>Σ</td><td></td><td></td><td>Rx = ${r2(R.rx)}</td>${is1d() ? '' : `<td>Ry = ${r2(R.ry)}</td>`}</tr></table></div>
${is1d() ? `<div>השקול: <bdi dir="ltr">R = ${r2(Math.abs(R.rx))} N</bdi> ${R.rx > 0 ? 'ימינה →' : R.rx < 0 ? 'שמאלה ←' : ''}</div>`
  : `<div dir="ltr" style="text-align:right">R = √(Rx² + Ry²) = ${r2(R.R)} N${R.R > 1e-9 ? ` · α<sub>R</sub> = ${r2(toConv(R.a, dg.conv))}° (${convTxt()})` : ''}</div>
${raw != null && R.R > 1e-9 && Math.abs(norm360(raw) - R.a) > 0.01 ? `<div class="note">שימי לב: tan⁻¹(Ry ⁄ Rx) במחשבון נותן ${r2(raw)}°, אבל השקול נמצא ברבע ${R.rx < 0 ? (R.ry >= 0 ? '2' : '3') : '4'}, ולכן הזווית מציר +X היא ${r2(R.a)}°.</div>` : ''}`}
${is1d() ? '' : `<div class="row" style="margin-top:4px"><label><input type="checkbox" data-o="showComp"${dg.showComp ? ' checked' : ''}> רכיבים בשרטוט</label> <label><input type="checkbox" data-o="showR"${dg.showR ? ' checked' : ''}> שקול R בשרטוט</label></div>`}`;
  }
  autoBox && autoBox.addEventListener('change', e => { const k = e.target.dataset.o; if (k) { dg[k] = e.target.checked; save(); render(); } });

  // ---------- סרגל כלים והגדרות ----------
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || !root.contains(b)) return;
    const a = b.dataset.a;
    if (a === 'add') { mode = mode === 'add' ? 'sel' : 'add'; pick = null; tbState(); }
    if (a === 'undo' && undo.length) { redo.push(snap()); restore(undo.pop()); }
    if (a === 'redo' && redo.length) { undo.push(snap()); restore(redo.pop()); }
    if (a === 'del') del();
    if (a === 'zin' && dg.zoom > 0) { dg.zoom--; commit(); }
    if (a === 'zout' && dg.zoom < ZOOM.length - 1) { dg.zoom++; commit(); }
    if (a === 'set') { const p = $('.ws-set', root); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }
    if (a === 'auto') { dg.showAuto = !dg.showAuto; b.setAttribute('aria-pressed', String(dg.showAuto)); save(); render(); syncProps(); }
    if (a === 'clear') {
      if (b.dataset.armed) { push(); dg.vec = []; dg.arcs = []; sel = null; delete b.dataset.armed; b.textContent = 'ניקוי השרטוט'; commit(); renderProps(); }
      else { b.dataset.armed = '1'; b.textContent = 'בטוחה? לחצי שוב'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'ניקוי השרטוט'; } }, 3000); }
    }
  });
  root.addEventListener('change', e => {
    const t = e.target; if (!t.dataset.s || !root.contains(t)) return;
    if (t.dataset.s === 'scale') dg.scale = +t.value;
    if (t.dataset.s === 'snap') dg.snap = t.checked;
    if (t.dataset.s === 'mag') dg.showMag = t.checked;
    if (t.dataset.s === 'ref') dg.conv.ref = t.value;
    if (t.dataset.s === 'cdir') dg.conv.dir = +t.value;
    if (t.dataset.s === 'mode') { push(); dg.mode = t.value; if (is1d()) dg.vec.forEach((v, i) => { v.y = i; v.x = 0; v.a = Math.cos(v.a * RAD) >= 0 ? 0 : 180; }); }
    commit(); renderProps();
  });
  D.addEventListener('keydown', e => {
    if (!root.isConnected || !root.contains(D.activeElement) && D.activeElement !== D.body) return;
    if (D.activeElement && D.activeElement.matches('input,select,textarea')) return;
    if (!sel || !root.closest('.ws-body') || root.closest('.ws-body').hidden) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { if (root.contains(D.activeElement)) { e.preventDefault(); del(); } }
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => render()).observe(svg);
  render(); renderProps();
  return { render, data: () => dg, is1d };
}

/* =========================== אזור חישוב =========================== */
const SYMS = ['α', 'β', 'θ', '°', '√', '²', '⁻¹', '·', '÷', '−', '(', ')', 'π', 'Σ', '≈', 'sin', 'cos', 'tan', 'tan⁻¹'];
const HEAD = ['כוח', 'F (N)', 'α (°)', 'Fx = F·cos α', 'Fy = F·sin α'];
function Calc(root, st, ws) {
  const kw = $('.ws-kw', root), steps = $('.ws-steps', root), tbl = $('.ws-tbl', root);
  st.auto = st.auto || {};
  function drawKW() {
    kw.innerHTML = `<div><h4>נתונים</h4>${st.known.map((r, i) => `<div class="ws-kv"><input type="text" class="m s" data-k="${i}:0" value="${esc(r[0])}" placeholder="סימן" aria-label="סימן"><span class="eqs">=</span><input type="text" class="m" data-k="${i}:1" value="${esc(r[1])}" placeholder="ערך" aria-label="ערך"><input type="text" class="m u" data-k="${i}:2" value="${esc(r[2])}" placeholder="יחידה" aria-label="יחידה"><button type="button" class="ws-x" data-d="k:${i}" aria-label="מחיקת נתון">×</button></div>`).join('')}<button type="button" class="ws-btn sm" data-add="k">+ נתון</button></div>
<div><h4>מבוקש</h4>${st.want.map((r, i) => `<div class="ws-kv"><input type="text" class="m" data-w="${i}" value="${esc(r)}" placeholder="למשל Fx" aria-label="מבוקש"><span class="eqs">= ?</span><button type="button" class="ws-x" data-d="w:${i}" aria-label="מחיקה">×</button></div>`).join('')}<button type="button" class="ws-btn sm" data-add="w">+ מבוקש</button></div>`;
  }
  function drawSteps() {
    steps.innerHTML = st.steps.map((s, i) => `<li><div class="ln2"><input type="text" class="m" data-st="${i}" value="${esc(s)}" placeholder="${i ? '' : 'Fx = 50 · cos 30°'}" aria-label="שורה ${i + 1}"><button type="button" dir="ltr" class="ws-btn sm" data-ev="${i}" title="חישוב הביטוי האחרון בשורה, בלי לשנות את מה שכתבת">= ?</button><span class="ws-out"></span><button type="button" class="ws-x" data-d="s:${i}" aria-label="מחיקת שורה">×</button></div></li>`).join('');
  }
  function drawTbl() {
    if (!tbl) return;
    if (!st.tools.table) { tbl.hidden = true; return; }
    tbl.hidden = false;
    const cell = (r, c, v) => `<input type="text" class="m${st.auto[r + ':' + c] ? ' auto' : ''}" data-t="${r}:${c}" value="${esc(v)}" aria-label="${HEAD[c]} שורה ${+r + 1}">`;
    const sc = (k, v, l) => `<input type="text" class="m" data-sum="${k}" value="${esc(v)}" aria-label="${l}">`;
    tbl.innerHTML = `<h4>שיטת הטבלה <small class="note">(α מציר X החיובי, נגד כיוון השעון, כמו במצגת התרגול)</small></h4>
<table><thead><tr>${HEAD.map(h => `<th>${h}</th>`).join('')}<th></th></tr></thead><tbody>
${st.rows.map((r, i) => `<tr>${r.map((v, c) => `<td>${cell(i, c, v)}</td>`).join('')}<td><button type="button" class="ws-x" data-d="r:${i}" aria-label="מחיקת שורה">×</button></td></tr>`).join('')}
<tr class="sum"><td>Σ</td><td></td><td></td><td>${sc('rx', st.sum.rx, 'Rx')}</td><td>${sc('ry', st.sum.ry, 'Ry')}</td><td></td></tr></tbody></table>
<div class="ws-kv" style="max-width:520px"><span class="eqs" dir="ltr">R = √(Rx² + Ry²) =</span>${sc('r', st.sum.r, 'R')}<span class="eqs">N</span></div>
<div class="ws-kv" style="max-width:520px"><span class="eqs" dir="ltr">α = tan⁻¹(Ry ⁄ Rx) =</span>${sc('a', st.sum.a, 'זווית השקול')}<span class="eqs">°</span></div>
<div class="ws-tb" style="margin-top:6px"><button type="button" class="ws-btn sm" data-add="r">+ כוח</button><button type="button" class="ws-btn sm" data-imp ${st.tools.draw ? '' : 'disabled'}>ייבוא F ו-α מהשרטוט</button><button type="button" class="ws-btn sm pri" data-chk>בדיקת הטבלה</button></div>
<div class="ws-fb" aria-live="polite"></div>`;
  }
  function drawAll() { drawKW(); drawSteps(); drawTbl(); }
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.k) { const [i, c] = t.dataset.k.split(':'); st.known[i][c] = t.value; }
    else if (t.dataset.w) st.want[t.dataset.w] = t.value;
    else if (t.dataset.st) { st.steps[t.dataset.st] = t.value; const o = t.parentNode.querySelector('.ws-out'); if (o) o.innerHTML = ''; }
    else if (t.dataset.t) { const [r, c] = t.dataset.t.split(':'); st.rows[r][c] = t.value; delete st.auto[t.dataset.t]; t.classList.remove('auto', 'ok', 'no'); }
    else if (t.dataset.sum) { st.sum[t.dataset.sum] = t.value; t.classList.remove('ok', 'no'); }
    else return;
    save();
  });
  root.addEventListener('keydown', e => {
    const t = e.target; if (e.key !== 'Enter' || !t.dataset.st) return;
    e.preventDefault(); const i = +t.dataset.st;
    st.steps.splice(i + 1, 0, ''); save(); drawSteps(); $(`[data-st="${i + 1}"]`, steps).focus();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.dataset.add) {
      const k = b.dataset.add;
      if (k === 'k') { st.known.push(['', '', '']); drawKW(); $$('[data-k$=":0"]', kw).at(-1).focus(); }
      if (k === 'w') { st.want.push(''); drawKW(); $$('[data-w]', kw).at(-1).focus(); }
      if (k === 's') { st.steps.push(''); drawSteps(); $$('[data-st]', steps).at(-1).focus(); }
      if (k === 'r') { st.rows.push(['F' + (st.rows.length + 1), '', '', '', '']); drawTbl(); }
      save(); return;
    }
    if (b.dataset.d) {
      const [k, i] = b.dataset.d.split(':');
      const arr = { k: st.known, w: st.want, s: st.steps, r: st.rows }[k];
      arr.splice(+i, 1);
      if (k === 'r') { const na = {}; Object.keys(st.auto).forEach(key => { const [r, c] = key.split(':').map(Number); if (r < +i) na[key] = 1; else if (r > +i) na[(r - 1) + ':' + c] = 1; }); st.auto = na; }
      if (!arr.length && k !== 'r') arr.push(k === 'k' ? ['', '', ''] : '');
      save(); k === 's' ? drawSteps() : k === 'r' ? drawTbl() : drawKW(); return;
    }
    if (b.dataset.ev) {
      const i = +b.dataset.ev, line = st.steps[i] || '', out = b.parentNode.querySelector('.ws-out');
      const parts = line.split(/[=≈]/).map(s => s.trim()).filter(Boolean);
      let res = null, err = null;
      for (let j = parts.length - 1; j >= 0; j--) { try { res = evaluate(parts[j], { deg: cs.deg, ans: cs.ans }); break; } catch (er) { err = err || er.message; } }
      out.innerHTML = res != null ? `<span class="ws-av" title="חושב אוטומטית, לא נכתב לשורה שלך">= ${esc(fmt(res, 6))}</span>` : `<span class="ws-av err">${esc(err || 'אין ביטוי לחישוב')}</span>`;
      return;
    }
    if (b.hasAttribute('data-imp')) return importDiagram();
    if (b.hasAttribute('data-chk')) return check();
    if (b.dataset.sym) {
      if (!lastInput || !root.closest('.ws').contains(lastInput)) { const f = $('[data-st]', steps); if (f) lastInput = f; }
      insertAt(lastInput, b.dataset.sym); lastInput.focus();
    }
  });
  $('.ws-sym', root).addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
  function importDiagram() {
    const vec = ws.diagram ? ws.diagram.data().vec : [];
    const fb = $('.ws-fb', tbl);
    if (!vec.length) { fb.textContent = 'אין כוחות בשרטוט לייבא.'; return; }
    let filled = 0;
    vec.forEach(v => {
      let i = st.rows.findIndex(r => r[0].trim() === v.label);
      if (i < 0) i = st.rows.findIndex(r => !r[0].trim() || (!r[1].trim() && !r[2].trim() && !st.rows.some(o => o !== r && o[0].trim() === r[0].trim() && false) && !vec.some(w => w.label === r[0].trim())));
      if (i < 0) { st.rows.push(['', '', '', '', '']); i = st.rows.length - 1; }
      const r = st.rows[i];
      if (!r[0].trim()) { r[0] = v.label; }
      if (!r[1].trim()) { r[1] = fN(v.F); st.auto[i + ':1'] = 1; filled++; }
      if (!r[2].trim()) { r[2] = fN(v.a); st.auto[i + ':2'] = 1; filled++; }
    });
    save(); drawTbl();
    $('.ws-fb', tbl).textContent = filled ? 'מולאו רק תאים ריקים של F ו-α (מסומנים במסגרת מקווקות). את Fx ו-Fy מחשבים לבד.' : 'לא שיניתי כלום: תאי F ו-α כבר מלאים.';
  }
  function check() {
    const fb = $('.ws-fb', tbl), msgs = [];
    const close = (got, exp) => Math.abs(got - exp) <= Math.max(0.06, Math.abs(exp) * 0.01);
    const mark = (inp, ok) => { inp.classList.remove('ok', 'no'); if (ok != null) inp.classList.add(ok ? 'ok' : 'no'); };
    let rx = 0, ry = 0, complete = true;
    st.rows.forEach((r, i) => {
      const F = num(r[1]), a = num(r[2]), lab = r[0] || ('שורה ' + (i + 1));
      const ix = $(`[data-t="${i}:3"]`, tbl), iy = $(`[data-t="${i}:4"]`, tbl);
      if (F == null && a == null && !r[3].trim() && !r[4].trim()) return;
      if (F == null || a == null || isNaN(F) || isNaN(a)) { complete = false; msgs.push(`${lab}: חסרים F או α (או שיש בהם תו לא מוכר), אז אי אפשר לבדוק את הרכיבים.`); return; }
      const [ex, ey] = comps(F, a); rx += ex; ry += ey;
      [[ix, r[3], ex, 'x'], [iy, r[4], ey, 'y']].forEach(([inp, s, exp, ax]) => {
        const g = num(s);
        if (g == null) { mark(inp, null); complete = false; return; }
        const ok = !isNaN(g) && close(g, exp); mark(inp, ok);
        if (!ok) {
          if (!isNaN(g) && close(Math.abs(g), Math.abs(exp))) msgs.push(`${lab}${ax}: הגודל נכון אבל הסימן לא. בדקי לאיזה רבע הכוח פונה.`);
          else if (!isNaN(g) && close(g, ax === 'x' ? ey : ex)) msgs.push(`${lab}${ax}: נראה שהחלפת בין sin ל-cos. ${ax === 'x' ? 'Fx = F·cos α' : 'Fy = F·sin α'}.`);
          else msgs.push(`${lab}${ax}: עוד לא נכון. חשבי שוב ${ax === 'x' ? 'F·cos α' : 'F·sin α'} ובדקי שהמחשבון במעלות.`);
        }
      });
    });
    if (Math.abs(rx) < 1e-9) rx = 0; if (Math.abs(ry) < 1e-9) ry = 0;
    const R = Math.hypot(rx, ry), ang = norm360(Math.atan2(ry, rx) / RAD), raw = rx ? Math.atan(ry / rx) / RAD : 90 * Math.sign(ry);
    const sums = [['rx', rx, 'Rx: זה הסכום של כל ה-Fx, עם הסימנים.'], ['ry', ry, 'Ry: זה הסכום של כל ה-Fy, עם הסימנים.'], ['r', R, 'R: הציבי Rx ו-Ry ב-√(Rx² + Ry²).']];
    sums.forEach(([k, exp, m]) => { const inp = $(`[data-sum="${k}"]`, tbl), g = num(st.sum[k]); if (g == null) { mark(inp, null); return; } const ok = !isNaN(g) && close(g, exp); mark(inp, ok); if (!ok) msgs.push(m); });
    const ia = $('[data-sum="a"]', tbl), ga = num(st.sum.a);
    if (ga != null && R > 1e-9) {
      if (!isNaN(ga) && close(norm360(ga), ang)) mark(ia, true);
      else if (!isNaN(ga) && close(ga, raw)) { mark(ia, false); msgs.push(`זווית השקול: tan⁻¹(Ry ⁄ Rx) חושב נכון, אבל השקול נמצא ברבע ${rx < 0 ? (ry >= 0 ? '2' : '3') : '4'}. מציר X החיובי, נגד כיוון השעון, הזווית היא ${r2(ang)}°.`); }
      else { mark(ia, false); msgs.push('זווית השקול: α = tan⁻¹(Ry ⁄ Rx). שימי לב לסדר: Ry במונה.'); }
    }
    // השוואה לשרטוט
    if (ws.diagram) ws.diagram.data().vec.forEach(v => {
      const r = st.rows.find(o => o[0].trim() === v.label); if (!r) return;
      const F = num(r[1]), a = num(r[2]);
      if (F != null && !isNaN(F) && Math.abs(F - v.F) > 0.05) msgs.push(`${v.label}: בטבלה F = ${fmt(F)} N, ובשרטוט ${fN(v.F)} N.`);
      if (a != null && !isNaN(a) && between(a, v.a) > 0.5) msgs.push(`${v.label}: בטבלה α = ${fmt(a)}°, ובשרטוט ${fN(v.a)}° (מציר +X נגד כיוון השעון).`);
    });
    const any = $$('input.ok,input.no', tbl).length;
    fb.innerHTML = !any && !msgs.length ? 'אין עדיין מה לבדוק. מלאי F ו-α, ואז חשבי את הרכיבים.' : msgs.length ? `<ul>${msgs.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : (complete ? '<b>הכול נכון.</b> כל הרכיבים והשקול תואמים.' : '<b>מה שמילאת נכון.</b> המשיכי לשאר התאים.');
  }
  drawAll();
  return { drawTbl };
}

/* =========================== בניית מחברת =========================== */
function cfgFor(card) {
  // הכלים נקבעים לפי היחידה וסוג השאלה, לפי מה שנלמד במצגות
  const u = +card.dataset.u, ty = card.dataset.t || '', id = card.dataset.q;
  const O = { b2: {}, b12: { calcr: 1, why: 'שאלה על מצב המחשבון: אפשר לבדוק בו את sin 30.' } };
  if (O[id]) return O[id];
  const und = /^הבנה$/.test(ty);
  if (u === 1 || u === 2) return und ? {} : { calc: 1, why: 'שאלת חישוב: נתונים, מבוקש, שלבי פתרון ומחשבון.' };
  if (u === 3) return /סימון/.test(ty) ? { draw: '2d', why: 'שאלת סימון כוח: שרטוט החץ על הגוף.' } : { draw: '1d', calc: 1, why: 'כוחות על ציר אחד: שרטוט על ציר X וחישוב עם סימנים.' };
  if (u === 4) return { calc: 1, drawOpt: 1, why: 'טריגונומטריה: חישוב ומחשבון. שרטוט רק אם תרצי.' };
  if (u === 5) return { draw: '2d', calc: 1, table: 1, why: 'פירוק ושקול: שרטוט, שיטת הטבלה ומחשבון.' };
  return {};
}
const relevant = c => !!(c.draw || c.calc || c.calcr);
function stateFor(qid, cfg) {
  const s = store[qid] || (store[qid] = {});
  s.tools = s.tools || { draw: !!cfg.draw, calc: !!cfg.calc, table: !!cfg.table };
  s.known = s.known || [['', '', '']]; s.want = s.want || ['']; s.steps = s.steps || [''];
  s.rows = s.rows || [['F1', '', '', '', ''], ['F2', '', '', '', '']]; s.sum = s.sum || { rx: '', ry: '', r: '', a: '' };
  s.dg = s.dg || { vec: [], arcs: [], scale: cfg.scale || 5, zoom: 1, snap: true, conv: { ref: '+X', dir: 1 }, showAuto: false, showComp: true, showR: false, showMag: true, mode: cfg.draw === '1d' ? '1d' : '2d' };
  return s;
}
const TOOLN = { draw: 'שרטוט', calc: 'חישוב', table: 'טבלה' };
function mount(host, qid, cfg, opt = {}) {
  const st = stateFor(qid, cfg);
  const card = host.closest('.qc');
  const rel = relevant(cfg) || opt.free;
  const ws = { st, diagram: null, calc: null };
  const box = D.createElement('div');
  box.className = 'ws'; box.dataset.q = qid;
  const chips = () => ['draw', 'calc', 'table'].filter(k => k !== 'table' || st.tools.calc).map(k => `<button type="button" class="ws-chip" data-tool="${k}" aria-pressed="${!!st.tools[k]}">${TOOLN[k]}</button>`).join('');
  box.innerHTML = `<div class="ws-bar"><span class="ws-name">מחברת עבודה</span>
<button type="button" class="ws-btn${rel ? ' pri' : ''}" data-ws="tog" aria-expanded="false">${rel ? 'פתיחה' : 'פתיחת מחברת'}</button>
<button type="button" class="ws-btn sm" data-ws="calc">מחשבון</button>
<span class="ws-chips" hidden></span><span class="ws-saved" aria-live="polite"></span>
${rel && cfg.why && !opt.free ? `<span class="ws-why">${esc(cfg.why)}</span>` : ''}</div>
<div class="ws-body" hidden></div>`;
  host.replaceChildren(box);
  const body = $('.ws-body', box), tog = $('[data-ws=tog]', box), chipBox = $('.ws-chips', box);
  if (opt.free) tog.hidden = true;
  if (!relevant(cfg) && !opt.free && !st.touched) { $('[data-ws=calc]', box).hidden = true; }
  if (cfg.calcr && !cfg.calc && !cfg.draw) tog.hidden = !st.open;
  const savedEl = $('.ws-saved', box);
  const onSaved = ok => { if (!box.isConnected) { savedCbs.delete(onSaved); return; } if (!body.hidden) savedEl.textContent = ok ? 'נשמר' : 'השמירה נכשלה'; };
  savedCbs.add(onSaved);
  let built = false;
  function build() {
    const anyTool = st.tools.draw || st.tools.calc;
    body.classList.toggle('two', !!(st.tools.draw && st.tools.calc));
    body.innerHTML = (st.tools.draw ? `<div class="ws-pane ws-draw">
<div class="ws-h">שרטוט כוחות <small>מרכז המסה בראשית הצירים</small></div>
<div class="ws-tb"><button type="button" class="ws-btn" data-a="add" aria-pressed="false">+ כוח חדש</button><span class="sep"></span>
<button type="button" class="ws-btn sm" data-a="undo" aria-label="ביטול">↶ ביטול</button><button type="button" class="ws-btn sm" data-a="redo" aria-label="ביצוע חוזר">↷</button>
<button type="button" class="ws-btn sm" data-a="del">מחיקה</button><span class="sep"></span>
<button type="button" class="ws-btn sm" data-a="zin" aria-label="הגדלה">＋</button><button type="button" class="ws-btn sm" data-a="zout" aria-label="הקטנה">−</button>
<button type="button" class="ws-btn sm" data-a="set" aria-expanded="false">הגדרות</button>
<button type="button" class="ws-btn sm" data-a="auto" aria-pressed="${!!st.dg.showAuto}">ערכים מחושבים</button></div>
<div class="ws-set" hidden>
<label>קנה מידה: משבצת = <select data-s="scale">${SCALES.map(s => `<option value="${s}"${s === st.dg.scale ? ' selected' : ''}>${s} N</option>`).join('')}</select></label>
<label>מדידת זווית מציר <select data-s="ref">${Object.keys(REF).map(k => `<option value="${k}"${st.dg.conv.ref === k ? ' selected' : ''}>${AXN[k]}</option>`).join('')}</select>
<select data-s="cdir"><option value="1"${st.dg.conv.dir === 1 ? ' selected' : ''}>נגד כיוון השעון</option><option value="-1"${st.dg.conv.dir === -1 ? ' selected' : ''}>עם כיוון השעון</option></select></label>
<span class="note">בקורס: מציר X החיובי, נגד כיוון השעון (0° עד 360°).</span>
<label><select data-s="mode"><option value="2d"${st.dg.mode !== '1d' ? ' selected' : ''}>מישור: צירי X ו-Y</option><option value="1d"${st.dg.mode === '1d' ? ' selected' : ''}>ציר אחד (X)</option></select></label>
<label><input type="checkbox" data-s="snap"${st.dg.snap ? ' checked' : ''}> הצמדה (זוויות בקפיצות של 5°)</label>
<label><input type="checkbox" data-s="mag"${st.dg.showMag !== false ? ' checked' : ''}> הצגת הגודל ליד כל חץ</label>
<button type="button" class="ws-btn sm" data-a="clear" style="justify-self:start">ניקוי השרטוט</button></div>
<div class="ws-cv"><svg role="img" aria-label="שרטוט כוחות על מערכת צירים"></svg><div class="ws-hint"></div></div>
<div class="ws-props"></div><div class="ws-auto ws-autobox" hidden></div></div>` : '')
    + (st.tools.calc ? `<div class="ws-pane ws-calc"><div class="ws-h">חישוב <small>העבודה שלך. מה שמחושב אוטומטית מופיע במסגרת מקווקות</small></div>
<div class="ws-kw"></div>
<div class="ws-sym" aria-label="סימנים">${SYMS.map(s => `<button type="button" dir="ltr" data-sym="${esc(s)}">${esc(s)}</button>`).join('')}</div>
<h4>שלבי הפתרון</h4><ol class="ws-steps"></ol><button type="button" class="ws-btn sm" data-add="s">+ שורה</button>
<div class="ws-tbl"></div></div>` : '')
    + (!anyTool ? '<p class="note">בחרי כלי: שרטוט או חישוב. המחשבון זמין תמיד בכפתור "מחשבון".</p>' : '');
    ws.diagram = st.tools.draw ? Diagram($('.ws-draw', body), st, ws) : null;
    ws.calc = st.tools.calc ? Calc($('.ws-calc', body), st, ws) : null;
    built = true;
  }
  function setOpen(on, user) {
    st.open = on; if (user) st.min = !on;
    body.hidden = !on; tog.setAttribute('aria-expanded', String(on)); tog.textContent = on ? 'מזעור' : (rel ? 'פתיחה' : 'פתיחת מחברת');
    tog.classList.toggle('pri', !on && rel);
    chipBox.hidden = !on; chipBox.innerHTML = chips();
    if (card) card.classList.toggle('qc-wide', on);
    if (on && !built) build();
    if (on && ws.diagram) ws.diagram.render();
    if (!on) savedEl.textContent = hasWork() ? 'העבודה נשמרה' : '';
    save();
  }
  function hasWork() { return st.dg.vec.length || st.steps.some(s => s.trim()) || st.known.some(r => r.some(c => c.trim())) || st.rows.some(r => r.slice(1).some(c => c.trim())); }
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.closest('.ws') !== box) return;
    if (b.dataset.ws === 'tog') setOpen(body.hidden, true);
    if (b.dataset.ws === 'calc') toggleCalc(true);
    if (b.dataset.tool) {
      const k = b.dataset.tool; st.tools[k] = !st.tools[k];
      if (k === 'draw' && st.tools.draw && !st.dg.vec.length && cfg.draw) st.dg.mode = cfg.draw === '1d' ? '1d' : '2d';
      st.touched = true; save(); built = false; build(); chipBox.innerHTML = chips(); if (ws.diagram) ws.diagram.render();
    }
  });
  if (opt.free) setOpen(true);
  else if (st.open) setOpen(true);
  else if (!rel) tog.textContent = 'פתיחת מחברת';
  // הפעלה אוטומטית: כשמתחילים לעבוד על שאלה שצריכה כלים (לוחצים על השאלה, על רמז או על הפתרון) המחברת נפתחת לבד
  if (card && rel && !opt.free) card.addEventListener('pointerdown', e => {
    if (!body.hidden || st.min || e.target.closest('.ws')) return;
    if (cfg.calcr && !cfg.calc && !cfg.draw) return;
    setOpen(true);
  });
  ws.onDiagram = () => {};
  return ws;
}

function mountBank() {
  $$('#blist .qc[data-q]').forEach(card => {
    if ($('.ws', card)) return;
    const host = D.createElement('div');
    card.append(host);
    mount(host, card.dataset.q, cfgFor(card));
  });
}
function init() {
  buildCalc();
  mountBank();
  D.addEventListener('bank:render', mountBank);
  const free = $('#wsfree');
  if (free) mount(free, 'free', { draw: '2d', calc: 1, table: 1 }, { free: true });
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
})();
