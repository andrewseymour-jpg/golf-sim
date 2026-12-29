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

// hands moving faster than this on the way down (torso lengths a second) were a real downswing, whatever the clock says
const FAST_IMG = 9;

export const STATES = { NOBODY: 'nobody', IDLE: 'idle', ADDRESS: 'address', BACK: 'backswing', DOWN: 'downswing', FOLLOW: 'follow', COOL: 'cooldown' };

export const DEFAULTS = {
  stillTime: 0.4, stillSpeed: 0.85, startMove: 0.2,
  minRiseFull: 1.0, minRiseChip: 0.26, minRisePutt: 0.05,
  // slow, smooth swings count: a downswing up to 1.25 s and a tempo down to 0.75
  minBack: 0.28, maxBack: 2.6, minDown: 0.09, maxDown: 1.25, minTempo: 0.75,
  minFollow: 0.55, followTime: 0.5, minFollowWait: 0.12, minVis: 0.55, putt: false, view: 'face-on',
  // how much the hands may shake and still count as "still at address" (torso lengths); a player's own habits can raise it a little
  stillSpread: 0.12
};

export function createSwingDetector(onEvent, opts = {}) {
  const o = Object.assign({}, DEFAULTS, opts);
  let state = STATES.NOBODY;
  const hist = [];
  let addr = null, stillSince = null, swing = null, coolUntil = 0, lastSeen = -9, lastLow = null, lastAddrBody = null, why = '';
  // the whole body on the move (standing up from a chair, sitting down, crouching, walking): no address and no swing
  // until it has been settled a moment (Andrew, Dec 29: standing up from the desk was read as a swing)
  let bodyMoveUntil = -9;
  // habits for this address: when the player first settled, how many waggles, and how shaky the hands were
  let addrSince = null, waggles = 0, addrSpread = null, idleSpread = [];
  const habitsNow = t0 => ({ settle: addrSince != null ? Math.max(0, t0 - addrSince) : 0, waggles, addrSpread });
  const clearHabits = () => { addrSince = null; waggles = 0; addrSpread = null; };

  function set(s) { if (s !== state) { state = s; if (s !== STATES.IDLE) why = ''; onEvent({ type: 'state', state }); } }
  function reject(reason, t, m) { onEvent(Object.assign({ type: 'reject', reason }, m || {})); clearHabits(); swing = null; addr = null; lastLow = null; lastAddrBody = null; stillSince = null; coolUntil = t + 0.6; set(STATES.COOL); }
  const vis = (p) => p && (p.visibility === undefined || p.visibility > 0.4);

  function feed(f) {
    const L = f.lm;
    if (!L) { if (f.t - lastSeen > 1.2 && state !== STATES.NOBODY) { swing = null; addr = null; clearHabits(); set(STATES.NOBODY); } return; }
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
    fr.legs = fr.ankY != null ? (fr.ankY - fr.hipY) / s : null;   // hips to ankles, in torso lengths: about 1.8 standing, under 1.2 sitting or crouched
    hist.push(fr);
    while (hist.length && f.t - hist[0].t > 4) hist.shift();
    if (hist.length < 3) return;
    // the hips rising, dropping or travelling over the last moment: the body is moving, not swinging
    // (up or down over the last second, then a rest of 0.8 s; across, while walking, then a rest of 0.4 s)
    { let rise = 0, drop = 0, shift = 0; for (let i = hist.length - 1; i >= 0 && fr.t - hist[i].t <= 1.0; i--) { const q = hist[i];
        rise = Math.max(rise, (q.hipY - fr.hipY) / s); drop = Math.max(drop, (fr.hipY - q.hipY) / s); if (fr.t - q.t <= 0.5) shift = Math.max(shift, Math.abs(q.hipX - fr.hipX) / s); }
      const upDown = rise > 0.3 || drop > 0.4 || (fr.legs != null && fr.legs < 1.2), walk = shift > 0.35;
      fr.bodyMove = upDown || walk;
      if (state === STATES.IDLE || state === STATES.ADDRESS || state === STATES.NOBODY) { if (upDown) bodyMoveUntil = Math.max(bodyMoveUntil, f.t + 0.8); else if (walk) bodyMoveUntil = Math.max(bodyMoveUntil, f.t + 0.4); } }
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

    if (apart && (state === STATES.IDLE || state === STATES.ADDRESS)) { stillSince = null; addr = null; set(STATES.IDLE); if (why !== 'apart') { why = 'apart'; onEvent({ type: 'why', why }); } return; }
    if (state === STATES.BACK) { swing.apart = apart ? (swing.apart || 0) + 1 : 0; if (swing.apart >= 3) { swing = null; addr = null; stillSince = null; set(STATES.IDLE); return; } }
    // the hands, steadied: the middle of the last few frames where they were seen, so one shaky or lost frame
    // doesn't read as a move
    { const rec = []; for (let i = hist.length - 1; i >= 0 && rec.length < 4 && fr.t - hist[i].t < 0.3; i--) if (hist[i].handVis >= 0.7) rec.push(hist[i]);
      fr.sx = rec.length ? median(rec.map(q => q.hx)) : fr.hx; fr.sy = rec.length ? median(rec.map(q => q.hy)) : fr.hy; }
    if ((state === STATES.IDLE || state === STATES.ADDRESS) && f.t < bodyMoveUntil) {
      // sitting, standing up, crouching or walking: wait until the body has been settled a moment
      stillSince = null; addr = null; lastAddrBody = null; lastLow = null; clearHabits();
      if (state !== STATES.IDLE) set(STATES.IDLE);
      if (why !== 'still') { why = 'still'; onEvent({ type: 'why', why }); }
      return;
    }
    if (state === STATES.IDLE || state === STATES.ADDRESS) {
      const isLow = q => q.sy > q.shY + 0.5 * q.s && Math.abs(q.sx - q.hipX) < 1.1 * q.s;
      // still at address: over the last moment the hands were mostly seen, low in front of the body, and held in
      // one spot (most frames close to where they sat), whatever the tracking shook in between
      // a player's own settle limits are for full swings; putts keep the standard ones (a putt starts from so little)
      const stillTime = o.putt ? DEFAULTS.stillTime : o.stillTime, stillSpread = o.putt ? DEFAULTS.stillSpread : o.stillSpread;
      const win = hist.filter(q => fr.t - q.t <= stillTime);
      const seenW = win.filter(q => q.handVis >= 0.7);
      let settled = false, spot = null;
      if (win.length >= 3 && fr.t - win[0].t >= stillTime * 0.8 && seenW.length >= Math.max(3, win.length * 0.5)) {
        const mx = median(seenW.map(q => q.sx)), my = median(seenW.map(q => q.sy));
        const d = seenW.map(q => Math.hypot(q.sx - mx, q.sy - my) / q.s).sort((a, b) => a - b);
        const lowN = seenW.filter(isLow).length;
        const sp = d[Math.floor(d.length * 0.75)];
        settled = sp < stillSpread && lowN >= seenW.length * 0.8;
        if (lowN >= seenW.length * 0.8) { idleSpread.push({ t: f.t, sp }); while (idleSpread.length && f.t - idleSpread[0].t > 2.5) idleSpread.shift(); }
        if (settled && state === STATES.IDLE) addrSpread = sp;
        spot = { x: mx, y: my };
      }
      const away = addr ? Math.hypot(fr.sx - addr.x, fr.sy - addr.y) / addr.s : 0;
      const startMove = o.putt ? 0.12 : o.startMove;
      const takeAddr = () => {
        const st = seenW.length ? seenW : win;
        addr = { x: spot.x, y: spot.y, s: avg(st, 's'), t: f.t, shY: avg(st, 'shY'), shX: avg(st, 'shX'), hipX: avg(st, 'hipX'), hipY: avg(st, 'hipY'), noseY: avg(st, 'noseY'), shW: avg(st, 'shW'), hipW: avg(st, 'hipW'), shWr: avg(st, 'shWr'), hipWr: avg(st, 'hipWr') };
        const ak = st.filter(q => q.ankY != null); addr.ankY = ak.length >= st.length * 0.5 ? avg(ak, 'ankY') : null;
      };
      if (state === STATES.ADDRESS && addr && away > startMove && fr.handVis >= 0.7) {
        // a move away from the address spot starts the backswing (a waggle or re-grip that comes back is let go below)
        let t0 = f.t;
        for (let i = hist.length - 1; i >= 0; i--) { const q = hist[i]; if (Math.hypot(q.hx - addr.x, q.hy - addr.y) / addr.s < 0.1) { t0 = q.t; break; } }
        swing = { t0, addr: { ...addr }, top: { t: f.t, y: fr.hy, x: fr.hx }, frames: hist.filter(q => q.t >= t0) };
        set(STATES.BACK);
      } else if (settled) {
        lastLow = { spot, t: f.t };
        if (state === STATES.IDLE) { takeAddr(); if (addrSince == null) addrSince = f.t; set(STATES.ADDRESS); }
        else {
          // settling in: the address spot follows a slow drift, a shuffle or a re-grip, without losing "ready"
          const k = Math.hypot(spot.x - addr.x, spot.y - addr.y) / addr.s > 0.04 ? 0.25 : 0.06;
          const keep = { ...addr }; takeAddr();
          for (const key of ['x', 'y', 's', 'shY', 'shX', 'hipX', 'hipY', 'noseY', 'shW', 'hipW', 'shWr', 'hipWr']) addr[key] = keep[key] + (addr[key] - keep[key]) * k;
          if (addr.ankY == null) addr.ankY = keep.ankY;
          addr.t = f.t;
        }
      } else if (state === STATES.IDLE && !o.putt && lastLow && fr.t - lastLow.t < 2.5 && fr.handVis >= 0.7 && lastAddrBody) {
        // a swing that starts before "ready" showed: the hands were last low and still a moment ago, and now they
        // are going up and back together. Take the address from that moment and read the swing from there.
        const rise = (lastAddrBody.y - fr.sy) / lastAddrBody.s, moved = Math.hypot(fr.sx - lastAddrBody.x, fr.sy - lastAddrBody.y) / lastAddrBody.s;
        if (rise > 0.35 && moved > startMove && Math.abs(fr.shY - lastAddrBody.shY) < 0.25 * lastAddrBody.s) {
          addr = { ...lastAddrBody };
          if (addrSince == null) addrSince = lastLow.t;
          if (idleSpread.length) addrSpread = Math.min(...idleSpread.map(q => q.sp));
          let t0 = lastLow.t; for (let i = hist.length - 1; i >= 0; i--) { const q = hist[i]; if (q.t <= lastLow.t) break; if (Math.hypot(q.hx - addr.x, q.hy - addr.y) / addr.s < 0.1) { t0 = q.t; break; } }
          swing = { t0, addr: { ...addr }, top: { t: f.t, y: fr.hy, x: fr.hx }, frames: hist.filter(q => q.t >= t0) };
          set(STATES.BACK);
        }
      } else if (state === STATES.ADDRESS && !isLow(fr) && fr.handVis >= 0.7 && away > 1.0) { addr = null; clearHabits(); set(STATES.IDLE); }
      if (state === STATES.IDLE) {
        // what "ready" is waiting for, in a word, for the status line
        const w = seenW.length < Math.max(2, win.length * 0.5) ? 'hands' : seenW.filter(isLow).length < seenW.length * 0.8 ? 'low' : 'still';
        if (w !== why) { why = w; onEvent({ type: 'why', why }); }
      }
      if (state === STATES.ADDRESS && addr && f.t - addr.t > 30) { set(STATES.IDLE); addr = null; }
      if (state === STATES.ADDRESS && addr) lastAddrBody = { ...addr };
      if (state === STATES.IDLE && settledBody(win, seenW, isLow)) { const st = seenW; lastAddrBody = { x: median(st.map(q => q.sx)), y: median(st.map(q => q.sy)), s: avg(st, 's'), shY: avg(st, 'shY'), shX: avg(st, 'shX'), hipX: avg(st, 'hipX'), hipY: avg(st, 'hipY'), noseY: avg(st, 'noseY'), shW: avg(st, 'shW'), hipW: avg(st, 'hipW'), shWr: avg(st, 'shWr'), hipWr: avg(st, 'hipWr'), ankY: null, t: f.t }; }
      if (state !== STATES.BACK) return;
    }

    if (swing && swing.frames[swing.frames.length - 1] !== fr) swing.frames.push(fr);
    // the hips rose or travelled well away from where they were at address: standing up or walking off, not a swing
    // (in the backswing only: a golfer can stand up through the ball on the way down, and still hit it)
    if (swing && state === STATES.BACK && swing.addr.hipY != null) {
      const A = swing.addr, hipRise = (A.hipY - fr.hipY) / A.s, hipDrop = (fr.hipY - A.hipY) / A.s, hipShift = Math.abs(fr.hipX - A.hipX) / A.s;
      if (hipRise > 0.5 || hipDrop > 0.5 || hipShift > 0.75) { swing = null; addr = null; lastAddrBody = null; lastLow = null; stillSince = null; clearHabits(); bodyMoveUntil = f.t + 1.2; set(STATES.IDLE); return; }
    }

    if (state === STATES.BACK && !o.putt && fr.handVis >= 0.7) {
      // the hands lost from the top of a fast swing and seen again already through the ball, up on the target side:
      // a short gap is read across (the downswing and impact happened in it); a long one is lost sight of the hands
      const A = swing.addr, ts = Math.sign(A.x - swing.top.x) || 1, past = (fr.hx - A.x) * ts / A.s, was = (prev.hx - A.x) * ts / A.s;
      const rise0 = (A.y - swing.top.y) / A.s;
      if (rise0 > o.minRiseChip && past > 0.25 && was < 0 && fr.t - prev.t > 0.1) {
        if (fr.t - prev.t <= 0.36) { swing.rise = rise0; swing.side = Math.abs(swing.top.x - A.x) / A.s; swing.topEnd = lastAtTop(swing); set(STATES.DOWN); }
        else { reject('blur', f.t, { backswing: topStart(swing) - swing.t0, rise: rise0 }); return; }
      }
    }
    if (state === STATES.BACK) {
      const A = swing.addr;
      if (o.putt ? Math.abs(fr.hx - A.x) > Math.abs(swing.top.x - A.x) : fr.hy < swing.top.y) swing.top = { t: f.t, y: fr.hy, x: fr.hx };
      const rise = (A.y - swing.top.y) / A.s;
      const side = Math.abs(swing.top.x - A.x) / A.s;
      const fallen = (fr.hy - swing.top.y) / A.s;
      if (!o.putt) {
        if (rise > o.minRiseChip && fallen > Math.max(0.08, rise * 0.2) && fr.vy > Math.min(0.8, 0.3 + 0.5 * rise)) { swing.rise = rise; swing.side = side; swing.topEnd = lastAtTop(swing); set(STATES.DOWN); }
      } else {
        // putts: back and through, mostly sideways
        const back = Math.max(rise, side);
        const toward = (Math.abs(swing.top.x - A.x) - Math.abs(fr.hx - A.x)) / A.s;
        if (back > o.minRisePutt && toward > Math.max(0.03, back * 0.25)) { swing.rise = rise; swing.side = side; set(STATES.DOWN); }
      }
      // a waggle: the hands go a little way back and return without a real backswing
      const away = Math.hypot(fr.hx - A.x, fr.hy - A.y) / A.s;
      const peak = Math.max(rise, side);
      const sAway = Math.hypot(fr.sx - A.x, fr.sy - A.y) / A.s;
      if (!o.putt && rise < o.minRiseChip && (away < 0.1 || sAway < 0.12) && f.t - swing.t0 > 0.15) { swing = null; addr = A; waggles++; set(STATES.ADDRESS); return; }
      // a re-grip or shuffle: the hands moved a little and settled again without going back: settle in afresh
      if (!o.putt && rise < o.minRiseChip && f.t - swing.t0 > 0.6 && sAway < 0.6) { swing = null; addr = null; set(STATES.IDLE); return; }
      // too long going back: timed to when the hands reached the top, so a pause up there doesn't count against it
      // (Andrew, Dec 28: a pause at the top or a slow takeaway shouldn't cost a hard swing); a long hold still lets go
      if (topStart(swing) - swing.t0 > o.maxBack + 0.6 || f.t - swing.t0 > o.maxBack + 3) { swing = null; addr = null; stillSince = null; set(STATES.IDLE); }
      return;
    }

    if (state === STATES.DOWN) {
      const A = swing.addr;
      let hit = false, tImp = f.t;
      if (fr.hy <= swing.top.y + 0.1 * A.s) swing.topEnd = f.t;
      if (fr.handVis >= 0.7 && fr.vImg) swing.vPeak = Math.max(swing.vPeak || 0, fr.vImg);
      if (o.putt) {
        const sNow = Math.sign(fr.hx - A.x), sTop = Math.sign(swing.top.x - A.x);
        if (sNow !== sTop || Math.abs(fr.hx - A.x) / A.s < 0.02) { hit = true; tImp = lerpT(prev, fr, (A.x - prev.hx) / ((fr.hx - prev.hx) || 1e-6)); }
      } else {
        const line = A.y - 0.15 * A.s;
        if (fr.hy >= line) { hit = true; tImp = lerpT(prev, fr, (line - prev.hy) / ((fr.hy - prev.hy) || 1e-6)); }
        else {
          const rise = (A.y - swing.top.y) / A.s;
          // the hands, lost or blurred through the bottom of a fast swing, show again already past the ball on the target
          // side: the impact was in the gap, where they crossed the address spot (Andrew, Dec 28: hard swings read as "too slow")
          const ts = Math.sign(A.x - swing.top.x) || 1, past = (fr.hx - A.x) * ts / A.s, was = (prev.hx - A.x) * ts / A.s;
          if (fr.handVis >= 0.7 && prev.handVis >= 0.6 && past > 0.25 && was < past && rise > 0.4 && fr.t - prev.t > 0.06 && fr.t - prev.t <= 0.36) {
            hit = true; swing.gapHit = true;
            tImp = lerpT(prev, fr, was < 0 ? -was / (past - was) : 0);
          }
          // the hands bottomed out short of the address height (standing up through the ball): once they have
          // clearly started back up from their lowest point, that low point was impact, if they came most of the way down
          if (!swing.low || fr.hy > swing.low.hy) swing.low = fr;
          const fellLow = (swing.low.hy - swing.top.y) / A.s;
          const back = (swing.low.hy - fr.hy) / A.s;
          const towardTarget = (swing.low.hx - A.x) * Math.sign(A.x - swing.top.x) > -0.35 * A.s;
          if (!hit && back > 0.1 && towardTarget && rise > 0.6 && fellLow > rise - 0.6) { hit = true; tImp = swing.low.t; }
        }
      }
      if (hit) { if (fr.t - prev.t > 0.06) swing.gapHit = true; swing.tImp = tImp; swing.followUntil = tImp + o.followTime; set(STATES.FOLLOW); return; }
      // the downswing never reached the ball: timed from when the hands left the top. If the hands were moving fast or
      // were lost on the way down, it was the tracking that lost the swing, so say that, not "too slow"
      const leftTop = swing.topEnd || swing.top.t;
      if (f.t - leftTop > o.maxDown + 0.4) {
        const lost = swing.frames.filter(q => q.t > leftTop), seenK = lost.length ? lost.filter(q => q.handVis >= 0.7).length / lost.length : 0;
        let gap = 0; for (let i = 1; i < lost.length; i++) gap = Math.max(gap, lost[i].t - lost[i - 1].t);
        const why = (swing.vPeak || 0) > FAST_IMG || seenK < 0.6 || gap > 0.25 ? 'blur' : 'slow';
        reject(why, f.t, { backswing: topStart(swing) - swing.t0, downswing: f.t - leftTop, rise: swing.rise, slowDown: true });
      }
      return;
    }

    if (state === STATES.FOLLOW) {
      // the shot goes as soon as the follow-through is clearly there (a moment after impact), and at the latest
      // followTime after it, so the ball leaves close to when you hit it
      if (f.t >= swing.followUntil || (!o.putt && f.t >= swing.tImp + o.minFollowWait && followOk(swing)) || (o.putt && f.t >= swing.tImp + 0.2)) {
        const r = summarize(swing);
        if (r.reject) reject(r.reject, f.t, r);
        else { onEvent(Object.assign({ type: 'swing' }, r, habitsNow(swing.t0))); clearHabits(); swing = null; addr = null; lastLow = null; lastAddrBody = null; stillSince = null; coolUntil = f.t + 0.7; set(STATES.COOL); }
      }
    }
  }

  // when the hands first reached the top, and the last time they were still up there (before t)
  function topStart(sw) { const A = sw.addr, f = sw.frames.find(q => q.t >= sw.t0 && q.t <= sw.top.t && q.hy <= sw.top.y + 0.06 * A.s); return f ? f.t : sw.top.t; }
  function lastAtTop(sw, before = Infinity) { const A = sw.addr; let t = sw.top.t; for (const q of sw.frames) if (q.t >= sw.top.t && q.t < before && q.hy <= sw.top.y + 0.1 * A.s) t = q.t; return t; }
  // the hands' pace on the way down: the best of the frames seen clearly, steadied over two frames
  function downPace(down) {
    // the pace over the downswing, from spans of two frames; with three or more spans it is the second fastest, so one
    // jittery frame can't make a slow move look fast enough to skip the time limits
    const seenF = down.filter(q => q.handVis >= 0.7), v = [];
    for (let i = 2; i < seenF.length; i++) { const a = seenF[i - 2], b = seenF[i]; v.push(Math.hypot(b.hx - a.hx, b.hy - a.hy) / b.s / Math.max(0.02, b.t - a.t)); }
    v.sort((a, b) => b - a);
    return v.length >= 3 ? v[1] : v.length ? v[0] : 0;
  }
  // a follow-through: after impact the hands carry on toward the target, or up
  function followOk(sw) {
    const A = sw.addr, targetSide = Math.sign(A.x - sw.top.x) || 1, after = sw.frames.filter(q => q.t > sw.tImp);
    if (!after.length) return false;
    const fwd = Math.max(...after.map(q => (q.hx - A.x) * targetSide)) / A.s, up = Math.max(...after.map(q => A.y - q.hy)) / A.s;
    // as much follow-through as the swing had backswing: next to none for a little chip, a real finish for a full one
    const need = sw.rise < 0.9 ? Math.max(0.02, 0.1 * sw.rise) : Math.min(o.minFollow, 0.25 + 0.3 * (sw.rise - 0.9) + 0.12);
    sw.follow = Math.max(fwd, up - 0.5);
    return fwd >= need || up >= need + 0.5;
  }
  // the hands' speed coming into the ball, in torso lengths a second (from the last frames before impact)
  function chipPace(sw) {
    const A = sw.addr, near = sw.frames.filter(q => q.t >= sw.tImp - 0.15 && q.t <= sw.tImp + 0.02);
    if (near.length < 2) return 0;
    const a = near[0], b = near[near.length - 1];
    return Math.hypot(b.hx - a.hx, b.hy - a.hy) / A.s / Math.max(0.03, b.t - a.t);
  }
  function summarize(sw) {
    const fr = sw.frames, A = sw.addr;
    const tBack = Math.max(0.05, sw.top.t - sw.t0), tDown = Math.max(0.03, sw.tImp - sw.top.t);
    // a real pause at the top (the hands held up there a while after reaching it, Andrew, Dec 28) is left out of the
    // hands' pace on the way down, which reads from when they left the top
    const held = o.putt ? 0 : lastAtTop(sw, sw.tImp) - sw.top.t, tTop1 = held > 0.15 ? Math.min(sw.tImp - 0.03, sw.top.t + held) : sw.top.t;
    const targetSide = Math.sign(A.x - sw.top.x) || 1;     // target is opposite the way the hands went back
    const down = fr.filter(q => q.t >= tTop1 && q.t <= sw.tImp + 0.05);
    const after = fr.filter(q => q.t > sw.tImp);
    // ---- gates: is this a real swing? ----
    const m = (reason) => ({ reject: reason, backswing: tBack, downswing: tDown, tempo: tBack / tDown, rise: sw.rise, follow: sw.follow, downPace: downPace(fr.filter(q => q.t >= tTop1 && q.t <= sw.tImp + 0.05)) });
    // how fast the hands came down (torso lengths a second, the most seen over a few frames): "too slow" is only ever
    // said of hands that really were slow (Andrew, Dec 28: hard swings were turned down as too slow)
    const pace = downPace(down), fastDown = pace > FAST_IMG;
    if (!o.putt) {
      followOk(sw);
      if (tBack < o.minBack) return { reject: 'jerky' };
      if (tBack > o.maxBack && !fastDown) return m('slow');
      // a part swing (a chip) never takes a long time to go back: that is waggling, or standing up from address
      if (sw.rise < o.minRiseFull && tBack > 1.5 && !fastDown) return { reject: 'slow' };
      if (tDown < o.minDown) return { reject: 'jerky' };
      // (a pause at the top, or a slow takeaway, never turns down hands that then came down fast)
      if (tDown > o.maxDown && !fastDown) return m('slow');
      if (tBack / tDown < (sw.rise < 0.9 ? Math.min(0.5, o.minTempo) : o.minTempo)) return m('tempo');   // a little chip can come down as slowly as it went back
      if (sw.rise >= 0.6 && sw.side < 0.12) return { reject: 'not-a-swing' };   // straight up and down: stretching, tee-ing up
      const fwd = after.length ? Math.max(...after.map(q => (q.hx - A.x) * targetSide)) / A.s : 0;
      const up = after.length ? Math.max(...after.map(q => A.y - q.hy)) / A.s : 0;
      // a short chip may stop at the ball (a punch or a check): it counts if the hands came down to the ball with
      // some pace; anything bigger needs a follow-through in proportion
      if (!followOk(sw) && !(sw.rise < 0.9 && chipPace(sw) > 0.45)) return m('no-follow');
    } else {
      if (tDown > 1.6 || tBack > 2.5) return { reject: 'slow' };
    }
    const seen = down.length ? down.reduce((m, q) => m + q.handVis, 0) / down.length : 0;
    if (seen < o.minVis) return { reject: 'blur' };
    let gap = 0; for (let i = 1; i < down.length; i++) gap = Math.max(gap, down[i].t - down[i - 1].t);
    // a short gap where the hands blurred is read across (the hands seen on both sides of it); a long one is lost
    if (gap > (sw.gapHit ? 0.36 : 0.2)) return { reject: 'blur' };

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
      handSpeed, leverScale, downPace: pace, peakImg: peakImg * 0.5, meanImg: meanImg * 0.5, peakWorld: peakW, early, shWAddr: A.shW,
      handDip, lift, headLift, sway, handLead, shOpen, hipOpen, pathDeg, seen, follow: sw.follow,
      // body proportions at address (they don't change with distance), to tell one player from another
      shape: A.s > 0 ? A.shW / A.s : null, legs: A.ankY != null && A.s > 0 ? (A.ankY - A.shY) / A.s : null,
      putt: !!o.putt
    };
  }

  return {
    feed,
    get state() { return state; },
    get why() { return why; },
    get address() { return addr; },
    setPutt(v) { o.putt = !!v; },
    setView(v) { o.view = v; },
    // a player's own limits (from their habits), within safe bounds set by the caller
    setOptions(x) { for (const k of Object.keys(x || {})) if (k in DEFAULTS && typeof x[k] === 'number') o[k] = x[k]; },
    get options() { return { ...o }; },
    reset() { state = STATES.NOBODY; hist.length = 0; addr = null; swing = null; stillSince = null; },
    get lastFrame() { return hist[hist.length - 1] || null; }
  };
}

function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function settledBody(win, seen, isLow) {
  if (seen.length < 3) return false;
  const mx = median(seen.map(q => q.sx)), my = median(seen.map(q => q.sy));
  const d = seen.map(q => Math.hypot(q.sx - mx, q.sy - my) / q.s).sort((a, b) => a - b);
  return d[Math.floor(d.length * 0.75)] < 0.25 && seen.filter(isLow).length >= seen.length * 0.8;
}
function avg(arr, k) { return arr.length ? arr.reduce((m, q) => m + q[k], 0) / arr.length : 0; }
function lerpT(a, b, k) { k = Math.max(0, Math.min(1, k)); return a.t + (b.t - a.t) * k; }
function median(a) { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }
function nearest(fr, t) { return fr.reduce((b, q) => Math.abs(q.t - t) < Math.abs(b.t - t) ? q : b, fr[0]); }

export const REJECT_TEXT = {
  'jerky': 'Too quick: take the club back smoothly',
  'slow': 'Too slow to count as a swing',
  'not-a-swing': 'That didn\'t look like a swing',
  'tempo': 'That didn\'t look like a swing',
  'no-follow': 'No follow-through: swing through the ball',
  'blur': 'Lost sight of your hands: step fully into view'
};
