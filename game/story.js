// What is said in the game: read-outs that come up as subtitles and are read aloud by the browser's own voice, if it has one.
// To change what is said, change the words in READOUTS and nothing else. One entry is one subtitle. It stays up as long as it takes to
// read, so shorter or longer lines need no other change. The story is a placeholder while more levels are being made.
const READOUTS = {
  // Level one: the crashed ship's log. What the mission was, and what it is now.
  crash: { title: 'Ship\'s log', lines: [
    'This is the Kestrel, running on emergency power.',
    'Our orders were to bring you to the Meridian, a carrier in orbit that stopped answering nine days ago.',
    'Raiders shot us down. This ship will not fly again, so your orders have changed.',
    'Your gun, your belt and your grenades are outside, in three cargo containers. Find them.',
    'Then cross the valley to the rescue beacon and light it. A ship will come for you.',
    'The Meridian is still waiting. Good luck, Marshal.'
  ] }
};
const Story = (() => {
  const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  let now = null, voiceOn = true, speaking = null;
  // A voice that lives on this computer, so that nothing said in the game is sent anywhere. Without one the words are only shown.
  const voice = () => { const all = synth ? synth.getVoices().filter(v => v.localService && /^en/i.test(v.lang)) : []; return all.find(v => v.default) || all[0] || null; };
  function hush() { speaking = null; if (synth) synth.cancel(); }
  function speak(text) {
    hush();
    const v = voiceOn && Sound.volume > 0 && voice();
    if (!v) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.volume = Math.min(1, Sound.volume * 1.2); u.pitch = .85; u.rate = 1;
    u.onend = u.onerror = () => { if (speaking === u) speaking = null; };
    speaking = u; synth.speak(u);
  }
  const line = n => { now.n = n; now.t = 0; now.text = now.r.lines[n]; now.secs = 1.2 + now.text.split(' ').length * .36; speak(now.text); };
  return {
    play(key) { const r = READOUTS[key]; if (r) { now = { r, title: r.title, t: 0 }; line(0); } },
    stop() { now = null; hush(); },
    // Called every frame while playing. A line waits for the voice to finish it, but never for more than five seconds.
    step(dt) { if (now && (now.t += dt) > now.secs && (!speaking || now.t > now.secs + 5)) { if (now.n + 1 < now.r.lines.length) line(now.n + 1); else Story.stop(); } },
    pause() { hush(); }, resume() { if (now) line(now.n); },
    get now() { return now; },
    get voice() { return voiceOn; }, set voice(on) { voiceOn = on; if (!on) hush(); }
  };
})();
