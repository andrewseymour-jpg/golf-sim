// shots into a single tree: square at the trunk, glancing off it, through the edge of the crown and the middle
import { buildHole, worldEnv, TREE_SHAPE } from '../js/course.js';
import { COURSES } from '../js/courses.js';
import { flight } from '../js/physics.js';
const c = COURSES[0];
const H = buildHole(c.holes[3], c.style, 4);
const env = worldEnv(H);
for (const kind of ['maple', 'whitepine', 'pine']) {
  const t = H.trees.filter(t => t.kind === kind && env.inBounds(t.x, -(t.d - 14)) && env.inBounds(t.x, -(t.d + 75)) && Math.abs(H.height(t.x, t.d - 15) - H.height(t.x, t.d)) < 0.4 && !H.trees.some(o => o !== t && Math.hypot(o.x - t.x, o.d - t.d) < 14)).sort((a, b) => b.r - a.r)[0];
  const gy = H.height(t.x, t.d);
  if (!t) { console.log(`no clear ${kind} tree on this hole`); continue; }
  const sh = TREE_SHAPE[kind], TH = sh.cone ? t.h * sh.hk : Math.min(t.h, t.r * sh.hk), W = sh.wk * t.r;
  console.log(`\n${kind} tree: ${t.h.toFixed(1)} m tall (drawn ${TH.toFixed(1)}), crown ${(W).toFixed(1)} m across`);
  const shots = [
    ['square at the trunk', 0, 1.2],
    ['glancing off the trunk', 0.75, 1.2],
    ['crown, near the edge', 0.42, 0.7],
    ['crown, through the middle', 0.05, 0.66],
  ];
  for (const [name, off, hy] of shots) {
    let res = [];
    for (let k = 0; k < 6; k++) {
      // a line drive 12 m out, at that height and that far to the side of the tree's centre
      const side = (name.includes('trunk') ? off * 0.5 : off * W) * (k % 2 ? 1 : -1);
      const sx = t.x + side, D = 12 + k * 0.7;
            const start = { x: sx, y: gy + (name.includes('trunk') ? hy : hy * TH), z: -(t.d - D) };
      const f = flight({ speed: 45, launch: 1.5, dir: 0, back: 4000, side: 0 }, start, 0, env);
      const dd = -f.land.z - t.d, dx = f.land.x - sx;
      res.push(`${f.treeHits ? 'hit' : 'clear'} ${dd.toFixed(0)}/${dx.toFixed(0)}`);
    }
    console.log(' ', name + ':', res.join(' | '));
  }
}
