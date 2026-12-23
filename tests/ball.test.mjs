import { readLaunch, ballVisible, findBall } from '../js/ball.js';
const W = 240, H = 160;
const blank = (t) => { const d = new Uint8Array(W * H); for (let i = 0; i < d.length; i++) d[i] = 60 + ((i * 7919) % 13); return { w: W, h: H, data: d, t }; };
const dot = (img, x, y, r, v = 230) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) if (i * i + j * j <= r * r) { const X = Math.round(x + i), Y = Math.round(y + j); if (X >= 0 && Y >= 0 && X < W && Y < H) img.data[Y * W + X] = v; } return img; };
const streak = (img, x0, y0, x1, y1, r) => { for (let k = 0; k <= 10; k++) dot(img, x0 + (x1 - x0) * k / 10, y0 + (y1 - y0) * k / 10, r, 200); return img; };
const ball = { x: 100, y: 130, r: 4 };
const ref = dot(blank(0), ball.x, ball.y, ball.r);
console.log('visible', ballVisible(ref, ball).yes, 'find', JSON.stringify(findBall(ref, { x0: 0, y0: 80, x1: W, y1: H }, 4)));
// 20 degree launch toward +x
const a = 20 * Math.PI / 180;
const f1 = streak(blank(1), 100 + 20 * Math.cos(a), 130 - 20 * Math.sin(a), 100 + 50 * Math.cos(a), 130 - 50 * Math.sin(a), 3);
const f2 = streak(blank(2), 100 + 70 * Math.cos(a), 130 - 70 * Math.sin(a), 100 + 100 * Math.cos(a), 130 - 100 * Math.sin(a), 3);
const after = blank(3);
console.log('face-on', JSON.stringify(readLaunch(ref, [f1, f2], after, ball, 1, 'face-on')));
console.log('whiff', JSON.stringify(readLaunch(ref, [blank(1)], dot(blank(3), ball.x, ball.y, ball.r), ball, 1, 'face-on')));
const d1 = dot(blank(1), 112, 100, 3); console.log('dtl right', JSON.stringify(readLaunch(ref, [d1], after, ball, 1, 'down-the-line')));
