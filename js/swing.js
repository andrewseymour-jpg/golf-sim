// Swing detector: turns body-tracking frames into swings, and throws away anything that isn't one.
// Pure logic, no browser APIs, so it can be tested with made-up frames.
//
// Frame: { t (seconds), lm: 33 image landmarks {x,y,visibility} (0..1), wl: 33 world landmarks {x,y,z} (metres), aspect: width/height }
// Events: {type:'state', state}, {type:'swing', ...features}, {type:'reject', reason}
//
// How it decides (the same gating idea phone swing apps and camera launch monitors use):
//  1. Address: hands low in front of the body and still for a moment.
//  2. Backswing: hands leave the address spot, rise and move to the trail side.
//  3. Transition and downswing: hands fall fast, faster than they went up.
//  4. Impact: hands come back to the address spot.
//  5. Follow-through: hands carry on past it to the target side and up.
// A swing must pass every step, inside sensible time limits, with the hands seen clearly, or it is dropped.

const NOSE = 0, LS = 11, RS = 12, LE = 13, RE = 14, LW = 15, RW = 16, LH = 23, RH = 24, LA = 27, RA = 28;

export const STATES = { NOBODY: 'nobody', IDLE: 'idle', ADDRESS: 'address', BACK: 'backswing', DOWN: 'downswing', FOLLOW: 'follow', COOL: 'cooldown' };

export const DEFAULTS = {
  stillTime: 0.4, stillSpeed: 0.85, startMove: 0.2,
  minRiseFull: 1.0, minRiseChip: 0.32, minRisePutt: 0.05,
  minBack: 0.28, maxBack: 2.6, minDown: 0.09, maxDown: 0.7, minTempo: 1.25,
  minFollow: 0.6, followTime: 0.5, minVis: 0.55, putt: false, view: 'face-on'
};

export function createSwingDetector(onEvent, opts = {}) {
  const o = Object.assign({}, DEFAULTS, opts);
  let state = STATES.NOBODY;
  const hist = [];
  let addr = null, stillSince = null, swing = null, coolUntil = 0, lastSeen = -9;

  function set(s) { if (s !== state) { state = s; onEvent({ type: 'state', state }); } }
  function reject(reason, t) { onEvent({ type: 'reject', reason }); swing = null; addr = null; stillSince = null; coolUntil = t + 0.6; set(STATES.COOL); }
  const vis = (p) => p && (p.visibility === undefined || p.visibility > 0.4);

  function feed(f) {
    const L = f.lm;
    if (!L) { if (f.t - lastSeen > 1.2 && state !== STATES.NOBODY) { swing = null; addr = null; set(STATES.NOBODY); } return; }
    const a = f.aspect || 16 / 9;
    const P = i => ({ x: L[i].x * a, y: L[i].y });
    const sh = mid(P(LS), P(RS)), hp = mid(P(LH), P(RH));
    const s = Math.max(0.04, dist(sh, hp));
    // hands: both wrists, one wrist, or guessed from the forearms when the wrists blur
    let h = null, handVis = 0;
    if (vis(L[LW]) && vis(L[RW])) { h = mid(P(LW), P(RW)); handVis = 1; }
    else if (vis(L[LW]) || vis(L[RW])) { h = vis(L[LW]) ? P(LW) : P(RW); handVis = 0.7; }
    else if (vis(L[LE]) && vis(L[RE])) {
      const e = mid(P(LE), P(RE)); h = { x: e.x + (e.x - sh.x) * 0.9, y: e.y + (e.y - sh.y) * 0.9 }; handVis = 0.35;
    }
    if (!h) { if (f.t - lastSeen > 1.2) { swing = null; set(STATES.NOBODY); } return; }
    // the hands well apart (one raised to work a hand control, or both arms hanging): not holding a club
    const apart = vis(L[LW]) && vis(L[RW]) && L[LW].visibility > 0.6 && L[RW].visibility > 0.6 && dist(P(LW), P(RW)) > 0.55 * Math.max(0.04, dist(sh, hp));
    lastSeen = f.t;
    let ws = null;
    if (f.wl && handVis >= 0.7) { const W = f.wl; ws = { x: (W[LW].x + W[RW].x) / 2, y: (W[LW].y + W[RW].y) / 2, z: (W[LW].z + W[RW].z) / 2 }; }
    const fr = {
      t: f.t, hx: h.x, hy: h.y, s, ws, handVis,
      shX: sh.x, shY: sh.y, hipX: hp.x, hipY: hp.y, noseY: L[NOSE] ? L[NOSE].y : sh.y,
      shW: dist(P(LS), P(RS)) / s, hipW: dist(P(LH), P(RH)) / s, shWr: dist(P(LS), P(RS)), hipWr: dist(P(LH), P(RH)),
      full: vis(L[NOSE]) && (vis(L[LA]) || vis(L[RA])),
      // the floor: the lower of the ankles that can be seen (the ball sits there, whatever is swung)
      ankY: vis(L[LA]) || vis(L[RA]) ? Math.max(vis(L[LA]) ? L[LA].y : 0, vis(L[RA]) ? L[RA].y : 0) : null
    };
    hist.push(fr);
    while (hist.length && f.t - hist[0].t > 4) hist.shift();
    if (hist.length < 3) return;
    const prev = hist[hist.length - 2];
    const dt = Math.max(1e-3, fr.t - prev.t);
    fr.vImg = Math.hypot(fr.hx - prev.hx, fr.hy - prev.hy) / s / dt;
    fr.vy = (fr.hy - prev.hy) / s / dt;
    fr.vWorld = (ws && prev.ws) ? Math.hypot(ws.x - prev.ws.x, ws.y - prev.ws.y, ws.z - prev.ws.z) / dt : null;
    let k = hist.length - 2; while (k > 0 && fr.t - hist[k].t < 0.12) k--;
    const old = hist[k];
    const vSlow = Math.hypot(fr.hx - old.hx, fr.hy - old.hy) / s / Math.max(1e-3, fr.t - old.t);

    if (state === STATES.NOBODY) set(STATES.IDLE);
    if (state === STATES.COOL) { if (f.t >= coolUntil) { set(STATES.IDLE); stillSince = null; } return; }

    if (apart && (state === STATES.IDLE || state === STATES.ADDRESS)) { stillSince = null; addr = null; set(STATES.IDLE); return; }
    if (state === STATES.BACK) { swing.apart = apart ? (swing.apart || 0) + 1 : 0; if (swing.apart >= 3) { swing = null; addr = null; stillSince = null; set(STATES.IDLE); return; } }
    if (state === STATES.IDLE || state === STATES.ADDRESS) {
      const low = fr.hy > fr.shY + 0.6 * s && Math.abs(fr.hx - fr.hipX) < 1.0 * s;
      const still = low && vSlow < o.stillSpeed && fr.handVis >= 0.7;
      const away = addr ? Math.hypot(fr.hx - addr.x, fr.hy - addr.y) / addr.s : 0;
      const startMove = o.putt ? 0.12 : o.startMove;
      if (state === STATES.ADDRESS && addr && away > startMove) {
        // the address spot stays fixed once set: any move away from it starts the backswing
        let t0 = f.t;
        for (let i = hist.length - 1; i >= 0; i--) { const q = hist[i]; if (Math.hypot(q.hx - addr.x, q.hy - addr.y) / addr.s < 0.05) { t0 = q.t; break; } }
        swing = { t0, addr: { ...addr }, top: { t: f.t, y: fr.hy, x: fr.hx }, frames: hist.filter(q => q.t >= t0) };
        set(STATES.BACK);
      } else if (still) {
        if (stillSince === null) stillSince = f.t;
        if (state === STATES.IDLE && f.t - stillSince >= o.stillTime) {
          const st = hist.filter(q => q.t >= stillSince);
          addr = { x: avg(st, 'hx'), y: avg(st, 'hy'), s: avg(st, 's'), t: f.t, shY: avg(st, 'shY'), shX: avg(st, 'shX'), hipX: avg(st, 'hipX'), noseY: avg(st, 'noseY'), shW: avg(st, 'shW'), hipW: avg(st, 'hipW'), shWr: avg(st, 'shWr'), hipWr: avg(st, 'hipWr') };
          { const ak = st.filter(q => q.ankY != null); addr.ankY = ak.length >= st.length * 0.5 ? avg(ak, 'ankY') : null; }
          set(STATES.ADDRESS);
        }
        if (state === STATES.ADDRESS && f.t - addr.t > 30) { set(STATES.IDLE); stillSince = null; addr = null; }
      } else if (state === STATES.IDLE) { stillSince = null; }
      else if (!low) { stillSince = null; addr = null; set(STATES.IDLE); }
      if (state !== STATES.BACK) return;
    }

    if (swing && swing.frames[swing.frames.length - 1] !== fr) swing.frames.push(fr);

    if (state === STATES.BACK) {
      const A = swing.addr;
      if (o.putt ? Math.abs(fr.hx - A.x) > Math.abs(swing.top.x - A.x) : fr.hy < swing.top.y) swing.top = { t: f.t, y: fr.hy, x: fr.hx };
      const rise = (A.y - swing.top.y) / A.s;
      const side = Math.abs(swing.top.x - A.x) / A.s;
      const fallen = (fr.hy - swing.top.y) / A.s;
      if (!o.putt) {
        if (rise > o.minRiseChip && fallen > Math.max(0.12, rise * 0.2) && fr.vy > 0.8) { swing.rise = rise; swing.side = side; set(STATES.DOWN); }
      } else {
        // putts: back and through, mostly sideways
        const back = Math.max(rise, side);
        const toward = (Math.abs(swing.top.x - A.x) - Math.abs(fr.hx - A.x)) / A.s;
        if (back > o.minRisePutt && toward > Math.max(0.03, back * 0.25)) { swing.rise = rise; swing.side = side; set(STATES.DOWN); }
      }
      // a waggle: the hands go a little way back and return without a real backswing
      const away = Math.hypot(fr.hx - A.x, fr.hy - A.y) / A.s;
      const peak = Math.max(rise, side);
      if (!o.putt && rise < o.minRiseChip && away < 0.1 && f.t - swing.t0 > 0.15) { swing = null; set(STATES.ADDRESS); return; }
      if (f.t - swing.t0 > o.maxBack) { swing = null; addr = null; stillSince = null; set(STATES.IDLE); }
      return;
    }

    if (state === STATES.DOWN) {
      const A = swing.addr;
      let hit = false, tImp = f.t;
      if (o.putt) {
        const sNow = Math.sign(fr.hx - A.x), sTop = Math.sign(swing.top.x - A.x);
        if (sNow !== sTop || Math.abs(fr.hx - A.x) / A.s < 0.02) { hit = true; tImp = lerpT(prev, fr, (A.x - prev.hx) / ((fr.hx - prev.hx) || 1e-6)); }
      } else {
        const line = A.y - 0.15 * A.s;
        if (fr.hy >= line) { hit = true; tImp = lerpT(prev, fr, (line - prev.hy) / ((fr.hy - prev.hy) || 1e-6)); }
        else {
          // the hands bottomed out short of the address height (standing up through the ball): once they have
          // clearly started back up from their lowest point, that low point was impact, if they came most of the way down
          if (!swing.low || fr.hy > swing.low.hy) swing.low = fr;
          const rise = (A.y - swing.top.y) / A.s, fellLow = (swing.low.hy - swing.top.y) / A.s;
          const back = (swing.low.hy - fr.hy) / A.s;
          const towardTarget = (swing.low.hx - A.x) * Math.sign(A.x - swing.top.x) > -0.35 * A.s;
          if (back > 0.1 && towardTarget && rise > 0.6 && fellLow > rise - 0.6) { hit = true; tImp = swing.low.t; }
        }
      }
      if (hit) { swing.tImp = tImp; swing.followUntil = tImp + o.followTime; set(STATES.FOLLOW); return; }
      if (f.t - swing.top.t > o.maxDown + 0.4) reject('slow', f.t);
      return;
    }

    if (state === STATES.FOLLOW) {
      if (f.t >= swing.followUntil) {
        const r = summarize(swing);
        if (r.reject) reject(r.reject, f.t);
        else { onEvent(Object.assign({ type: 'swing' }, r)); swing = null; addr = null; stillSince = null; coolUntil = f.t + 0.7; set(STATES.COOL); }
      }
    }
  }

  function summarize(sw) {
    const fr = sw.frames, A = sw.addr;
    const tBack = Math.max(0.05, sw.top.t - sw.t0), tDown = Math.max(0.03, sw.tImp - sw.top.t);
    const targetSide = Math.sign(A.x - sw.top.x) || 1;     // target is opposite the way the hands went back
    const down = fr.filter(q => q.t >= sw.top.t && q.t <= sw.tImp + 0.05);
    const after = fr.filter(q => q.t > sw.tImp);
    // ---- gates: is this a real swing? ----
    if (!o.putt) {
      if (tBack < o.minBack) return { reject: 'jerky' };
      if (tBack > o.maxBack) return { reject: 'slow' };
      if (tDown < o.minDown) return { reject: 'jerky' };
      if (tDown > o.maxDown) return { reject: 'slow' };
      if (tBack / tDown < o.minTempo) return { reject: 'not-a-swing' };
      if (sw.rise >= 0.6 && sw.side < 0.12) return { reject: 'not-a-swing' };   // straight up and down: stretching, tee-ing up
      const fwd = after.length ? Math.max(...after.map(q => (q.hx - A.x) * targetSide)) / A.s : 0;
      const up = after.length ? Math.max(...after.map(q => A.y - q.hy)) / A.s : 0;
      const need = Math.min(o.minFollow, 0.3 + 0.3 * sw.rise);
      if (fwd < need && up < need + 0.5) return { reject: 'no-follow' };
    } else {
      if (tDown > 1.6 || tBack > 2.5) return { reject: 'slow' };
    }
    const seen = down.length ? down.reduce((m, q) => m + q.handVis, 0) / down.length : 0;
    if (seen < o.minVis) return { reject: 'blur' };
    let gap = 0; for (let i = 1; i < down.length; i++) gap = Math.max(gap, down[i].t - down[i - 1].t);
    if (gap > 0.2) return { reject: 'blur' };

    // ---- speed ----
    const peakImg = down.reduce((m, q) => Math.max(m, q.vImg || 0), 0);
    const peakW = down.reduce((m, q) => Math.max(m, q.vWorld || 0), 0);
    let path = 0;
    for (let i = 1; i < down.length; i++) path += Math.hypot(down[i].hx - down[i - 1].hx, down[i].hy - down[i - 1].hy);
    const span = down.length > 1 ? down[down.length - 1].t - down[0].t : tDown;
    const meanImg = path / A.s / Math.max(0.03, span);
    const view = o.view === 'auto' ? (A.shW > 0.42 ? 'face-on' : 'down-the-line') : (o.view || 'face-on');
    const imgMs = 0.5 * (0.55 * peakImg + 0.45 * meanImg * 1.35);
    let handSpeed = view === 'face-on' || !peakW ? imgMs : Math.max(imgMs * 0.8, peakW);
    // Whatever is swung, the game takes it to reach the floor where the ball sits: the club head turns on a
    // radius from the shoulders to the floor, so its speed is the hand speed times (shoulders to floor) over
    // (shoulders to hands). Measured against a normal address with a real club (hands about 1.5 torso lengths
    // above the floor, 1.2 below the shoulders), so a short stick held high, or a long one held low, both count
    // as a club that reaches the ball. Needs the feet in view; without them it stays at 1.
    let leverScale = 1;
    if (A.ankY != null) {
      const armV = (A.y - A.shY) / A.s, reachV = (A.ankY - A.y) / A.s;
      if (armV > 0.4 && reachV > 0.3) leverScale = Math.max(0.85, Math.min(1.25, ((armV + reachV) / armV) / 2.1));
    }
    handSpeed *= leverScale;
    const peakFrame = down.reduce((b, q) => (q.vImg || 0) > (b.vImg || 0) ? q : b, down[0] || {});
    const early = peakFrame && peakFrame.t ? (sw.tImp - peakFrame.t) / tDown : 0;

    // ---- body at impact, compared with address ----
    // the bottom of the arc (lowest hands just after they reach the address height) stands for impact;
    // body measures use the median of the frames around it, because single frames at impact are blurry
    const win = fr.filter(q => q.t >= sw.tImp - 0.04 && q.t <= sw.tImp + 0.12);
    const imp = o.putt || !win.length ? nearest(fr, sw.tImp) : win.reduce((b, q) => q.hy > b.hy ? q : b, win[0]);
    const around = fr.filter(q => Math.abs(q.t - imp.t) <= 0.07);
    const med = k => median(around.map(q => q[k]));
    const lowY = win.length ? Math.max(...win.map(q => q.hy)) : imp.hy;
    const handDip = (lowY - A.y) / A.s;                        // + = hands lower than at address (fat), - = higher (thin)
    const lift = (A.shY - med('shY')) / A.s;                   // + = chest came up
    const headLift = (A.noseY - med('noseY')) / A.s;
    const sway = (med('hipX') - A.hipX) * targetSide / A.s;    // + = hips slid toward the target
    const handLead = (med('hx') - A.x) * targetSide / A.s;     // + = hands ahead of the ball
    // widths in the picture shrink as the body turns: < 1 means turned open at impact
    const shOpen = A.shWr > 0.01 ? med('shWr') / A.shWr : 1;
    const hipOpen = A.hipWr > 0.01 ? med('hipWr') / A.hipWr : 1;
    let pathDeg = null;
    const near = fr.filter(q => q.ws && Math.abs(q.t - sw.tImp) < 0.07);
    if (near.length >= 2 && view === 'face-on') {
      const a = near[0].ws, b = near[near.length - 1].ws;
      const alongT = (b.x - a.x) * -targetSide, depth = b.z - a.z;
      if (Math.abs(alongT) > 0.02) pathDeg = Math.max(-10, Math.min(10, Math.atan2(depth, Math.abs(alongT)) * 180 / Math.PI));
    }
    return {
      tStart: sw.t0, tTop: sw.top.t, tImpact: sw.tImp,
      backswing: tBack, downswing: tDown, tempo: tBack / tDown,
      rise: sw.rise, full: sw.rise >= o.minRiseFull, view, targetSide,
      handSpeed, leverScale, peakImg: peakImg * 0.5, meanImg: meanImg * 0.5, peakWorld: peakW, early, shWAddr: A.shW,
      handDip, lift, headLift, sway, handLead, shOpen, hipOpen, pathDeg, seen,
      putt: !!o.putt
    };
  }

  return {
    feed,
    get state() { return state; },
    get address() { return addr; },
    setPutt(v) { o.putt = !!v; },
    setView(v) { o.view = v; },
    reset() { state = STATES.NOBODY; hist.length = 0; addr = null; swing = null; stillSince = null; },
    get lastFrame() { return hist[hist.length - 1] || null; }
  };
}

function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function avg(arr, k) { return arr.length ? arr.reduce((m, q) => m + q[k], 0) / arr.length : 0; }
function lerpT(a, b, k) { k = Math.max(0, Math.min(1, k)); return a.t + (b.t - a.t) * k; }
function median(a) { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }
function nearest(fr, t) { return fr.reduce((b, q) => Math.abs(q.t - t) < Math.abs(b.t - t) ? q : b, fr[0]); }

export const REJECT_TEXT = {
  'jerky': 'That was too quick to be a swing',
  'slow': 'That was too slow to be a swing',
  'not-a-swing': 'That didn\'t look like a swing',
  'no-follow': 'No follow-through, so no shot',
  'blur': 'I lost sight of your hands. Check the camera can see all of you'
};
