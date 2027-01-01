'use strict';
// Which key does what, and the list on the title and pause screens where the player changes it.
// A "code" is a keyboard key as the browser names it ('KeyW', 'Space') or a mouse button ('Mouse0' left, 'Mouse1' middle, 'Mouse2' right).
const Keys = (() => {
const ACTIONS = [
  ['forward', 'Move forward', 'KeyW'], ['back', 'Move back', 'KeyS'], ['left', 'Move left', 'KeyA'], ['right', 'Move right', 'KeyD'],
  ['fire', 'Fire', 'Mouse0'], ['grenade', 'Grenade', 'Mouse2'], ['special', 'Throw the special in hand', 'KeyG'], ['switch', 'Switch special (oil, acid, shock, frost)', 'KeyH'], ['sprint', 'Sprint', 'ShiftLeft'], ['jump', 'Jump', 'Space'],
  ['take', 'Swap for the gun on the ground', 'KeyV'], ['crouch', 'Crouch (hold)', 'KeyC'],
  ['melee', 'Kinetic pulse (melee, it digs)', 'KeyQ'], ['vent', 'Vent the gun\'s heat', 'KeyR'],
  ['gun1', 'Machine gun in hand', 'Digit1'], ['gun2', 'Picked-up gun in hand', 'Digit2'], ['use', 'Use', 'KeyE'],
  ['pause', 'Pause', 'KeyP'], ['sound', 'Sound on or off', 'KeyM'], ['readout', 'Speed readout', 'KeyT']
];
const STORE = 'ironwood.keys', NEVER = new Set(['Escape', 'MetaLeft', 'MetaRight', 'ContextMenu', 'F5', 'F11', 'F12']);
const bind = {}, of = new Map();
let listening = null, swallow = false, changed = () => {};

const NAMES = {
  Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5',
  ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt',
  Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', CapsLock: 'Caps Lock', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End',
  PageUp: 'Page Up', PageDown: 'Page Down', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/',
  NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .'
};
const SHORT = { Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'M4', Mouse4: 'M5', ShiftLeft: 'SHIFT', ShiftRight: 'RSHIFT', ControlLeft: 'CTRL', ControlRight: 'RCTRL', AltLeft: 'ALT', AltRight: 'RALT',
  Space: 'SPACE', Enter: 'ENTER', Backspace: 'BKSP', CapsLock: 'CAPS', Delete: 'DEL', Insert: 'INS', PageUp: 'PGUP', PageDown: 'PGDN', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT' };
// The words for a code: 'KeyW' is "W", 'Digit3' is "3", 'Numpad3' is "Num 3".
const nameOf = code => NAMES[code] || (code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code.startsWith('Numpad') ? 'Num ' + code.slice(6) : code);
const shortOf = code => SHORT[code] || nameOf(code).replace('Num ', 'N').toUpperCase().slice(0, 6);

function index() { of.clear(); for (const [a] of ACTIONS) of.set(bind[a], a); }
function reset() { for (const [a, , code] of ACTIONS) bind[a] = code; index(); }
function save() { try { localStorage.setItem(STORE, JSON.stringify({ ...bind, v: 3 })); } catch { /* no storage here: the choice lasts until the page closes */ } }
const SPARE = ['KeyX', 'KeyZ', 'KeyB', 'KeyN', 'KeyQ', 'KeyL', 'KeyK', 'KeyJ', 'KeyU', 'KeyY', 'KeyI', 'KeyO', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
function load() {
  reset();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!saved || typeof saved !== 'object') return;
    // A save from before the usual keys changed: a key that was only ever the old usual one moves to the new one.
    if (saved.v !== 2 && saved.v !== 3) for (const [a, was] of [['melee', 'KeyV'], ['crouch', 'KeyX'], ['dash', 'KeyC']]) if (saved[a] === was) delete saved[a];
    // A save from when the right button aimed: the grenade moves to what was the aim button, and the special takes what was the grenade's key.
    if (saved.v !== 3) { saved.special = saved.grenade; saved.grenade = saved.aim; delete saved.aim; delete saved.oil; }
    // Each saved choice is kept if it still makes sense. An action the save does not know (a new one) takes its usual key,
    // or the first spare letter if that key has been given to something else.
    const used = new Set(), left = [];
    for (const [a] of ACTIONS) { const code = saved[a]; if (typeof code === 'string' && code && !NEVER.has(code) && !used.has(code)) { bind[a] = code; used.add(code); } else left.push(a); }
    for (const a of left) {
      const usual = ACTIONS.find(q => q[0] === a)[2], code = used.has(usual) ? SPARE.find(c => !used.has(c)) : usual;
      bind[a] = code; used.add(code);
    }
    index();
  } catch { reset(); }
}
// Gives an action a new code. If another action had that code, the two trade places, so nothing is ever left without a key.
function assign(action, code) {
  if (NEVER.has(code) || !(action in bind)) return false;
  const other = of.get(code), old = bind[action];
  if (other === action) return true;
  if (other) bind[other] = old;
  bind[action] = code;
  index(); save(); changed();
  return true;
}

// ---- The list on the screens ----
const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function render() {
  for (const box of document.querySelectorAll('.keys')) {
    box.innerHTML = ACTIONS.map(([a, words]) => `<button type="button" class="bind${listening === a ? ' wait' : ''}" data-act="${a}" aria-label="${esc(words)}: ${listening === a ? 'press a key' : esc(nameOf(bind[a])) + '. Click to change'}"><kbd>${listening === a ? '...' : esc(nameOf(bind[a]))}</kbd><span>${listening === a ? 'Press a key or mouse button' : esc(words)}</span></button>`).join('')
      + '<div class="fixed"><kbd>Mouse</kbd><span>Look</span></div><div class="fixed"><kbd>Wheel</kbd><span>Switch special</span></div>';
  }
  for (const el of document.querySelectorAll('[data-key]')) el.textContent = nameOf(bind[el.dataset.key]);
  for (const el of document.querySelectorAll('.keyhelp')) el.textContent = listening ? 'Press the key or mouse button for it. Esc leaves it as it was.' : 'Click an action to give it another key.';
}
function listen(action) { listening = action; render(); }
document.addEventListener('click', e => {
  if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); return; }
  const b = e.target.closest ? e.target.closest('.bind') : null;
  if (b) { listen(listening === b.dataset.act ? null : b.dataset.act); b.blur(); return; }
  if (e.target.closest && e.target.closest('.resetkeys')) { listening = null; reset(); save(); changed(); render(); }
}, true);
// While an action waits for its key, the next key or mouse button goes to it and to nothing else.
addEventListener('keydown', e => {
  if (!listening) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (e.code !== 'Escape' && e.code) assign(listening, e.code);
  listen(null);
}, true);
addEventListener('mousedown', e => {
  if (!listening) return;
  if (e.target.closest && e.target.closest('.bind') && e.button === 0) return;      // a click on the list picks another action instead
  e.stopImmediatePropagation(); e.preventDefault();
  assign(listening, 'Mouse' + e.button);
  swallow = e.button === 0;
  listen(null);
  if (swallow) setTimeout(() => { swallow = false; }, 400);
}, true);
addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.screen')) e.preventDefault(); }, true);

load();
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render(); }

return {
  ACTIONS, assign, reset: () => { reset(); save(); changed(); render(); }, render, listen,
  code: a => bind[a], action: code => of.get(code), name: a => nameOf(bind[a]), short: a => shortOf(bind[a]),
  get listening() { return listening; }, set onchange(f) { changed = f; }, all: () => ({ ...bind })
};
})();
