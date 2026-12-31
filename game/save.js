// The campaign: which missions are finished, the best rating and time of each, what the marshal carried out of each one, where
// Continue leads, and the debug switches. It is kept in this browser (localStorage), like the settings and the keys, so it is still
// there the next time the page is opened on the same computer. Where the browser keeps nothing, it lasts until the page is closed.
//
// A mission is open when it is the first, or when the one before it is finished, so a new level slots in behind the last by itself:
// nothing here names a level or knows how many there are.
const Save = (() => {
  'use strict';
  const STORE = 'ironwood-campaign', RANK = 'CBAS';             // ratings from worst to best
  const blank = () => ({ v: 1, done: {}, kit: {}, at: 0, debug: { open: false, god: false } });
  let data = blank(), stored = false;
  // Whatever was saved is taken apart and put together again, so that a damaged or older save can never break the page.
  function adopt(o) {
    const d = blank();
    if (!o || typeof o !== 'object') return d;
    for (const [n, r] of Object.entries(o.done || {})) {
      if (!(+n >= 1) || !r || typeof r !== 'object') continue;
      d.done[+n] = { wins: Math.max(1, r.wins | 0) };
      if (typeof r.rating === 'string' && r.rating.length === 1 && RANK.includes(r.rating)) d.done[+n].rating = r.rating;
      if (r.time > 0 && isFinite(r.time)) d.done[+n].time = +r.time;
    }
    for (const [n, k] of Object.entries(o.kit || {})) if (+n >= 1 && k && typeof k === 'object') d.kit[+n] = k;
    d.at = o.at >= 1 ? Math.floor(o.at) : 0;
    d.debug = { open: !!(o.debug && o.debug.open), god: !!(o.debug && o.debug.god) };
    return d;
  }
  function write() { try { localStorage.setItem(STORE, JSON.stringify(data)); stored = true; } catch { stored = false; } }
  try { const s = localStorage.getItem(STORE); stored = true; if (s) data = adopt(JSON.parse(s)); } catch { /* nothing kept here, or nothing readable */ }
  const better = (a, b) => RANK.indexOf(a) > RANK.indexOf(b);   // is rating a better than b; no rating at all is the worst

  return {
    RANK,
    get stored() { return stored; },
    get data() { return data; },
    get debug() { return data.debug; },
    // A copy for the page to carry across a reload, and taking it back where the browser kept nothing itself.
    carry() { return JSON.parse(JSON.stringify(data)); },
    restore(o) { if (!stored && o) data = adopt(o); },
    record(n) { return data.done[n] || null; },
    // May mission n be played? The first may, and any whose forerunner is finished; one that was itself finished stays open, however
    // it was reached. With the debug switch every mission may.
    open(n) { return n <= 1 || !!data.done[n - 1] || !!data.done[n] || data.debug.open; },
    // Whether anything has been played at all, and the mission Continue leads to: the one last played, or the one after the last
    // that was finished. last: the number of the last mission there is.
    get started() { return data.at > 0 || Object.keys(data.done).length > 0; },
    next(last) {
      let n = Math.min(Math.max(1, data.at || 1), last);
      while (n > 1 && !this.open(n)) n--;
      return n;
    },
    // A mission is begun: Continue comes back to it.
    visit(n) { if (data.at !== n) { data.at = n; write(); } },
    // What the marshal carried out of the mission before n, to start n with.
    kit(n) { return data.kit[n] || null; },
    // Mission n is finished. clean: no debug help was used, so the rating and the time count. kit: what is carried on to the next.
    // more: there is a mission after it. Returns what was new about it.
    win(n, { rating, time, clean, kit, more }) {
      const old = data.done[n], r = data.done[n] = old ? { ...old, wins: old.wins + 1 } : { wins: 1 };
      const news = { first: !old, rating: false, time: false, was: old ? { rating: old.rating, time: old.time } : null };
      if (clean) {
        if (rating && RANK.includes(rating) && (!r.rating || better(rating, r.rating))) { r.rating = rating; news.rating = true; }
        if (time > 0 && (!r.time || time < r.time)) { r.time = time; news.time = true; }
      }
      if (kit) data.kit[n + 1] = kit;
      if (more) data.at = n + 1;
      write();
      return news;
    },
    setDebug(key, on) { data.debug[key] = !!on; write(); },
    // Everything that was won is forgotten. The debug switches stay as they are.
    reset() { data = { ...blank(), debug: data.debug }; write(); }
  };
})();
if (typeof module !== 'undefined') module.exports = Save;
