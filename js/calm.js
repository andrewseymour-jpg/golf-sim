// The calm screen (Swing Training plan, part 1, Dec 30). The line under the play screen used to follow the camera
// reader from moment to moment, so "too slow", "ready" and a hit could all flash by while someone was only resetting.
// Now there are four moments and nothing in between:
//   get set: one line ("Stand over the ball", or "Step into the picture" when nobody is in view)
//   ready:   one word, shown only once the player has been set for a second (the ready tone waits for it too)
//   swing:   the line goes quiet
//   result:  the shot, or "Didn't catch that one"
// Any line stays up at least 2 seconds and nothing replaces it sooner, with two exceptions that are what the player
// is waiting for: "Ready" may follow a get-set line at once, and a swing may quiet any camera line at once.
// No reasons in the moment: after two misses in a row, one tip, then the count starts again. The reasons are still
// kept (last) for troubleshooting, out of sight.
export const HOLD = 2000, READY_AFTER = 1000, MISS_HOLD = 2500, TIP_HOLD = 3500;
export const LINES = { nobody: 'Step into the picture', set: 'Stand over the ball', ready: 'Ready', miss: 'Didn\'t catch that one' };
export const TIPS = {
  blur: 'Step back so I can see your hands',
  jerky: 'Take the club back smoothly',
  slow: 'Swing on through the ball',
  'no-follow': 'Swing on through the ball',
  'not-a-swing': 'Set up over the ball, then make your swing',
  tempo: 'Set up over the ball, then make your swing'
};

// show(text, cls) puts a line on screen; enabled() says whether the camera lines apply now (a shot ready to take)
export function createCalm(show, opts = {}) {
  const now = opts.now || (() => performance.now());
  const enabled = opts.enabled || (() => true);
  const later = opts.later || ((f, ms) => setTimeout(f, ms)), cancel = opts.cancel || (t => clearTimeout(t));
  let st = 'nobody', addrAt = 0, shown = null, kind = '', at = -1e9, hold = 0, timer = null, misses = 0;
  const last = { reason: '', why: '', at: 0 };
  const wake = ms => { if (timer != null) cancel(timer); timer = later(() => { timer = null; update(); }, Math.max(0, ms) + 20); };
  const put = (text, cls, k, h) => { shown = text; kind = k; at = now(); hold = h; show(text, cls); };
  const ready = () => st === 'address' && now() - addrAt >= READY_AFTER;
  function want() {
    if (st === 'nobody') return [LINES.nobody, '', 'set'];
    if (st === 'idle') return [LINES.set, '', 'set'];
    if (st === 'address') return ready() ? [LINES.ready, 'go', 'ready'] : [LINES.set, '', 'set'];
    return ['', '', 'quiet'];   // backswing, downswing, follow-through and the moment after
  }
  function update() {
    if (timer != null) { cancel(timer); timer = null; }
    if (!enabled()) return;
    const t = now(), [text, cls, k] = want();
    // set but not yet for a second: look again when the second is up
    if (st === 'address' && k === 'set') wake(addrAt + READY_AFTER - t);
    if (text === shown) return;
    const left = at + hold - t;
    const jump = (k === 'quiet' && kind !== 'msg') || (k === 'ready' && kind === 'set');
    if (left > 0 && !jump) { wake(left); return; }
    put(text, cls, k, k === 'quiet' ? 0 : HOLD);
  }
  return {
    // the camera reader's state
    state(s, why) {
      if (why) { last.why = why; last.at = now(); }
      if (s === 'address' && st !== 'address') addrAt = now();
      st = s; update();
    },
    // a message from the game (a result, a practice swing): it holds its time, then the camera lines come back
    say(text, cls, h = HOLD) { put(text, cls || '', 'msg', h); wake(h); },
    // somebody else wrote the line (the game's own messages): it gets the same 2 seconds
    external(text) { shown = text; kind = text ? 'msg' : ''; at = now(); hold = text ? HOLD : 0; },
    // a swing that didn't count
    miss(reason) {
      last.reason = reason || ''; last.at = now();
      misses++;
      if (misses >= 2) { misses = 0; this.say(TIPS[reason] || TIPS['not-a-swing'], 'warn', TIP_HOLD); }
      else this.say(LINES.miss, 'warn', MISS_HOLD);
    },
    hit() { misses = 0; },
    // a new shot: whatever was on the line is done with
    fresh() { shown = null; kind = ''; at = -1e9; hold = 0; update(); },
    update,
    ready,
    get misses() { return misses; },
    get last() { return { ...last }; },
    get state_() { return st; }
  };
}
