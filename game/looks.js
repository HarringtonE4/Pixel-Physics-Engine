// The Graphics switches in Settings: what each is called, what it is set to, and how that is remembered.
// The drawing itself reads Render.look (render.js), where the same short names are listed. New ones start switched on.
const Looks = (() => {
const NAMES = {
  tint: 'Stronger colors', dark: 'Darker rooms', faint: 'Fainter patterns', casts: 'Character shadows', worn: 'Worn armor and cloth', bumps: 'Small bumps', marks: 'Soot and splashes', clouds: 'Clouds', wind: 'Wind in leaves and turf', motes: 'Dust in the air', through: 'Light through ice and nests', ripple: 'Light from water', echoes: 'Characters in mirrors', beams: 'Light beams', mist: 'Low mist', blur: 'Background blur on title and end screens', steady: 'Smooth camera on ledges'
};
const look = Render.look, buttons = {};
for (const k in NAMES) if (!(k in look)) look[k] = true;
const show = k => { const b = buttons[k]; if (b) { b.textContent = NAMES[k] + ': ' + (look[k] ? 'on' : 'off'); b.setAttribute('aria-pressed', look[k]); } };
return {
  NAMES,
  // Only what was switched off is kept, so that something new is on for everybody.
  kept: () => Object.keys(NAMES).filter(k => !look[k]),
  set(off) { if (Array.isArray(off)) for (const k in NAMES) { look[k] = !off.includes(k); show(k); } },
  draw(box, keep) {
    for (const k in NAMES) {
      const b = buttons[k] = document.createElement('button');
      b.type = 'button'; b.className = 'quiet'; b.dataset.look = k; b.onclick = () => { look[k] = !look[k]; show(k); keep(); };
      box.append(b); show(k);
    }
  }
};
})();
