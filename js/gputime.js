// The graphics card's own time per picture, read with a WebGL timer query where the browser has one (moved out of
// main.js, Dec 30). P is the game's speed record; its gpu and gpuN add up the times read back.
export function gpuTimer(perfGl, P) {
  function begin() {
    if (P.ext === undefined) { const gl = perfGl(); P.ext = gl && gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2') || null; }
    if (!P.ext || P.q) return;
    const gl = perfGl(); P.q = gl.createQuery(); gl.beginQuery(P.ext.TIME_ELAPSED_EXT, P.q); P.qOpen = true;
  }
  function end() {
    const gl = perfGl(); if (!P.ext || !P.q || !gl) return;
    if (P.qOpen) { gl.endQuery(P.ext.TIME_ELAPSED_EXT); P.qOpen = false; return; }
  }
  function poll() {
    const gl = perfGl(); if (!P.ext || !P.q || P.qOpen || !gl) return;
    if (!gl.getQueryParameter(P.q, gl.QUERY_RESULT_AVAILABLE)) return;
    const bad = gl.getParameter(P.ext.GPU_DISJOINT_EXT), ns = gl.getQueryParameter(P.q, gl.QUERY_RESULT);
    gl.deleteQuery(P.q); P.q = null;
    if (!bad) { P.gpu += ns / 1e6; P.gpuN++; }
  }
  return { begin, end, poll };
}
