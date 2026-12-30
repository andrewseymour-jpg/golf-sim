// Builds playable holes from short descriptions (par, yards, turns, hazards).
// Map units: x metres right of the tee, d metres forward. World z = -d.

import { FALLS, kindOf, hillY, streamX, halfW, REACH as FALLS_REACH } from './fallsShape.js?v=3a8bb375eb';
export const YD = 0.9144;
const smooth = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Course looks
// how each kind of tree is drawn, so the ball hits what you see: cone or round crown, width and height from its
// size (r, h), where the trunk ends and where the foliage starts (fractions of its height)
// the moose is drawn larger than life so it reads from the tee; MOOSE_SCALE is the model's scale (js/moose.js is built in metres)
export const MOOSE_SCALE = 2.2;
// its hit shape in the model's metres, matched to js/moose.js: [forward along the body, height, radius, out to each side];
// the head and antlers drop when it browses
export const MOOSE_PARTS = [[-0.85, 1.5, 0.45], [0, 1.52, 0.55], [0.8, 1.62, 0.55], [1.25, 1.7, 0.36]];
export const MOOSE_HEAD = { up: [[1.85, 1.48, 0.33], [2.2, 1.35, 0.25], [1.5, 2.05, 0.3], [0.85, 2.38, 0.33, 0.62], [1.3, 2.4, 0.36, 0.92]],
  down: [[0.95, 0.5, 0.33], [1.1, 1.0, 0.32], [1.75, 1.2, 0.38, 0.72], [1.75, 1.75, 0.38, 0.7]] };
export const TREE_SHAPE = {
  pine:   { cone: true,  wk: 2.1, hk: 1.05, trunk: 0.45, low: 0.16 },
  spruce: { cone: true,  wk: 1.45, hk: 1.08, trunk: 0.25, low: 0.08 },
  leaf:   { cone: false, wk: 1.9, hk: 3.2, trunk: 0.55, low: 0.36 },
  birch:  { cone: false, wk: 1.6, hk: 3.8, trunk: 0.6, low: 0.42 },
  gorse:  { cone: false, wk: 1.5, hk: 0.9, trunk: 0.1, low: 0.05 },
  // coconut palm: a tall bare trunk and a crown of fronds at the top; monkeypod: a wide umbrella; tree fern
  palm:   { cone: false, wk: 2.0, hk: 6.0, trunk: 0.84, low: 0.66 },
  canopy: { cone: false, wk: 2.0, hk: 2.2, trunk: 0.5, low: 0.5 },
  fern:   { cone: false, wk: 1.8, hk: 2.6, trunk: 0.7, low: 0.55 },
  jungle: { cone: false, wk: 2.0, hk: 3.2, trunk: 0.5, low: 0.42 },
  // the older courses: sugar and red maple, red oak, eastern white pine (Nova Scotia), Monterey cypress (Pebble Beach)
  maple:  { cone: false, wk: 2.0, hk: 3.0, trunk: 0.45, low: 0.34 },
  oak:    { cone: false, wk: 2.3, hk: 2.4, trunk: 0.45, low: 0.36 },
  whitepine: { cone: false, wk: 1.8, hk: 4.2, trunk: 0.3, low: 0.26 },
  cypress: { cone: false, wk: 2.3, hk: 1.9, trunk: 0.5, low: 0.48 }
};
// which trees grow on a course: its style's kinds list ([kind, share], ...), or pine and leaf
function treeKind(st, R) {
  if (st.gorse) return 'gorse';
  if (st.kinds) { let u = R(); for (const [k, w] of st.kinds) { if ((u -= w) <= 0) return k; } return st.kinds[0][0]; }
  return R() < (st.pineShare || (st.fall ? 0.45 : 0.65)) ? 'pine' : 'leaf';
}
// the tallest tree a style grows, for a stand of trees that guards a corner or splits a fairway
function tallKind(st) { const ks = (st.kinds || []).map(k => k[0]); for (const k of ['whitepine', 'spruce', 'pine', 'cypress', 'palm', 'jungle', 'canopy']) if (ks.includes(k)) return k; return 'pine'; }
const TREE_SIZE = { spruce: [0.75, 0.8], birch: [0.8, 0.85], palm: [0.85, 1.15], canopy: [1.4, 0.75], fern: [0.6, 0.45], maple: [1.0, 0.95], oak: [1.2, 0.85], whitepine: [0.95, 1.3], cypress: [1.25, 0.75], jungle: [1.05, 1.1] };
export const STYLES = {
  // the glass field's warehouse (indoors): a flat dark floor, nothing growing
  warehouse: { amp: 0, trees: 0, rough: '#1a1d27', fairway: '#1d2130', fringe: '#1d2130', green: '#23283a', sand: '#2a2d38', tee: '#252a3c', deep: '#14161f', water: '#203050', sky: ['#06070d', '#0a0b16'], hills: '#0d0e18', gorse: false, kinds: [['pine', 1]], fauna: 'none', indoor: true },
  // Nova Scotia parkland: maples, red oaks, white pines and a few spruce-like pines, with deer at the edge of the woods
  parkland: { amp: 1.4, trees: 0.9, rough: '#5b9638', fairway: '#82c94c', fringe: '#88cd58', green: '#94e05e', sand: '#efdfa8', tee: '#88cd58', deep: '#487d2e', water: '#3891d2', sky: ['#9fd0f5', '#e8f4fb'], hills: '#6d9a63', gorse: false,
              kinds: [['maple', 0.34], ['whitepine', 0.26], ['oak', 0.16], ['pine', 0.24]], fauna: 'woods' },
  links:    { amp: 0.9, trees: 0.12, rough: '#6f9238', fairway: '#80c249', fringe: '#92c957', green: '#86d452', sand: '#ecdca6', tee: '#7db647', deep: '#5f7c30', marram: '#ccb05a', nativeCol: '#ab9c5a', water: '#3f8cc2', sky: ['#b8cfdf', '#eef3f6'], hills: '#8a9a6a', gorse: true, heather: true },
  // a Pacific coast: Monterey cypress and pines on the bluffs, harbour seals on the shore
  coastal:  { shoreRock: { strata: ['#6e6458', '#7a6e60', '#645a50', '#82745f', '#5a5249'], band: 1.4, ledge: '#5f8a42', wet: '#2e2a27', stacks: 0, outScale: 0.22, jit: 0.45, smooth: true, blocks: 0.45, grassTop: true, ledges: [{ at: 0.4, out: 0.8 }, { at: 0.72, out: 0.6 }] }, amp: 1.2, trees: 0.45, rough: '#6a8f3a', fairway: '#84c850', fringe: '#8ccd5c', green: '#95df60', sand: '#efe0ad', tee: '#7fbd50', deep: '#4f7230', marram: '#c9b062', nativeCol: '#b9a55a', water: '#2b86c6', sky: ['#8ccaf2', '#e6f3fb'], hills: '#6d9a63', gorse: false,
              kinds: [['cypress', 0.5], ['pine', 0.35], ['oak', 0.15]], fauna: 'seals' },
  // a snowy Christmas course: green fairways and greens, snow in the rough, snowdrifts for bunkers, frozen ponds
  winter:   { amp: 1.3, trees: 0.75, rough: '#dbe6ea', fairway: '#7fbf5e', fringe: '#88c766', green: '#8fd468', sand: '#c9dcea', tee: '#88c766', deep: '#eef3f6', water: '#2d6aa0', sky: ['#a9cbe8', '#eef4f8'], hills: '#dfe8ee', gorse: false, snow: true,
              tuft: '#eef3f6', nativeCol: '#f3f6f9', pine: '#24513f', leaf: '#4f7a62', bush: ['#e9eff2', '#dfe8ec', '#d3dfe5'], farLeaf: '#557d68', bounce: '#e8445a', mini: { native: [236, 242, 246], ice: [206, 232, 244] } },
  // themed courses
  jurassic: { amp: 1.9, trees: 1.05, rough: '#4f9a3a', fairway: '#78c84a', fringe: '#82cf55', green: '#8fdc5c', sand: '#e8d39a', tee: '#82cf55', deep: '#3c7a2c', water: '#2a8aa8', sky: ['#9fd0f5', '#e8f4fb'], hills: '#5d8a4a', gorse: false,
              tuft: '#5aa842', nativeCol: '#6f9c44', pine: '#2d5e36', leaf: '#3f8a3a', farLeaf: '#3d7a38', bush: ['#3f8a35', '#4a9a3a', '#357a30'], mini: { native: [100, 150, 70] }, bounce: '#ff8a3a', life: 'jurassic' },
  pirate:   { kinds: [['palm', 0.8], ['canopy', 0.2]], farPalm: 0.5, shrub: 'hibiscus', amp: 1.0, trees: 0.25, rough: '#7cb04a', fairway: '#8fd35a', fringe: '#96d862', green: '#9ce266', sand: '#f6e7b8', tee: '#96d862', deep: '#6a9a40', water: '#1fa9c4', sky: ['#8ccaf2', '#e6f3fb'], hills: '#7a9a5a', gorse: false,
              leaf: '#3f9a3a', farLeaf: '#3f8a3a', bounce: '#ffb020', life: 'pirate' },
  haunted:  { amp: 1.6, trees: 0.7, rough: '#3d6a30', fairway: '#5a9442', fringe: '#62a048', green: '#6aac4e', sand: '#8a8070', tee: '#6a8050', deep: '#3a4232', water: '#1c2430', sky: ['#3a2a5a', '#c98a6a'], hills: '#3a3a4a', gorse: false,
              tuft: '#55643e', nativeCol: '#5f6046', pine: '#232f28', leaf: '#33352c', farLeaf: '#2e3230', bush: ['#3a4030', '#33382c', '#2e3428'], mini: { native: [90, 92, 70] }, bounce: '#a878ff', life: 'haunted' },
  mars:     { amp: 1.5, trees: 0, rough: '#b65a32', fairway: '#c97a4a', fringe: '#5fb07a', green: '#6fbf7a', sand: '#e0a070', tee: '#9a6a52', deep: '#9a4a2a', water: '#3a6a8a', sky: ['#c98a5a', '#e8b88a'], hills: '#a85a38', gorse: false,
              tuft: '#a8563a', nativeCol: '#9a4a2a', bush: ['#8a4a2e', '#9a5232', '#7a4028'], mini: { native: [154, 74, 42] }, bounce: '#46d6c4', life: 'mars', noGrass: true },
  storm:    { amp: 1.4, trees: 0.8, rough: '#5f8a45', fairway: '#78a85a', fringe: '#7fae5f', green: '#84b864', sand: '#c9b98a', tee: '#7fae5f', deep: '#4a6a3a', water: '#3a5a6a', sky: ['#4a5560', '#9aa4a8'], hills: '#5a6a5a', gorse: false,
              leaf: '#4a7a3a', pine: '#2c5038', farLeaf: '#466e38', bounce: '#3a9aff', life: 'storm' },
  // the west coast of Cape Breton: golden fescue, spruce and fir bent by the wind, sea cliffs of grey and red rock over the Gulf
  capebreton: { amp: 1.6, trees: 0.7, rough: '#93a552', fairway: '#7cc04a', fringe: '#86c656', green: '#8fd85c', sand: '#e9d8a8', tee: '#86c656', deep: '#6a7a3c', water: '#23688f', sky: ['#7fb8e8', '#e4eef4'], hills: '#4f7048', gorse: false,
              pine: '#2f5844', leaf: '#5d8f3e', farLeaf: '#2f5a3e', kinds: [['spruce', 0.68], ['birch', 0.22], ['pine', 0.1]], treeH: 0.95, lean: 0.3, rocks: 2.2, shrub: 'rose', flowers: ['#e86a9a', '#f4a6c4', '#8a6ad8', '#ffffff'], fauna: 'capebreton', rock: '#7f6b60', tuft: '#b4ae62', windswept: 0.5, bareRock: 0.35, heave: 0.9, outcrops: 6, whitecaps: 1,
              cliffs: { strata: ['#7d685c', '#7a7672', '#8c6c5c', '#686460', '#908070', '#5d5955'], band: 1.7, ledge: '#7a9446', wet: '#33312f', stacks: 0.34, crest: 3.5, ledges: [{ at: 0.28, out: 1.6 }, { at: 0.55, out: 2.2 }, { at: 0.8, out: 1.4 }] }, nativeCol: '#c6b66c', mini: { native: [196, 184, 112] } },
  // the Annapolis Valley on the Bay of Fundy: orchard and vineyard country under North Mountain, red sandstone cliffs at
  // Blomidon, and the biggest tides in the world, leaving wide red mud flats at low water (tideK, mud)
  fundy:    { amp: 1.4, trees: 0.8, rough: '#5f9a3c', fairway: '#84c94e', fringe: '#8ccf5a', green: '#96e060', sand: '#ead9a6', tee: '#8ccf5a', deep: '#4a7f30', water: '#5b7f86', sky: ['#98c8ee', '#eaf3f8'], hills: '#5d8a52', gorse: false,
              kinds: [['maple', 0.3], ['oak', 0.2], ['whitepine', 0.2], ['birch', 0.15], ['spruce', 0.15]], leaf: '#5f9a40', fauna: 'woods', shrub: 'rose', flowers: ['#f6c6d8', '#ffffff', '#e86a9a', '#ffe25a'],
              tideK: 7, mud: '#5c4239', rock: '#8e4a3a', tuft: '#a8a85e', nativeCol: '#c2b06a', mini: { native: [194, 176, 106] },
              cliffs: { strata: ['#9c4b37', '#ab5c43', '#8a3e2f', '#b56c4f', '#7c3b2d', '#a45642'], band: 1.5, ledge: '#7a9a46', wet: '#4a2a24', stacks: 0.2, crest: 3.0, ledges: [{ at: 0.3, out: 1.4 }, { at: 0.6, out: 2.0 }] } },
  // tropical islands. Hawaii: bright fairways cut through black lava rock, coconut palms and monkeypods, green ridges behind
  hawaii:   { width: 40, amp: 1.5, trees: 0.5, rough: '#4f9e3a', fairway: '#6fcf4a', fringe: '#7ad458', green: '#86e062', sand: '#e8dcb8', tee: '#7ad458', deep: '#3f7a2e', water: '#1f74b8', sky: ['#7fc4f2', '#e6f4fb'], hills: '#3f7a48', gorse: false,
              kinds: [['palm', 0.55], ['canopy', 0.3], ['jungle', 0.15]], leaf: '#4f9a3a', farPalm: 0.45, jungle: '#3f8f34', shrub: 'hibiscus', bush: ['#ffffff', '#f2f2f2', '#e4e4e4'], flowers: ['#ff4a5a', '#ff9ad0', '#ffb43a', '#ffffff'], fauna: 'hawaii', lavaOut: true, lava: '#1f1e21', rock: '#2e2b2c', tuft: '#5aa842' },
  // Fiji's Coral Coast: white sand, a turquoise lagoon inside the reef, palms leaning over the beach
  fiji:     { amp: 1.2, trees: 0.45, rough: '#5aa83e', fairway: '#74d04c', fringe: '#7ed656', green: '#88e266', sand: '#f6eed6', tee: '#7ed656', deep: '#468a32', water: '#1fb4c0', sky: ['#7cc8f4', '#e4f6fb'], hills: '#4f8a54', gorse: false,
              kinds: [['palm', 0.75], ['canopy', 0.1], ['jungle', 0.15]], leaf: '#4f9a3a', farPalm: 0.6, jungle: '#3f8f34', shrub: 'hibiscus', bush: ['#ffffff', '#f2f2f2', '#e4e4e4'], flowers: ['#ff4a5a', '#ff9ad0', '#ffd23a', '#ffffff'], fauna: 'tropical', rock: '#8a7a68', tuft: '#62b046' },
  // a hidden cove: jungle, tree ferns, waterfalls down rock walls, shots across the bay
  cove:     { width: 36, walls: { h: 90, at: 18, w: 70 }, amp: 1.9, trees: 1.35, rough: '#3f9a34', fairway: '#6ccb48', fringe: '#76d052', green: '#84de60', sand: '#f0e4c0', tee: '#76d052', deep: '#2f7a28', water: '#1a98a8', sky: ['#82c2ec', '#e2f2f4'], hills: '#2f6a3a', gorse: false,
              kinds: [['palm', 0.28], ['fern', 0.27], ['jungle', 0.37], ['canopy', 0.08]], leaf: '#2f7f2e', farLeaf: '#2a6a30', farPalm: 0.35, jungle: '#2f7f2e', under: 2.0, bands: 1.6, shrub: 'jungle', bush: ['#ffffff', '#f2f2f2', '#e4e4e4'], flowers: ['#ff4a5a', '#ff9ad0', '#ffb43a', '#ffffff'], fauna: 'tropical', rock: '#4a6a40', tuft: '#4aa03a' },
  autumn:   { amp: 1.7, trees: 1.0, rough: '#6a8c3c', fairway: '#86bb4f', fringe: '#8cc35a', green: '#93d460', sand: '#ead7a2', tee: '#8cc35a', deep: '#55752f', water: '#3b7fb5', sky: ['#a6cfee', '#f1efe6'], hills: '#7d8f55', gorse: false, fall: true, kinds: [['maple', 0.45], ['oak', 0.2], ['whitepine', 0.15], ['pine', 0.2]], fauna: 'woods' }
};

// Themed obstacles: the shapes the ball hits, in metres, local x right, y up, z forward; spheres [x, y, z, r] and
// boxes [cx, cy, cz, half x, half y, half z]. br is a radius that holds the whole thing (for quick checks).
// render.js draws each kind to match.
export const PROPS = {
  snowman: { br: 1.2, sph: [[0, 0.95, 0, 0.95], [0, 2.2, 0, 0.68], [0, 3.15, 0, 0.48]] },
  cane:    { br: 1.3, sph: [...[0.3, 0.75, 1.2, 1.65, 2.1, 2.55, 3.0, 3.45, 3.9, 4.35, 4.8].map(y => [0, y, 0, 0.26]), [0.4, 5.15, 0, 0.26], [0.85, 5.0, 0, 0.26], [1.0, 4.55, 0, 0.26]] },
  gift:    { br: 1.1, box: [[0, 0.6, 0, 0.7, 0.6, 0.7]] },
  gifts:   { br: 2.4, box: [[-0.9, 0.6, 0.2, 0.7, 0.6, 0.7], [0.8, 0.5, -0.3, 0.55, 0.5, 0.55], [0.1, 0.75, 1.3, 0.6, 0.75, 0.5], [-0.6, 1.55, 0.1, 0.45, 0.35, 0.45]] },
  house:   { br: 4.6, box: [[0, 2, 0, 3, 2, 2.5], [0, 4.6, 0, 3.2, 0.8, 2.8]] },
  wall:    { br: 4.2, box: [[0, 0.75, 0, 4, 0.75, 0.6]] },
  sleigh:  { br: 2.4, box: [[0, 0.8, 0, 1.1, 0.8, 2.0]] },
  // dinosaur valley: a long-necked dinosaur (body, legs, neck, head, tail), a giant rib cage arching over the fairway
  // (the ball can fly through between the ribs or over the top), eggs in a nest
  dino:    { br: 10, sph: [[0, 4.6, 0, 2.6], [0, 4.4, 2.2, 2.2], [0, 4.4, -2.2, 2.2], [0, 6.6, -4.0, 0.8], [0, 8.4, -5.0, 0.7], [0, 10.2, -5.8, 0.65], [0, 11.4, -6.6, 0.75], [0, 4.0, 5.0, 1.0], [0, 3.2, 7.2, 0.7], [0, 2.4, 9.0, 0.45],
             [1.3, 1.2, -1.8, 0.6], [-1.3, 1.2, -1.8, 0.6], [1.3, 1.2, 1.8, 0.6], [-1.3, 1.2, 1.8, 0.6], [1.3, 2.6, -1.8, 0.65], [-1.3, 2.6, -1.8, 0.65], [1.3, 2.6, 1.8, 0.65], [-1.3, 2.6, 1.8, 0.65]] },
  ribs:    { br: 11, sph: [-6, -3, 0, 3, 6].flatMap(z => [0, 0.35, 0.7, 1.05, 1.4, 1.75, 2.1, 2.45, 2.8].map(a => [Math.cos(a) * 7.5, 0.4 + Math.sin(a) * 8.5, z, 0.45])).concat([-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map(z => [0, 8.9, z, 0.6])) },
  eggs:    { br: 1.6, sph: [[0.5, 0.55, 0, 0.55], [-0.5, 0.55, 0.2, 0.55], [0, 0.55, -0.6, 0.55]] },
  volcano: { br: 0, deco: true },
  // pirate cove: a wrecked ship, cannons, a treasure chest, palms, the kraken's arms out of the water
  ship:    { br: 9.5, box: [[0, 1.65, -0.3, 2.65, 1.65, 7.8], [0, 4.1, -5.9, 2.2, 0.55, 1.9], [0, 4.3, 5.9, 2.3, 0.75, 1.7]], sph: [[0, 4.5, 0, 0.3], [0, 6.5, 0, 0.3], [0, 8.5, 0, 0.28], [0, 10.5, 0, 0.26], [0, 4.5, -4.4, 0.3], [0, 5.8, -4.4, 0.28], [0.35, 4.5, 4.9, 0.28], [0.55, 6.5, 5.05, 0.26], [0.7, 8.5, 5.2, 0.24]] },
  cannon:  { br: 1.9, box: [[0, 0.55, 0, 0.72, 0.55, 1.0]], sph: [[0, 1.0, -0.9, 0.34], [0, 1.08, -1.45, 0.3]] },
  chest:   { br: 1.1, box: [[0, 0.5, 0, 0.8, 0.5, 0.55]] },
  palm:    { br: 1.0, sph: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.4].map((y, i) => [i * 0.12, y, 0, 0.32]) },
  kraken:  { br: 0, deco: true },
  // tropical: a waterfall down a jungle cliff (scenery, placed out of play)
  waterfall: { br: 10, deco: true },
  // the town behind a links' last green (scenery, out of play)
  town: { br: 0, deco: true },
  seawall: { br: 6.2, box: [[0, 0.8, 0, 6.1, 0.8, 0.65]] },
  lighthouse: { br: 0, deco: true }, boat: { br: 0, deco: true }, ruin: { br: 0, deco: true }, lofts: { br: 0, deco: true }, driftwood: { br: 5, box: [[0, 0.5, 0, 5.5, 0.5, 2.5]] }, pier: { br: 0, deco: true },
  // haunted hills: crooked dead trees, gravestones, an iron fence, pumpkins
  deadtree: { br: 1.2, sph: [[0, 1, 0, 0.55], [0.15, 2.2, 0, 0.48], [0.35, 3.4, 0, 0.42], [0.6, 4.5, 0, 0.36], [0.9, 5.5, 0, 0.3]] },
  grave:   { br: 0.9, box: [[0, 0.65, 0, 0.45, 0.65, 0.14]] },
  graves:  { br: 4.0, box: [[-2.4, 0.6, 0, 0.4, 0.6, 0.14], [-0.8, 0.75, 0.4, 0.42, 0.75, 0.14], [0.9, 0.55, -0.3, 0.38, 0.55, 0.14], [2.5, 0.7, 0.2, 0.42, 0.7, 0.14]] },
  pumpkin: { br: 0.8, sph: [[0, 0.5, 0, 0.62]] },
  fence:   { br: 5.2, box: [[0, 0.75, 0, 5, 0.75, 0.08]] },
  // Mars base: a rocket, habitat domes, a rover, a dish, crater rims
  rocket:  { br: 4.6, sph: [1.2, 3.2, 5.2, 7.2, 9.2, 11.2, 13.2, 15.0].map(y => [0, y, 0, 1.15]), box: [[0, 1.6, 0, 2.2, 1.5, 0.25], [0, 1.6, 0, 0.25, 1.5, 2.2], [0, 0.15, 0, 3.4, 0.15, 3.4], [3.6, 7.6, 0, 0.7, 7.6, 0.7], [1.9, 11.0, 0, 1.3, 0.1, 0.35]] },
  dome:    { br: 6.5, sph: [[0, -1.5, 0, 6.2]] },
  rover:   { br: 2.4, box: [[0, 0.95, 0, 1.45, 0.65, 1.7], [0.5, 2.3, -1.0, 0.3, 0.8, 0.2]] },
  dish:    { br: 1.4, sph: [[0, 1.2, 0, 0.3], [0, 2.6, 0, 1.2]] },
  // wild weather: hay bales and a bent windsock pole
  hay:     { br: 1.2, box: [[0, 0.65, 0, 0.75, 0.65, 0.9]] },
  hays:    { br: 3.2, box: [[-1.2, 0.65, 0, 0.75, 0.65, 0.9], [0.6, 0.65, 0.3, 0.75, 0.65, 0.9], [-0.3, 1.95, 0.1, 0.75, 0.65, 0.9]] },
  windsock: { br: 0.6, sph: [0.5, 1.5, 2.5, 3.5, 4.5].map(y => [0, y, 0, 0.15]) }
};

// Turn a hole description into a centreline in map units.
// legs: [[yards along the hole, turn in degrees (+ right)], ...]. A gentle turn is a kink in the line. A sharp one
// (38 degrees or more) bends round an arc instead, centred on its yardage, so a real dogleg flows round its corner the
// way a mown fairway does. Yardages count along the line, arcs included, so hazards placed "at" a yardage stay put.
const SHARP = 38, BEND_R = 42;
function centreline(spec) {
  const total = spec.yd * YD;
  const pts = [[0, 0]];
  let h = 0, x = 0, d = 0, done = 0;
  const go = L => { x += Math.sin(h) * L; d += Math.cos(h) * L; done += L; pts.push([x, d]); };
  for (const [atYd, turn] of (spec.legs || [])) {
    const at = Math.min(atYd * YD, total - 20);
    const th = turn * Math.PI / 180;
    if (Math.abs(turn) < SHARP) {
      const L = at - done; if (L <= 0) continue;
      go(L); h += th; continue;
    }
    // a sharp dogleg: an arc whose middle sits at the yardage given
    const arc = BEND_R * Math.abs(th), a0 = at - arc / 2;
    if (a0 - done < 10) continue;
    go(a0 - done);
    const n = Math.max(4, Math.ceil(Math.abs(turn) / 8)), step = arc / n;
    for (let k = 0; k < n; k++) { h += th / n / 2; go(step); h += th / n / 2; }
  }
  const L = total - done;
  if (L > 0) go(L);
  return pts;
}

// Point and heading at a distance along a polyline
// a point s along the line of play, carried on straight past either end (for water that starts behind the tee)
function alongFree(line, s) {
  let acc = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ad] = line[i], [bx, bd] = line[i + 1], L = Math.hypot(bx - ax, bd - ad);
    if (acc + L >= s || i === line.length - 2) { const k = L ? (s - acc) / L : 0; return { x: ax + (bx - ax) * k, d: ad + (bd - ad) * k, hx: (bx - ax) / (L || 1), hd: (bd - ad) / (L || 1) }; }
    acc += L;
  }
  return { x: 0, d: 0, hx: 0, hd: 1 };
}
function along(line, s) {
  let acc = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ad] = line[i], [bx, bd] = line[i + 1];
    const L = Math.hypot(bx - ax, bd - ad);
    if (acc + L >= s || i === line.length - 2) {
      const k = L ? Math.max(0, Math.min(1.5, (s - acc) / L)) : 0;
      const hx = (bx - ax) / (L || 1), hd = (bd - ad) / (L || 1);
      return { x: ax + (bx - ax) * k, d: ad + (bd - ad) * k, hx, hd };
    }
    acc += L;
  }
  return { x: line[0][0], d: line[0][1], hx: 0, hd: 1 };
}
// Nearest point on a polyline: distance along it (s) and signed sideways offset (l, + = right)
function project(line, px, pd) {
  let best = { dist: Infinity, s: 0, l: 0 }, acc = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ad] = line[i], [bx, bd] = line[i + 1];
    const vx = bx - ax, vd = bd - ad, L2 = vx * vx + vd * vd, L = Math.sqrt(L2) || 1;
    let t = L2 ? ((px - ax) * vx + (pd - ad) * vd) / L2 : 0;
    const first = i === 0, last = i === line.length - 2;
    const tc = Math.max(first ? -10 : 0, Math.min(last ? 10 : 1, t));
    const qx = ax + vx * tc, qd = ad + vd * tc;
    const dist = Math.hypot(px - qx, pd - qd);
    if (dist < best.dist) {
      const l = ((px - ax) * vd - (pd - ad) * vx) / L;   // cross product: + right of travel
      best = { dist, s: acc + tc * L, l };
    }
    acc += L;
  }
  return best;
}
function polyDist(line, px, pd) {
  let m = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ad] = line[i], [bx, bd] = line[i + 1];
    const vx = bx - ax, vd = bd - ad, L2 = vx * vx + vd * vd;
    const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pd - ad) * vd) / L2)) : 0;
    m = Math.min(m, Math.hypot(px - ax - vx * t, pd - ad - vd * t));
  }
  return m;
}
function ellipseK(px, pd, e) {
  const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0);
  const dx = px - e.x, dd = pd - e.d;
  const u = dx * c - dd * s, v = dx * s + dd * c;
  return Math.sqrt((u / e.rx) ** 2 + (v / e.rd) ** 2);
}
// A pond's own outline. Real ponds aren't ellipses: each gets a shape of its own (a kidney with a bite out of one
// side, a bent bean, a peanut pinched at a narrow neck, a cove with a few inlets, or an egg), with an uneven bank on
// top. The shape is a radius at each angle round the pond, in the pond's own stretched frame, scaled so the pond
// keeps its area. pondK is ellipseK for a shaped pond: under 1 inside the water.
const angD = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function pondR(w, a) {
  const S = w.sh; if (!S) return 1;
  let r = 1;
  for (const [amp, f, ph] of S.terms) r += amp * Math.cos(f * a + ph);
  for (const [ang, dep, wid] of S.bites) { const q = angD(a, ang) / wid; r -= dep * Math.exp(-q * q); }
  r = Math.max(0.35, r) * S.sc;
  if (S.cap) { const n = S.cap.length, f = ((a / (Math.PI * 2)) % 1 + 1) % 1 * n, i = Math.floor(f), t = f - i; r = Math.min(r, S.cap[i % n] * (1 - t) + S.cap[(i + 1) % n] * t); }
  return r;
}
export function pondK(px, pd, w) {
  const c = Math.cos(w.rot || 0), s = Math.sin(w.rot || 0), dx = px - w.x, dd = pd - w.d;
  const u = (dx * c - dd * s) / w.rx, v = (dx * s + dd * c) / w.rd, q = Math.sqrt(u * u + v * v);
  return w.sh ? q / pondR(w, Math.atan2(v, u)) : q;
}
const POND_KINDS = ['kidney', 'bean', 'neck', 'cove', 'egg'];
function shapePond(w, kind, R, toward) {
  const terms = [[0.03, 4, R() * 6.3], [0.022, 6, R() * 6.3], [0.01, 9, R() * 6.3]], bites = [];
  const long = w.rx >= w.rd ? 0 : Math.PI / 2;   // the long axis, in the pond's own frame
  if (kind === 'kidney') { bites.push([toward, 0.42 + R() * 0.06, 0.5 + R() * 0.12]); terms.push([0.1, 2, -2 * long]); }
  else if (kind === 'bean') { bites.push([toward, 0.3 + R() * 0.06, 0.85]); terms.push([0.16, 1, -(toward + Math.PI)], [0.12, 2, -2 * long]); }
  else if (kind === 'neck') { const sd = R() < 0.5 ? 0.2 : -0.2; bites.push([long + Math.PI / 2 + sd, 0.36, 0.42], [long - Math.PI / 2 + sd, 0.3, 0.42]); terms.push([0.1, 1, -long - (R() < 0.5 ? 0 : Math.PI)], [0.12, 2, -2 * long]); }
  else if (kind === 'cove') { const n = 2 + (R() < 0.5 ? 1 : 0), a0 = R() * 6.3; for (let k = 0; k < n; k++) bites.push([a0 + k * (2.1 + R() * 0.6), 0.18 + R() * 0.08, 0.3 + R() * 0.1]); terms.push([0.1, 1, R() * 6.3]); }
  else { const a0 = toward + Math.PI, sd = R() < 0.5 ? 1 : -1; terms.push([0.24, 1, -a0], [0.1, 2, -2 * a0]); bites.push([a0 + sd * 1.3, 0.2, 0.5]); }   // an egg, drawn out to a point, with one soft inlet
  w.sh = { kind, terms, bites, sc: 1 };
  // keep the area the same as the plain ellipse (the mean of r squared round the pond is 1)
  let m = 0; for (let k = 0; k < 90; k++) { const r = pondR(w, k / 90 * Math.PI * 2); m += r * r; }
  w.sh.sc = 1 / Math.sqrt(m / 90);
}

function subLine(line, s0, s1) {
  const out = [];
  const a = along(line, s0); out.push([a.x, a.d]);
  let acc = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const L = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    acc += L;
    if (acc > s0 && acc < s1 && i < line.length - 2) out.push(line[i + 1]);
  }
  const b = along(line, s1); out.push([b.x, b.d]);
  return out;
}

export function buildHole(spec, styleName, holeNo, seed) {
  const st = STYLES[styleName] || STYLES.parkland;
  const R = rng(seed || (holeNo * 7919 + spec.yd));
  const line = centreline(spec);
  const total = spec.yd * YD;
  const end = along(line, total);
  const g = Object.assign({ r: 13, shape: 1.15, rot: 0, tilt: [0.008, -0.006] }, spec.green || {});
  const gHead = Math.atan2(end.hx, end.hd);
  // shape is depth over width: under 1 is shallow and wide (Augusta 12), over 1 long and narrow
  const green = { x: end.x, d: end.d, rx: g.r, rd: g.r * g.shape, rot: gHead + (g.rot || 0), tiltX: g.tilt[0], tiltD: g.tilt[1], hx: end.hx, hd: end.hd };
  // pin: a little off the centre unless given
  const pinOff = spec.pin || [(R() - 0.5) * green.rx * 0.9, (R() - 0.5) * green.rd * 0.9];
  // keep the cup off the slope of a tier, the crest of a ridge and the falling front
  if (!spec.pin) {
    if (g.tier && Math.abs(pinOff[1] - g.tier[0]) < 2.6) pinOff[1] = g.tier[0] + (pinOff[1] >= g.tier[0] ? 2.8 : -2.8);
    if (g.ridge) pinOff[0] = g.ridge[0] + (pinOff[0] >= g.ridge[0] ? 0.4 : -0.4);   // on the crest, so putts break away both ways
    if (g.ff) pinOff[1] = Math.max(pinOff[1], -green.rd * 0.35);
    pinOff[1] = Math.max(-green.rd * 0.8, Math.min(green.rd * 0.8, pinOff[1])); pinOff[0] = Math.max(-green.rx * 0.8, Math.min(green.rx * 0.8, pinOff[0]));
  }
  const pin = { x: green.x + pinOff[0] * Math.cos(gHead) + pinOff[1] * Math.sin(gHead), d: green.d - pinOff[0] * Math.sin(gHead) + pinOff[1] * Math.cos(gHead) };
  // and well inside the green's edge, where it blends into the collar
  if (!spec.pin) for (let k = 0; k < 12 && ellipseK(pin.x, pin.d, green) > 0.62; k++) { pin.x = green.x + (pin.x - green.x) * 0.88; pin.d = green.d + (pin.d - green.d) * 0.88; }
  if (!spec.pin && g.ridge) { const dx = pin.x - green.x, dd = pin.d - green.d, v = dx * Math.sin(gHead) + dd * Math.cos(gHead), u = g.ridge[0] + (dx * Math.cos(gHead) - dd * Math.sin(gHead) >= g.ridge[0] ? 0.3 : -0.3); pin.x = green.x + u * Math.cos(gHead) + v * Math.sin(gHead); pin.d = green.d - u * Math.sin(gHead) + v * Math.cos(gHead); }
  // fairways: wide and flowing, like the better courses (40 to 50 yards in the landing areas)
  const fw = spec.fw ? Math.max(30, spec.fw * 1.15) : (spec.par === 3 ? 0 : 40);
  const fwStartYd = spec.fwStart != null ? Math.min(spec.fwStart, 70) : (spec.par === 3 ? spec.yd - 30 : Math.min(55, spec.yd * 0.15));
  const fwEnd = total - green.rd * 0.6;
  const fairway = fw ? subLine(line, fwStartYd * YD, fwEnd) : subLine(line, Math.max(0, total - 32), fwEnd);
  const fwW = fw || 20;
  const fph = (holeNo * 1.7 + spec.yd * 0.013) % 6.28;
  const fwS0 = fw ? fwStartYd * YD : Math.max(0, total - 32);
  // half width along the hole: it breathes in and out, starts narrow and opens toward the landing area
  // (on every course but the two challenges, the fairway starts as a narrow rounded nose that swells out over about
  // 45 m, and each side wanders on its own, so it never reads as a mown rectangle with tight corners)
  const fwV = !!spec._teeVar;
  const fwHalf = sAt => {
    const ramp = fwV ? (k => 0.32 + 0.68 * k * k * (3 - 2 * k))(Math.max(0, Math.min(1, (sAt - fwS0) / 45))) : Math.max(0.6, Math.min(1, 0.6 + 0.4 * (sAt - fwS0) / 35));
    const w = fwW / 2 * (1 + 0.12 * Math.sin(sAt / 41 + fph) + 0.06 * Math.sin(sAt / 17 + fph * 2.3)) * ramp;
    // a par 3's apron is a tongue that widens into the front of the green, never a box wider than the green (it
    // read as a hard bright block from the tee). The two challenge courses keep theirs, so they play as before
    if (spec.par === 3 && spec._teeVar && green) { const u = Math.max(0, Math.min(1, (sAt - fwS0) / Math.max(1, fwEnd - fwS0))); return Math.min(w, Math.min(green.rx, green.rd) * (0.35 + 0.5 * u * u * (3 - 2 * u))); }
    return w;
  };
  // how far a point is inside the fairway's edge (+ = inside), with rounded ends
  const fwSide = (sAt, side) => fwHalf(sAt) * (fwV ? 1 + 0.1 * Math.sin(sAt / 13 + fph * 1.9 + side * 1.7) + 0.06 * Math.sin(sAt / 6.5 + side * 2.9 + fph) : 1);
  const fwInside = (p) => {
    const sc = Math.max(fwS0, Math.min(fwEnd, p.s)), hw = fwSide(sc, p.l < 0 ? -1 : 1);
    const ds = Math.max(0, fwS0 - p.s, p.s - fwEnd);
    if (!ds) return hw - Math.abs(p.l);
    return hw - Math.hypot(ds * (fwV ? 1.25 : 1.6), Math.abs(p.l));
  };
  const corridor = (spec.width || st.width || 58) + fwW / 2;   // a style can bring its out-of-bounds edge in (lava close on both sides)     // how far either side play stays in bounds
  const elev = spec.elev || 0;
  // each hole's own tee: a size, a shape (a long box or a near-oval), a slight turn off the line, and how high it stands
  // above the ground round it (a striped pad the same on every hole filled the bottom of every tee view)
  const TB = spec._teeVar && !spec.perch ? (() => {
    const r = k => { const v = Math.sin(holeNo * 12.9898 + spec.yd * 0.0137 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    // a framed hole's tee is a small mown patch round the ball (a long striped pad filled the bottom of every view)
    const hw = spec.frame ? 1.5 + 0.9 * r(1) : 2.6 + 2.2 * r(1), hd = spec.frame ? 1.5 + 0.6 * r(2) : 3.4 + 2.6 * r(2);
    return { hw, hd, yaw: (r(3) - 0.5) * 0.42, lift: (0.25 + 0.75 * r(4)) * (spec.teeUp ? (spec.frame ? 0.12 : 0.4) : spec.frame ? 0.35 : 1), rr: (r(5) > 0.6 ? 0.95 : 0.45) * Math.min(hw, hd), cd: spec.frame ? 0.3 : -1 };
  })() : null;
  const teeSdf = TB ? (x, d) => {
    const c = Math.cos(TB.yaw), sn = Math.sin(TB.yaw), u = x * c - (d - TB.cd) * sn, v = x * sn + (d - TB.cd) * c;
    const qx = Math.abs(u) - (TB.hw - TB.rr), qv = Math.abs(v) - (TB.hd - TB.rr);
    return Math.hypot(Math.max(qx, 0), Math.max(qv, 0)) + Math.min(Math.max(qx, qv), 0) - TB.rr;
  } : null;

  // hazards in map units
  const bunkers = [], ponds = [], sides = [], creeks = [], trees = [], hollows = [], paths = [], bars = [];
  const at = (a, side) => { const p = along(line, a * YD); return { x: p.x + p.hd * side, d: p.d - p.hx * side, hx: p.hx, hd: p.hd }; };
  // themed obstacles (snowmen, candy canes, presents...): solid, the ball bounces off them like a rock
  const props = [], twisters = [], pads = [], moose = [], lavas = [], stands = [];
  // the inside of a dogleg's corner: the centre of a hazard of radius r whose edge is `out` metres (centre) from the
  // fairway on both legs, on the line that halves the corner
  function cornerAt(k, out, r) {
    const legs = spec.legs || []; if (!legs[k]) return null;
    const [atYd, turn] = legs[k], s0 = Math.min(atYd * YD, total - 20);
    const a = along(line, Math.max(0, s0 - 30)), b = along(line, Math.min(total, s0 + 30)), m = along(line, s0);
    let ix = b.hx - a.hx, id = b.hd - a.hd; const L = Math.hypot(ix, id); if (L < 1e-3) return null; ix /= L; id /= L;
    const half = Math.abs(turn) * Math.PI / 360, D = (fwW / 2 + out) / Math.max(0.35, Math.cos(half)) + (Math.abs(turn) >= SHARP ? -BEND_R * (1 / Math.cos(half) - 1) * 0.6 : 0);
    return { x: m.x + ix * Math.max(fwW / 2 + r * 0.6, D), d: m.d + id * Math.max(fwW / 2 + r * 0.6, D), rot: Math.atan2(m.hx, m.hd) };
  }
  const GPOS = { L: -Math.PI / 2, R: Math.PI / 2, F: Math.PI, B: 0, FL: -2.4, FR: 2.4, BL: -0.8, BR: 0.8 };
  function putProp(kind, x, d, rot, sc, z = {}) {
    if (kind === 'xtree') { trees.push({ x, d, h: 20 * sc, r: 5.5 * sc, kind: 'pine', special: true, tint: 0.4, deco: 'xmas' }); return; }
    const sh = PROPS[kind]; if (!sh) return;
    // roll and pitch tilt it (a wreck heeled over on the shore), lift raises or sinks it (half under water)
    props.push({ kind, x, d, rot, s: sc, br: sh.br * sc, roll: (z.roll || 0) * Math.PI / 180, pitch: (z.pitch || 0) * Math.PI / 180, lift: z.lift || 0 , fall: z.fall });
  }
  function addProps(z) {
    const sc = z.s || 1;
    if (z.green) {     // beside the green, a gap beyond its edge
      const ang = GPOS[z.pos] ?? 0, sa = Math.sin(ang), ca = Math.cos(ang);
      const edge = 1 / Math.hypot(sa / green.rx, ca / green.rd), dist = edge + (z.gap != null ? z.gap : 6) + (PROPS[z.kind] ? PROPS[z.kind].br * sc : 4);
      const gc = Math.cos(green.rot), gs = Math.sin(green.rot), ox = sa * dist, od = ca * dist;
      putProp(z.kind, green.x + ox * gc + od * gs, green.d - ox * gs + od * gc, green.rot + (z.rot || 0), sc, z);
      return;
    }
    if (z.t === 'prop') { const p = at(z.at, z.side || 0); putProp(z.kind, p.x, p.d, Math.atan2(p.hx, p.hd) + (z.rot || 0), sc, z); return; }
    // a row along the hole, on one side or both
    const sidesList = z.side === 'L' ? [-1] : z.side === 'R' ? [1] : [-1, 1];
    for (let a = z.from; a <= z.to + 0.01; a += z.every || 30) for (const sd of sidesList) {
      const off = (z.off != null ? z.off : fwW / 2 + 4) * sd, p = at(a, off);
      putProp(z.kind, p.x, p.d, Math.atan2(p.hx, p.hd) + (z.rot || 0) + (sd < 0 ? Math.PI : 0), sc);
    }
  }
  for (const z of spec.hz || []) {
    if (z.t === 'bunker' || z.t === 'pot') { const p = at(z.at, z.side || 0); bunkers.push({ x: p.x, d: p.d, r: z.r || (z.t === 'pot' ? 3 : 7), deep: z.t === 'pot' ? 0.9 : 0.45 }); }
    else if (z.t === 'gbunker') {   // bunker beside the green: side -1 left, 1 right, 0 front, 2 back
      const ang = { L: -Math.PI / 2, R: Math.PI / 2, F: Math.PI, B: 0, FL: -2.4, FR: 2.4, BL: -0.8, BR: 0.8 }[z.pos] ?? 0;
      // sit it just outside the green's real edge in that direction (a strip of collar between), in the green's own frame
      const rr = z.r || 6, sa = Math.sin(ang), ca = Math.cos(ang);
      const edge = 1 / Math.hypot(sa / green.rx, ca / green.rd), dist = edge + rr + 1.0;
      const ox = sa * dist, od = ca * dist, gc = Math.cos(green.rot), gs = Math.sin(green.rot);
      bunkers.push({ x: green.x + ox * gc + od * gs, d: green.d - ox * gs + od * gc, r: rr, deep: 0.55, gb: true });
    }
    else if (z.t === 'pond') { const p = at(z.at, z.side || 0); ponds.push({ x: p.x, d: p.d, rx: z.rx || 20, rd: z.rd || 15, rot: (z.rot || 0) + Math.atan2(p.hx, p.hd), ice: !!z.ice }); }
    else if (z.t === 'prop' || z.t === 'props') addProps(z);
    else if (z.t === 'twister') { const p = at(z.at, z.side || 0); twisters.push({ x: p.x, d: p.d, r: z.r || 7, h: z.h || 45 }); }
    // launch pads: a ball that comes to rest in one is fired toward the green (a cannon, a geyser, a rocket...)
    else if (z.t === 'pad') { const p = at(z.at, z.side || 0); const r = z.r || 8; pads.push({ x: p.x, d: p.d, r, kind: z.kind || 'cannon', tx: green.x, td: green.d }); hollows.push({ x: p.x, d: p.d, r: r + 4, h: -0.7 }); }
    // springy ground: the ball bounces high off it
    else if (z.t === 'bounce') { const p = at(z.at, z.side || 0); ponds.push({ x: p.x, d: p.d, rx: z.r || 8, rd: (z.r || 8) * (z.long || 1), rot: Math.atan2(p.hx, p.hd), bounce: true }); }
    // a moose that wanders across the fairway now and then: solid, slow and never hurt
    else if (z.t === 'moose') { const p = at(z.at, 0); moose.push({ x: p.x, d: p.d, hx: p.hx, hd: p.hd, span: z.span || (fwW / 2 + 9), speed: z.speed || 1.5, rest: z.rest || 35, ph: z.ph || 0 }); }
    else if (z.t === 'quick') { const p = at(z.at, z.side || 0); ponds.push({ x: p.x, d: p.d, rx: z.r || 7, rd: (z.r || 7) * 0.8, rot: Math.atan2(p.hx, p.hd), quick: true }); }
    // a sand bar across a bay (Andrew, Dec 29): points in metres from the tee ([x right, d out]); bared at low tide,
    // when it plays as sand, and just under the water otherwise
    else if (z.t === 'bar') { bars.push({ line: z.xy.map(([x, d]) => [x, d]), w: z.w || 12, low: z.low != null ? z.low : 0.25 }); }
    else if (z.t === 'island') { ponds.push({ x: green.x, d: green.d, rx: green.rx + (z.m || 14), rd: green.rd + (z.m || 14), rot: green.rot, island: true, beach: z.beach || 0 }); }
    else if (z.t === 'creek') { const p = at(z.at, 0); const a = (z.angle || 0) * Math.PI / 180; const nx = p.hd * Math.cos(a) - p.hx * Math.sin(a), nd = -p.hx * Math.cos(a) - p.hd * Math.sin(a); const len = z.len || 90; const A1 = z.wig != null ? z.wig : Math.min((z.w || 5) * 0.9, 4), A2 = Math.min(2.2, A1 * 0.6); const cl = []; for (let k = 0; k <= 12; k++) { const u = -1 + 2 * k / 12, m = A1 * Math.sin(u * 4.2 + z.at * 0.07) + A2 * Math.sin(u * 9.1 + 1.3); cl.push([p.x + nx * len * u + p.hx * m, p.d + nd * len * u + p.hd * m]); } creeks.push({ line: cl, w: z.w || 5, bridge: !!z.bridge }); }
    else if (z.t === 'water' || z.t === 'ocean' || z.t === 'ob' || z.t === 'trees' || (z.t === 'lava' && z.side && z.at == null)) sides.push({ kind: z.t, side: z.side === 'L' ? -1 : 1, s0: (z.from || 0) * YD, s1: (z.to != null ? z.to : spec.yd + (z.t === 'ocean' ? 70 : 30)) * YD, off: z.off != null ? z.off : fwW / 2 + 6, w: z.w, cliff: z.cliff || 0, beach: z.beach || 0, drop: z.drop || 0, shape: z.shape != null ? z.shape : 1, arch: z.arch != null ? z.arch * YD : null, stacks: z.stacks ? z.stacks.map(v => v * YD) : null, offTee: z.offTee != null ? z.offTee : null });
    // black lava rock (Hawaii): a field of it at a spot, or (above) a band of it along one side. A ball that lands in it is lost: one stroke and a drop
    else if (z.t === 'lava') { const p = at(z.at, z.side || 0); lavas.push({ x: p.x, d: p.d, rx: z.rx || 18, rd: z.rd || 14, rot: (z.rot || 0) + Math.atan2(p.hx, p.hd) }); }
    // a stand of tall pines (Eagle Crest 18): a clump that a shot can go over, round or not at all
    else if (z.t === 'stand') { const p = at(z.at, z.side || 0); stands.push({ x: p.x, d: p.d, r: z.r || 12, h: z.h || 22, kind: z.kind || tallKind(st), gap: z.gap || 6.5, isle: !!z.isle }); }
    // a hazard tucked into the inside of a dogleg's corner (legs[leg]), the thing a bold line carries:
    // what 'pines' (a stand), 'water' (a pond), 'sand' (a big bunker) or 'trees' + 'water' both
    else if (z.t === 'corner') {
      const r = z.r || (z.what === 'water' || z.what === 'ice' ? 20 : z.what === 'sand' ? 10 : z.what === 'quick' ? 14 : 24), sh = cornerAt(z.leg || 0, (z.gap != null ? z.gap : 3) + r * (z.what === 'pines' || !z.what ? 0.45 : 0.85), r); if (!sh) continue;
      if (z.what === 'water' || z.what === 'ice') ponds.push({ x: sh.x, d: sh.d, rx: r, rd: r * (z.long || 1.25), rot: sh.rot, ice: z.what === 'ice' });
      else if (z.what === 'quick') ponds.push({ x: sh.x, d: sh.d, rx: r, rd: r * (z.long || 1.1), rot: sh.rot, quick: true });
      else if (z.what === 'sand') bunkers.push({ x: sh.x, d: sh.d, r: Math.min(r, 11), deep: 0.45 });
      else if (z.what === 'lava') lavas.push({ x: sh.x, d: sh.d, rx: r, rd: r * (z.long || 1.3), rot: sh.rot });
      else stands.push({ x: sh.x, d: sh.d, r, h: z.h || 20, kind: z.kind || tallKind(st), gap: z.spacing || 6.5 });
    }
    else if (z.t === 'tree') { const p = at(z.at, z.side || 0); trees.push({ x: p.x, d: p.d, h: z.h || 16, r: z.r || 4, kind: z.kind || 'pine', special: true, tint: 0.5 }); }
    else if (z.t === 'hollow' || z.t === 'mound') { const p = z.green ? { x: green.x + (z.side || 0), d: green.d + (z.dd || 0) } : at(z.at, z.side || 0); hollows.push({ x: p.x, d: p.d, r: z.r || 8, h: z.t === 'hollow' ? -(z.depth || 1.2) : (z.h || 1.5) }); }
    else if (z.t === 'path') { const p0 = at(z.from, z.side), p1 = at(z.to, z.side); paths.push({ line: [[p0.x, p0.d], [p1.x, p1.d]], w: z.w || 4 }); }
  }

  // give each pond (and frozen pond) an outline of its own, unless this round keeps the old water (spec._keepWater:
  // a challenge month that started before the change plays to the end as it began). Kinds turn over round the
  // course so neighbouring holes differ, and each is checked against the green, the tee, bunkers and trees: where its
  // bank would push into one of them, the bulges are pulled in until it's clear.
  if (!spec._keepWater) {
    let pk = Math.floor(R() * 5) + (holeNo || 0) * 2;
    for (const w of ponds) {
      if (w.island || w.bounce || w.quick) continue;
      const pr = project(line, w.x, w.d), q = at(Math.max(0, Math.min(total, pr.s)), 0), c = Math.cos(w.rot || 0), sn = Math.sin(w.rot || 0);
      // the side facing the line of play (or the tee, for a pond across the line), in the pond's own frame
      let tx = q.x - w.x, td = q.d - w.d;
      if (pr.dist < Math.min(w.rx, w.rd) * 0.6) { tx = -q.hx; td = -q.hd; }
      const u = (tx * c - td * sn) / w.rx, v = (tx * sn + td * c) / w.rd, toward = Math.atan2(v, u);
      shapePond(w, POND_KINDS[pk++ % 5], R, toward);
      // keep the new bank off the green and its fringe, the tee and bunkers: at each angle round the pond, the bank
      // may reach no further than the plain ellipse did or the first point that would touch one of them, whichever is
      // further (blurred round the pond so the bank bends smoothly where it's held back)
      const inZone = (x, d) => ellipseK(x, d, { x: green.x, d: green.d, rx: green.rx + 4.5, rd: green.rd + 4.5, rot: green.rot }) < 1 || Math.hypot(x, d) < 12
        || bunkers.some(b => Math.hypot(x - b.x, d - b.d) < (b.r || 5) + 2) || trees.some(t => t.special && Math.hypot(x - t.x, d - t.d) < (t.r || 3) + 1);
      const NC = 72, cap = new Float32Array(NC);
      for (let k = 0; k < NC; k++) {
        const a = k / NC * Math.PI * 2; let lim = 1.4;
        for (let r = 0.5; r <= 1.4; r += 0.02) { const uu = Math.cos(a) * w.rx * r, vv = Math.sin(a) * w.rd * r; if (inZone(w.x + uu * c + vv * sn, w.d - uu * sn + vv * c)) { lim = r - 0.02; break; } }
        cap[k] = Math.max(1, lim);   // never pulled inside the old ellipse, so carries and hazards stay as they were
      }
      const cap2 = new Float32Array(NC); for (let k = 0; k < NC; k++) { let m = Infinity; for (let j = -3; j <= 3; j++) m = Math.min(m, cap[(k + j + NC) % NC] + Math.abs(j) * 0.015); cap2[k] = m; }
      w.sh.cap = cap2;
    }
  }
  const baseAmp = (spec.amp != null ? spec.amp : st.amp);
  const ph = R() * 10;
  const undul = (x, d) => baseAmp * (1.1 * Math.sin(0.027 * x + ph) * Math.sin(0.019 * d + 1.3 + ph) + 0.6 * Math.sin(0.011 * (x + 0.6 * d) + 2 + ph) + 0.35 * Math.sin(0.05 * x - 0.043 * d + ph)) + (st.gorse ? 0.35 * Math.sin(0.11 * x + ph) * Math.sin(0.09 * d) : 0)
    + (st.heave ? st.heave * (0.6 * Math.sin(0.09 * x + ph) * Math.sin(0.075 * d + 1.1) + 0.4 * Math.sin(0.21 * x - 0.17 * d + 2 * ph) + 0.25 * Math.sin(0.37 * x + 0.29 * d + ph)) : 0);   // heaving, hummocky ground on a windswept coast
  const greenH = elev + undul(green.x, green.d) * 0.3 + 0.25;

  // Water beside the hole is a lake with a natural shore (it wanders, and its ends round off), and the sea has a
  // wandering coast whose ends curve away. shore(z, s) gives the near and far edge (metres out from the line of play).
  sides.forEach((z, i) => { z.ph = i * 1.7 + 0.4; });
  // a rugged sea cliff: headlands push out to sea, and narrow gullies cut back into the land, with the cliff top
  // rising and dipping along the coast (gully gives 0 to 1: how far into a gully, w its half-width in metres)
  const cliffy = z => z.kind === 'ocean' && z.cliff >= 10 && !!st.cliffs;
  const headland = (z, s) => 24 * Math.pow(Math.max(0, Math.sin(s / 47 + z.ph * 1.3)), 2.5) + 7 * Math.pow(Math.max(0, Math.sin(s / 19 + z.ph * 2.1)), 4);
  const gully = (z, s, w) => { const q = (((s + z.ph * 37) % 67) + 67) % 67 - 33; return Math.exp(-q * q / (w * w)); };
  // a rugged coast runs on past the green rather than curving round behind it
  for (const z of sides) if (cliffy(z) && z.s1 >= total - 5) z.s1 = Math.max(z.s1, total + 200);
  // with cliffs on both sides the green is out on a point: past the green both coasts turn in and meet at a tip
  for (const z of sides) z.point = cliffy(z) && sides.some(o => o !== z && cliffy(o) && o.side === -z.side && o.s1 >= total);
  const crest = (z, s) => Math.max(-1, Math.min(0.4, 0.7 * Math.sin(s / 27 + z.ph) + 0.4 * Math.sin(s / 9.7 + 2 * z.ph) + 0.2 * Math.sin(s / 4.3) - 0.25));   // mostly broken down, so the face shows from the fairway
  // the tide (one for the round, none on the monthly challenges): on a beach the sea's edge moves out at low tide,
  // leaving a wide strip of sand to play from, and in at high tide, to about half the beach. A cliff's foot changes
  // nothing in play, so only beaches move. tide: +1 low, 0 middle, -1 high
  const tide = Math.max(-1, Math.min(1, +spec._tide || 0));
  // (on the Bay of Fundy, st.tideK, the tide goes out many times further: low water leaves a wide band of red mud flats;
  // high water stands as on any beach, since a higher sea there would stand over the low dykeland behind it)
  // a sand bar: how far from its middle line a spot is (under 1 on the bar, the edge wandering a little), and whether
  // the tide is low enough to bare it
  const barK = (x, d) => { let k = Infinity; for (const b of bars) { const dist = polyDist(b.line, x, d), hw = b.w / 2 * (1 + 0.18 * Math.sin(x * 0.11 + d * 0.07) + 0.1 * Math.sin(d * 0.23 - x * 0.05)); k = Math.min(k, dist / hw); } return k; };
  const barOut = () => bars.length && (+spec._tide || 0) >= bars[0].low;
  const tK = st.tideK || 1, tideOut = z => !tide || !z.beach || z.kind !== 'ocean' || cliffy(z) ? 0 : tide > 0 ? 5 * tK * tide : Math.max(-2.5, -0.5 * z.beach) * -tide;
  // the shore as the ground is shaped: at low tide the beach runs further out (the sand the sea left), at high tide the
  // ground stays as it is and the sea rises over the bottom of the beach
  function shoreGround(z, s) { const e = shore(z, s); if (e && z.kind === 'ocean') { const t = tideOut(z); if (t < 0) return { ...e, a: e.a - t }; } return e; }
  function shore(z, s) {
    // a cove the hole plays across rounds off at each end in a broad curve (its ends cut straight across the line
    // read as a box with a flat brown wall); a coast or a lake keeps its own ends
    const cove = fwV && z.kind === 'ocean';
    const L = cove ? Math.min(55, (z.s1 - z.s0) / 2.4) : Math.min(z.kind === 'ocean' ? 30 : 32, (z.s1 - z.s0) / 2);
    const u = Math.max(0, (z.s0 + L - s) / L, (s - (z.s1 - L)) / L);
    if (u >= 1) return null;
    const wob = 2.6 * Math.sin(s / 19 + z.ph) + 1.5 * Math.sin(s / 7.3 + 2 * z.ph);
    // offTee: the coast comes in close beside the tee and runs out to its usual line by about 90 m
    const zo = z.offTee != null ? z.off + (z.offTee - z.off) * (1 - smooth(25, 95, s)) : z.off;
    if (z.kind === 'ocean') return { a: tideOut(z) + zo + wob + (cliffy(z) ? z.shape * (headland(z, s) * (z.point ? 1 - smooth(total - 60, total - 20, s) : 1) - Math.min(6, Math.max(0, z.off - fwW / 2 - 4)) * gully(z, s, 3.2)) - (z.point ? Math.max(0, s - total - 18) * 1.2 : 0) : 0) + (cove ? (Math.abs(z.off) + 70) * (1 - Math.sqrt(Math.max(0, 1 - u * u))) * (1 + 0.12 * Math.sin(s / 9 + z.ph)) : 260 * u * u * u + 40 * u), b: 1e9 };
    const W = z.w || 42, c = z.off + W / 2 + wob * 0.6, hw = W / 2 * Math.sqrt(1 - u * u) + wob * 0.4 * Math.sqrt(1 - u * u);
    return { a: c - hw, b: c + hw * (1.1 + 0.15 * Math.sin(s / 31 + z.ph)) };
  }
  // a green bunker on an island green keeps its own bit of island round it (Sawgrass 17)
  // a bunker's own shape: a pot stays round, the others are lobed and a little lopsided (perfect circles read as stamped)
  // (how far out a point is, 1 at the edge). Play and the ground both go by it.
  const bkK = (b, x, d) => { const dx = x - b.x, dd = d - b.d, r = Math.hypot(dx, dd); if (!fwV || b.deep >= 0.9) return r / b.r;
    const th = Math.atan2(dd, dx), ph = ((b.x * 0.37 + b.d * 0.71) % 6.28 + 6.28) % 6.28;
    return r / (b.r * (1 + 0.2 * Math.sin(2 * th + ph) + 0.1 * Math.sin(3 * th + ph * 1.7) + 0.06 * Math.sin(5 * th + ph * 2.3))); };
  const hasIsle = ponds.some(w => w.island);
  const isleBeach = (ponds.find(w => w.island) || {}).beach || 0, gMin = Math.min(green.rx, green.rd);
  // an island green can have a sandy beach round it (treasure island)
  // how much of an island pond's dip a point gets: none on the island itself (the green, its bunkers, its beach), then
  // the ground falls away to the water over a couple of metres, right where play counts the water as starting
  // (it used to stay up for 5 m round the green, so the water's edge was drawn well out from where the ball went in)
  let isleFloor = null;
  let seaOne = null;   // the sea's one level on this hole (H.seaLevel), set once the ground is built
  const isleDip = (x, d, k) => {
    let w = smooth(1.0, 1 + 1.6 / gMin, k);
    for (const b of bunkers) if (b.gb) w = Math.min(w, smooth(b.r + 1.2, b.r + 3, bkK(b, x, d) * b.r));
    if (isleBeach > 0) w = Math.min(w, smooth(1 + (isleBeach + 0.6) / gMin, 1 + (isleBeach + 2.6) / gMin, k));
    return w;
  };
  const isleDry = (x, d, m) => bunkers.some(b => b.gb && Math.hypot(x - b.x, d - b.d) < b.r + m) || (isleBeach > 0 && ellipseK(x, d, green) < 1 + (isleBeach + m * 0.5) / gMin);
  // how deep into lava rock a point is: 0 outside, rising to 1 a few metres in
  function lavaIn(x, d, p) {
    let k = 0;
    for (const v of lavas) k = Math.max(k, 1 - smooth(0.72, 1.0, ellipseK(x, d, v)));
    for (const z of sides) if (z.kind === 'lava' && p.s > z.s0 - 6 && p.s < z.s1 + 6) k = Math.max(k, smooth(z.off + lavaWob(p.s, z.side, x, d), z.off + 5 + lavaWob(p.s, z.side, x, d), p.l * z.side) * (fwV && !st.lavaOut ? 1 - smooth(corridor - 7 + lavaWob(p.s * 0.8, -z.side, d, x), corridor - 3 + lavaWob(p.s * 0.8, -z.side, d, x), p.l * z.side) : 1) * (1 - smooth(z.s1, z.s1 + 6, p.s)) * smooth(z.s0 - 6, z.s0, p.s));
    if (st.lavaOut && p.s > -20 && p.s < total + 40) {
      // the old flows beyond the edge of play: a lobed edge on both sides, then it runs out into grass again in tongues,
      // so neither edge is a ruled line from a raised camera
      const sd = p.l < 0 ? -1 : 1, wi = fwV ? lavaWob(p.s, sd, x, d) - 1 : 0, wo = fwV ? 3 * lavaWob(p.s * 0.6, -sd, d, x) : 1e4;
      k = Math.max(k, smooth(corridor - 2 + wi, corridor + 4 + wi, Math.abs(p.l)) * (1 - smooth(corridor + 12 + wo, corridor + 20 + wo, Math.abs(p.l))));
    }
    return k;
  }
  function sideHit(p, kinds) {
    for (const z of sides) {
      if (!kinds.includes(z.kind)) continue;
      if (p.s < z.s0 || p.s > z.s1) continue;
      if (z.kind === 'water' || z.kind === 'ocean') {
        const e = shore(z, p.s), l = p.l * z.side;
        if (e && l > e.a && l < e.b) return z;
        continue;
      }
      if (p.l * z.side > z.off) return z;
    }
    return null;
  }

  const H = {
    no: holeNo, par: spec.par, yd: spec.yd, name: spec.name || '', note: spec.note || '', style: st, styleName,
    tee: { x: 0, d: 0 }, pin, green, line, fairway, fw: fwW, bunkers, ponds, creeks, sides, paths, bars, elev, total,
    hasFairway: !!fw
  };
  H.surface = (x, d) => {
    const p = project(line, x, d);
    if (p.s < -30 || p.s > total + 45) return 'ob';
    const gk = ellipseK(x, d, green);
    if (gk < 1) return 'green';
    for (const w of ponds) if (pondK(x, d, w) < 1 && !(hasIsle && isleDry(x, d, 1.2))) return w.ice ? 'ice' : w.bounce ? 'bounce' : 'water';
    for (const c of creeks) if (polyDist(c.line, x, d) < c.w / 2) return 'water';
    if (bars.length && barK(x, d) < 1 && barOut()) return st.mud ? 'mud' : 'sand';
    if (sideHit(p, ['water', 'ocean'])) return 'water';
    // a sandy beach along the sea
    for (const z of sides) if (z.kind === 'ocean' && z.beach && p.s > z.s0 && p.s < z.s1) { const e = shore(z, p.s); if (e && p.l * z.side > e.a - z.beach - tideOut(z)) return st.mud ? 'mud' : 'sand'; }
    if ((lavas.length || st.lavaOut || sides.some(z => z.kind === 'lava')) && lavaIn(x, d, p) > 0.5) return 'lava';
    if (sideHit(p, ['ob'])) return 'ob';
    if (Math.abs(p.l) > corridor + (p.s > total - 30 ? 15 : 0)) return 'ob';
    for (const b of bunkers) if (bkK(b, x, d) < 1) return 'sand';
    for (const q of paths) if (polyDist(q.line, x, d) < q.w / 2) return 'path';
    if (gk < 1 + 2.4 / Math.min(green.rx, green.rd)) return 'fringe';
    if (isleBeach > 0 && gk < 1 + (isleBeach + 0.6) / gMin) return 'sand';
    if (TB ? teeSdf(x, d) < 0.9 : spec.perch ? Math.abs(x) < 3.2 && d > -4 && d < 3.5 : Math.abs(x) < 6 && d > -8 && d < 6) return 'tee';
    // fairway, then a first cut a couple of metres wide, then rough, then long native grass at the edges
    // an island of trees in the middle of the fairway, splitting it into two routes
    for (const q of stands) if (q.isle && Math.hypot(x - q.x, d - q.d) < q.r + 3 + 1.5 * Math.sin(Math.atan2(x - q.x, d - q.d) * 3 + q.x)) return 'rough';
    const inn = fwInside(p);
    if (inn > 0) return 'fairway';
    if (inn > -2.3 || gk < 1 + 5.5 / Math.min(green.rx, green.rd)) return 'first';
    const wob = 4 * Math.sin(p.s / 23 + fph) + 3 * Math.sin(p.s / 9.3 + fph * 1.7);
    // native grass: a band at the outer edge of play (wider on links), never near the line of play
    if (fwV) {
      // in irregular drifts rather than a band of one width down each side (it read as a strip of carpet from above):
      // it reaches in and out with the ground, and on a links it climbs the dunes and leaves the hollows
      if (nativeK(x, d, p, wob) > 0 && -inn > 14) return 'native';
    } else if (Math.abs(p.l) > corridor - (st.gorse ? 22 : 12) + wob && -inn > 14) return 'native';
    return 'rough';
  };
  // how far into the long native grass a point is (fwV courses): + inside its drifts
  const hh2 = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + holeNo * 7.3) * 43758.5453; return v - Math.floor(v); };
  const vn2 = (x, d) => { const i = Math.floor(x), j = Math.floor(d), fx = x - i, fd = d - j, u = fx * fx * (3 - 2 * fx), w = fd * fd * (3 - 2 * fd);
    return (hh2(i, j) * (1 - u) + hh2(i + 1, j) * u) * (1 - w) + (hh2(i, j + 1) * (1 - u) + hh2(i + 1, j + 1) * u) * w; };
  const nativeK = (x, d, p, wob) => {
    // (smooth value noise at two scales, so the edge wanders without a repeating scallop)
    const n2 = 1.5 * (vn2(x / 34 + fph, d / 34) - 0.5) + 0.9 * (vn2(x / 13, d / 13 + fph * 3) - 0.5) + 0.35 * Math.sin(x * 0.07 + Math.sin(d * 0.05) * 1.7) * Math.sin(d * 0.061 + 0.4);
    const du = spec.dunes ? 9 * (duneAt(x, d, p, -1e9) / spec.dunes - 0.35) : 0;
    return Math.abs(p.l) - (corridor - (st.gorse ? 24 : 16)) + wob + 8 * n2 + du;
  };
  // a flow of lava along the side of a hole has an uneven, lobed edge that only ever pulls back from the fairway
  // (a band of one width read as a ruled strip from above)
  const lavaWob = (sAt, side, x, d) => 3 + 2.6 * Math.sin(sAt / 17 + side * 1.9 + fph) + 1.6 * Math.sin(sAt / 6.1 + side * 0.7) + 1.2 * Math.sin(x * 0.21 + d * 0.13);
  const fallsAt = props.filter(q => q.kind === 'waterfall').map(q => ({ x: q.x, d: q.d, s: q.s, c: Math.cos(q.rot), sn: Math.sin(q.rot), V: FALLS[kindOf(q.fall)], reach: FALLS_REACH * 1.2 * q.s }));
  // the dune field's own height at a point (0 off a links), also used to paint the dunes golden with marram
  let sights = null;
  const duneAt = (x, d, p, seaIn) => {
      const out = Math.min(-fwInside(p), Math.abs(p.l) - (spec.par === 3 ? 13 : 17)), gk = ellipseK(x, d, green);
      let w = smooth(5, 24, out) * smooth(1.5, 3.2, gk) * smooth(18, 50, Math.hypot(x, d)) * (1 - smooth(-34, -10, seaIn));
      for (const pw of ponds) w *= smooth(1.15, 1.9, pondK(x, d, pw));
      for (const c of creeks) w *= smooth(c.w, c.w + 14, polyDist(c.line, x, d));
      // the dunes stay low across the sight lines from the tee to the far part of the hole, so the bend and the
      // fairway beyond it show from the tee (tall dunes on the inside of every corner hid the second leg)
      if (!sights) sights = [0.5, 0.68, 0.84, 1].map(f => { const q = along(line, total * f); return [[0, 0], [q.x, q.d]]; });
      if (w > 0.001 && Math.hypot(x, d) > 30) { let sd = Infinity; for (const sg of sights) sd = Math.min(sd, polyDist(sg, x, d)); w *= 0.22 + 0.78 * smooth(12, 30, sd); }
      if (w <= 0.001) return 0;
      const r1 = 1 - Math.abs(Math.sin(0.043 * (x * 0.8 + d * 0.6) + ph * 1.7 + 0.6 * Math.sin(0.021 * d + ph)));
      const r2 = 1 - Math.abs(Math.sin(0.029 * (d - x * 0.55) + ph * 0.7 + 0.8 * Math.sin(0.017 * x)));
      return spec.dunes * w * (0.6 * r1 * r1 + 0.55 * r2 * r2 + 0.15);
  };
  H.height = spec.flatFloor ? (() => 0) : (x, d) => {
    const p = project(line, x, d);
    const s = Math.max(0, Math.min(total, p.s));
    let h = undul(x, d) + elev * smooth(0, total * 0.95, s);
    let seaIn = -1e9;   // how far into the nearest sea or lake this point is (for the dunes, below)
    // ocean and cliffs drop away
    for (const z of sides) {
      if (z.kind !== 'ocean' && z.kind !== 'water') continue;
      // a sea cliff drops sheer to the water; otherwise a bank slopes down to the shore
      const drop = z.cliff ? z.cliff + 4 : z.drop || (z.kind === 'ocean' ? 7 : 1.4);   // under a cliff the sea bed lies well below the water
      if (p.s < z.s0 - 25 || p.s > z.s1 + 25) continue;
      const e = shoreGround(z, Math.max(z.s0, Math.min(z.s1, p.s))), l = p.l * z.side;
      if (!e) continue;
      // how far inside the water this point is (negative on land), for a bank that slopes down to it
      const inside = (z.kind === 'ocean' ? l - e.a : Math.min(l - e.a, e.b - l)) - (p.s < z.s0 ? z.s0 - p.s : p.s > z.s1 ? p.s - z.s1 : 0);   // the sea has no far shore
      h -= drop * (z.cliff ? smooth(-1.5, 3.5, inside) : smooth(-6, 4, inside));
      // (the dunes go by the shore at middle tide, so the land behind the beach is the same at every tide)
      seaIn = Math.max(seaIn, z.kind === 'ocean' && tideOut(z) > 0 ? inside + tideOut(z) : inside);
      // the top of a rugged cliff rises and dips along the coast, and dips into each gully
      if (cliffy(z)) { const sc = Math.max(z.s0, Math.min(z.s1, p.s)), calm = smooth(1.6, 3.4, ellipseK(x, d, green)) * smooth(14, 30, Math.hypot(x, d)); h += calm * (1 - smooth(1, 4, inside)) * ((st.cliffs.crest || 3.5) * crest(z, sc) * smooth(-13, -2.5, inside) - 6 * gully(z, sc, 6) * smooth(-16, -1, inside)); }   // not round the green or the tee
    }
    // a dune field (a links): ridges and hollows of marram-grass dunes rising either side of the fairway, so a hole is
    // framed and its bends read from the tee. They rise from the edge of the rough, never on the fairway, the green
    // or the tee, and fall away before the sea, a lake or a burn
    if (spec.dunes) h += duneAt(x, d, p, seaIn);
    // tee box
    if (TB) { const w = smooth(0.4, 2.2 + TB.lift * 2.2, teeSdf(x, d)), teeH = undul(0, 0) + 0.4 + TB.lift; h = h * w + teeH * (1 - w); }
    else { const td = Math.hypot(x / 7, d / 9), teeH = undul(0, 0) + 0.4; h = h * smooth(0.8, 1.7, td) + teeH * (1 - smooth(0.8, 1.7, td)); }
    // green plane
    const k = ellipseK(x, d, green);
    // tilt in the hole's own frame: tilt[0] > 0 falls to the right, tilt[1] < 0 falls toward the player (back to front)
    const gdx = x - green.x, gdd = d - green.d, gu = gdx * green.hd - gdd * green.hx, gv = gdx * green.hx + gdd * green.hd;
    let gp = greenH - gu * green.tiltX - gv * green.tiltD;
    // shapes inside the green: a tier (a step up toward the back), a ridge (a spine running front to back that
    // breaks putts either way) and a false front (the front edge falls away, so a weak approach rolls back off)
    if (g.tier) gp += g.tier[1] * smooth(g.tier[0] - 2.2, g.tier[0] + 2.2, gv);
    if (g.ridge) gp += g.ridge[1] * (1 - smooth(0, 5.2, Math.abs(gu - g.ridge[0])));
    if (g.ff) gp -= g.ff * (1 - smooth(-green.rd * 0.95, -green.rd * 0.55, gv));
    const m = smooth(1.0, 1.9, k);
    h = h * m + gp * (1 - m);
    // a green on a mesa (up > 0) or down in a bowl (up < 0), with banks round it
    if (g.up) h += g.up * (1 - smooth(1.3, 2.6, k));
    // a tee up on a high platform: a ship's deck, a crater rim, a rooftop
    // a high tee stands on its own bluff that falls away in front, so you see down to the landing area
    // a perched tee (the cliff-top tees at Margaree): a small knoll whose ground falls away close in front, so you look down on what's ahead
    // (a framed tee's top runs on back past the camera, so no slope falls away under it)
    if (spec.teeUp && fwV && spec.frame) { const r = Math.hypot(x * 0.8, d > 0 ? d : d * 0.3); h += spec.teeUp * (1 - smooth(3.4, 7 + spec.teeUp * 1.3, r)); }
    else if (spec.teeUp) { const r = Math.hypot(x, d * (d > 0 ? 1 : 0.8)); h += spec.teeUp * (1 - (spec.perch ? smooth(4.5, 9 + spec.teeUp * 1.2, Math.hypot(x, d * (d > 0 ? 1 : 0.6))) : spec.teeUp >= 8 || (fwV && spec.frame) ? smooth(spec.frame ? 5 : 6.5, (spec.frame ? 9 : 7) + spec.teeUp * (spec.frame ? 1.4 : 0.6), r) : smooth(11, 24, r))); }
    // an island's moat: the ground falls to one floor all the way round, so the water shows on every side of the
    // green (one depth below uneven ground left the back of the moat dry while play counted it as water)
    for (const w of ponds) if (w.island && isleFloor != null && !H._noMoat) { const t = isleDip(x, d, k) * (1 - smooth(0.95, 1.22, pondK(x, d, w))); if (t > 0) h += (Math.min(h - 2.2, isleFloor) - h) * t; }
    for (const w of ponds) { if (w.bed || (w.island && isleFloor != null && !H._noMoat)) continue; const kk = pondK(x, d, w); h -= (w.island ? 2.2 : w.ice ? 0.35 : w.quick ? 0.45 : w.bounce ? -0.25 : 1.5) * (1 - smooth(0.75, 1.12, kk)) * (hasIsle ? isleDip(x, d, k) : 1) * (w.island ? 1 : smooth(1.0, 1.5, k)); }   // a pond never dips the green's own edge under its water (Hidden Cove 8)
    // the channel: its banks slope away over a few metres, so the ground's triangles follow them smoothly (a steep cut
    // read as a row of pale teeth along the far bank); the two challenge courses keep their old cut
    for (const c of creeks) { const dd = polyDist(c.line, x, d); h -= 1.6 * (1 - (fwV ? smooth(c.w * 0.2, c.w * 0.5 + 6, dd) : smooth(c.w * 0.3, c.w * 0.9, dd))); }
    for (const b of bunkers) { const r = bkK(b, x, d); h -= b.deep * (1 - smooth(0.55, 1.05, r)); }
    for (const o of hollows) { const r = Math.hypot(x - o.x, d - o.d) / o.r; h += o.h * (1 - smooth(0, 1, r)); }
    // the jungle hillside a waterfall is cut into (fallsShape.js), so the water comes off higher ground with its
    // stream above it and trees on it, not off a wall standing alone. Kept clear of the green and the fairway.
    // (the hill beside a fall stays well back from the green, so two falls behind one green leave a cove between them)
    if (fallsAt.length) { let fh = 0; const wing = smooth(2.2, 3.6, k); for (const f of fallsAt) { const dx = x - f.x, dd = d - f.d; if (Math.abs(dx) > f.reach || Math.abs(dd) > f.reach) continue;
      const lx = (dx * f.c - dd * f.sn) / f.s, lz = (-dx * f.sn - dd * f.c) / f.s; fh = Math.max(fh, f.s * hillY(f.V, lx, lz, wing)); }
      if (fh > 0) h += fh * smooth(1.5, 2.4, k) * smooth(1, -9, fwInside(p)); }
    // lava rock stands a little proud of the grass, broken and lumpy
    if (lavas.length || st.lavaOut || sides.some(z => z.kind === 'lava')) { const lk = lavaIn(x, d, p); if (lk > 0) h += lk * (1.0 + 0.6 * Math.sin(x * 0.9 + 1.3 * Math.sin(d * 0.7)) * Math.sin(d * 1.1 + 0.8 * Math.sin(x * 0.6)) + 0.3 * Math.sin(x * 2.3 - d * 1.9)); }   // an old flow stands up as a rough black ridge
    // a shaped pond has a level surface, and its bed is held under that level right out to the bank, so the water
    // meets the ground in one clean line round its outline (a carve of set depth left the ground on the high side
    // above the water, which broke the surface into stepped patches short of the bank)
    if (!H._dry) for (const w of ponds) if (w.bed && w.level != null) {
      const kk = pondK(x, d, w); if (kk >= 1.32) continue;
      // a soft cap (a smooth minimum), so the bank has no crease, rising gently to the ground round about
      const cap = w.level - 0.12 - 1.3 * (1 - smooth(0.5, 1.0, kk)) + 2.2 * smooth(1.0, 1.32, kk), sk = 0.35;
      const lo = Math.min(h, cap), hi = Math.max(h, cap), sm = lo - sk * Math.log(1 + Math.exp((lo - hi) / sk)); h = sm + (h - sm) * smooth(1.18, 1.32, kk);
    }
    // the sea has one level on the whole hole (H.seaLevel), the same one the picture draws: where play counts the
    // sea, the bed lies under it; on the shore and the beach next to it, the ground stands just above it, at every
    // tide (Andrew, Dec 29: a shallow bay read as water but was drawn as dry land, and bared flats read as dry but
    // were drawn under water)
    if (seaOne != null && !spec._keepWater && !H._dry) {
      let wet = -Infinity;
      for (const z of sides) { if (z.kind !== 'ocean' || p.s < z.s0 || p.s > z.s1) continue; const e = shore(z, p.s); if (e) wet = Math.max(wet, p.l * z.side - e.a); }
      if (wet > 0) { const want = seaOne - 0.35 - 0.9 * smooth(0, 5, wet); if (h > want) h += (want - h) * smooth(-0.1, 0.9, wet); }
      else if (wet > -14) {
        // (near the shore just above the sea; further back, nowhere under the open sea sheet drawn 0.6 m below it. Past
        // the ends of the coast nothing is changed: the sea carries on there as it always did)
        const wt = smooth(-12, -4, wet), want = wt * (seaOne + 0.06 - 0.06 * Math.max(-6, wet)) + (1 - wt) * (seaOne - 0.2);
        if (h < want) h = want;
      }
      // a sand bar stands a hand above the sea when the tide is out, and just under it when it's in
      if (bars.length) { const bk = barK(x, d); if (bk < 1.6) { const out = barOut(), want = out ? seaOne + 0.12 + 0.5 * (1 - smooth(0.15, 0.95, bk)) - 0.75 * smooth(0.93, 1.15, bk) : seaOne - 0.6 + 0.12 * (1 - smooth(0.2, 1, bk)), t = 1 - smooth(1.25, 1.6, bk); if (h < want) h += (want - h) * t; } }
    }
    // the green and its fringe always stand clear of a pond beside them: where a bank was dug under the green's edge,
    // the green is held a little above the water and falls to it past the fringe (Andrew, Dec 28: on Four Wonders 3
    // the water covered part of the green while play counted it as green)
    if (!H._dry && !spec._keepWater) { const gk = ellipseK(x, d, green); if (gk < 1.6) for (const w of ponds) if (w.bed && w.level != null && pondK(x, d, w) < 1.4) {
      // (faded out smoothly toward the pond's bank and past the fringe, so the ground has no step)
      const pk = pondK(x, d, w), want = w.level + 0.22, t = (1 - smooth(1.18, 1.6, gk)) * (1 - smooth(1.15, 1.4, pk)); if (h < want) h += (want - h) * t; } }
    // and the fairway mown down to a pond's edge ends a hand above the water, not level with it
    if (!H._dry && !spec._keepWater) for (const w of ponds) if (w.bed && w.level != null) { const kk = pondK(x, d, w); if (kk >= 0.85 && kk < 1.25) { const t = smooth(-1.5, 0.5, fwInside(p)) * smooth(0.85, 0.96, kk) * (1 - smooth(1.12, 1.25, kk)); const want = w.level + 0.14; if (h < want) h += (want - h) * t; } }
    return h;
  };
  // each shaped pond's water level: a little under the lowest point of the ground just outside its bank
  for (const w of ponds) if (w.sh && !w.ice && !w.island && !w.quick && !w.bounce && !hasIsle) {   // (on an island-green hole the old carve stays, so the island's own water and the pond meet as before)
    w.bed = true; H._dry = true; let lo = Infinity; const c = Math.cos(w.rot || 0), sn = Math.sin(w.rot || 0);
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, r = pondR(w, a) * 1.12, u = Math.cos(a) * w.rx * r, v = Math.sin(a) * w.rd * r; lo = Math.min(lo, H.height(w.x + u * c + v * sn, w.d - u * sn + v * c)); }
    H._dry = false; w.level = lo - 0.22;
  }
  H.waterY = (x, d) => {
    // level of water at a point: a bit under the surrounding ground
    const p = project(line, x, d);
    for (const w of ponds) if (pondK(x, d, w) < 1.2) return w.level != null ? w.level : Math.min(undul(w.x, w.d) + elev * smooth(0, total, project(line, w.x, w.d).s), greenH) - 0.9;
    return undul(x, d) + elev * smooth(0, total, Math.max(0, Math.min(total, p.s))) - 1.0;
  };
  H.project = (x, d) => project(line, x, d);
  H.shore = shore; H.shoreGround = shoreGround; H.tideOut = tideOut; H.tide = tide; H.tideBeach = sides.some(z => tideOut(z) !== 0);
  H.along = s => along(line, s);
  H.fwHalf = fwHalf; H.fwInside = (x, d) => fwInside(project(line, x, d));
  H.corridor = corridor;
  H.lavaIn = (x, d) => lavaIn(x, d, project(line, x, d));
  H.lavas = lavas;

  // no bunker may sit in water: slide it toward the green (or the line of play) until it is dry, or drop it
  const wetAt = (x, d) => ponds.some(w => pondK(x, d, w) < 1.08 && !(hasIsle && isleDry(x, d, 1.2))) || creeks.some(c => polyDist(c.line, x, d) < c.w / 2 + 1) || !!sideHit(project(line, x, d), ['water', 'ocean']);
  const wetBunker = b => [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.cos(k * 0.785) * b.r, Math.sin(k * 0.785) * b.r])].some(([ox, od]) => wetAt(b.x + ox, b.d + od));
  for (let i = bunkers.length - 1; i >= 0; i--) {
    const b = bunkers[i];
    if (!wetBunker(b)) continue;
    const toG = Math.hypot(green.x - b.x, green.d - b.d) < green.rx + green.rd + 25;
    const pr = project(line, b.x, b.d), on = along(line, pr.s);
    const tx = toG ? green.x : on.x, td = toG ? green.d : on.d;
    let ok = false;
    for (let k = 0; k < 10 && !ok; k++) { const L = Math.hypot(tx - b.x, td - b.d) || 1; b.x += (tx - b.x) / L; b.d += (td - b.d) / L; if (toG && ellipseK(b.x, b.d, green) < 1 + (b.r + 1) / Math.min(green.rx, green.rd)) break; ok = !wetBunker(b); }
    if (!ok) { b.r *= 0.7; ok = !wetBunker(b) && ellipseK(b.x, b.d, green) > 1.05; }
    if (!ok) bunkers.splice(i, 1);
  }

  // trees, deterministic
  const dens = spec.trees != null ? spec.trees : st.trees;
  const box = bbox(line, corridor + 45);
  H.box = box;
  // the water levels the picture uses, kept here so a test can check them against the ground (tests/water.test.mjs)
  // a pond: a flat sheet a little under its lowest bank
  H.pondLevel = w => w.level != null ? w.level : Math.min(H.height(w.x + w.rx * 1.05, w.d), H.height(w.x - w.rx * 1.05, w.d), H.height(w.x, w.d + w.rd * 1.05), H.height(w.x, w.d - w.rd * 1.05)) - 0.25;
  // water or sea beside the hole, at a point s along it: read from the bank (under a rugged cliff, from the ground
  // behind the broken edge, unless that ground is itself over the far side's sea, out on a narrow point)
  // (the sea's level is read from its bank as the ground was before an island's moat was dug, so the moat never
  // pulls the whole sea down with it)
  H.sideLevel = (z, s) => { if (z.kind === 'ocean' && seaOne != null) return seaOne; H._noMoat = true; try { return sideLevel0(z, s); } finally { H._noMoat = false; } };
  const sideLevel0 = (z, s) => {
    const e = shoreGround(z, Math.max(z.s0, Math.min(z.s1, s))); if (!e) return null;
    const a = alongFree(line, s), nxv = a.hd * z.side, ndv = -a.hx * z.side;
    // high tide: the sea stands as high as the ground where its edge now is, so it laps that far up the beach
    const t = z.kind === 'ocean' ? tideOut(z) : 0;
    if (t < 0) { const lv0 = sideLevelAt(z, e, a, nxv, ndv); return lv0 == null ? null : lv0 + Math.max(0, H.height(a.x + nxv * (e.a + 2 + t), a.d + ndv * (e.a + 2 + t)) - H.height(a.x + nxv * (e.a + 2), a.d + ndv * (e.a + 2))); }
    return sideLevelAt(z, e, a, nxv, ndv);
  };
  const sideLevelAt = (z, e, a, nxv, ndv) => {
    const h3 = H.height(a.x + nxv * (e.a - 3), a.d + ndv * (e.a - 3)), h17 = cliffy(z) ? H.height(a.x + nxv * (e.a - 17), a.d + ndv * (e.a - 17)) : h3;
    return (h17 > h3 - 6 ? h17 : h3) - (z.kind === 'ocean' ? (z.cliff ? z.cliff - 1.5 : z.drop ? z.drop * 0.64 : 4.5) : 0.8);
  };
  // the sea's one level on this hole: the middle of its level read all along the coast (render.js drew it the same
  // way). Then H.sideLevel gives it for every stretch of sea, so play and picture use one sheet of water.
  { const L = []; for (const z of sides) if (z.kind === 'ocean') for (let k = 0; k <= 12; k++) { const v = sideLevel0(z, z.s0 + (z.s1 - z.s0) * k / 12); if (v != null) L.push(v); }
    if (L.length && !spec._keepWater) { L.sort((a, b) => a - b); seaOne = L[Math.floor(L.length / 2)]; } }
  H.seaLevel = seaOne; H.barK = barK; H.barOut = barOut;
  { const wi = ponds.find(w => w.island);
    if (wi) {   // the moat's floor: a little under the lowest of the ground round it (see height)
      let lo = Infinity; for (let a = 0; a < 6.283; a += 0.2) for (const kk of [0.9, 1.0, 1.1]) { const c = Math.cos(wi.rot || 0), sn = Math.sin(wi.rot || 0), u = Math.cos(a) * wi.rx * kk, v = Math.sin(a) * wi.rd * kk; lo = Math.min(lo, H.height(wi.x + u * c + v * sn, wi.d - u * sn + v * c)); }
      // the water stands where it always did (just under the lowest of its rim); where the moat joins a lake in front it
      // lies at that lake's level, so the two are one sheet of water
      let lv = Math.min(H.height(wi.x + wi.rx * 1.05, wi.d), H.height(wi.x - wi.rx * 1.05, wi.d), H.height(wi.x, wi.d + wi.rd * 1.05), H.height(wi.x, wi.d - wi.rd * 1.05)) - 0.25;
      for (const w of ponds) if (w !== wi && !w.ice && !w.quick && !w.bounce && Math.hypot(w.x - wi.x, w.d - wi.d) < Math.max(w.rx, w.rd) + Math.max(wi.rx, wi.rd)) lv = Math.min(lv, H.pondLevel(w));
      wi.level = lv; isleFloor = lv - 0.7;
    } }

  // the far-off sea on a coastal course with no sea beside this hole: well below the hole's lowest ground, so a hole
  // that runs downhill into a valley (Margaree Bluffs 4) is never flooded by it
  H.farSeaLevel = () => { let y = -6; for (let x = box.x0; x <= box.x1; x += 12) for (let d = box.d0; d <= box.d1; d += 12) y = Math.min(y, H.height(x, d) - 4); return y; };
  const area = (box.x1 - box.x0) * (box.d1 - box.d0);
  // a framed hole (spec.frame): the woods stand close along the line of play and start right by the tee, and thin
  // out further away (they were scattered evenly over the whole area, so from the tee they read as a thin far line;
  // fewer far trees also keep the drawing lighter)
  const frame = fwV && !!spec.frame;
  const n = Math.round(area / 420 * dens * (frame ? (st.gorse ? 0.8 : 0.42) : 1));
  let tries = 0;
  while (trees.length < n + (spec.hz || []).filter(z => z.t === 'tree').length && tries++ < n * 30) {
    const x = box.x0 + R() * (box.x1 - box.x0), d = box.d0 + R() * (box.d1 - box.d0);
    const p = project(line, x, d);
    const gap = fwW / 2 + (spec.treeGap != null ? spec.treeGap : 13) + R() * 8;
    const lined = sides.some(z => z.kind === 'trees' && p.s > z.s0 && p.s < z.s1 && p.l * z.side > z.off - 4);
    if (Math.abs(p.l) < gap && !lined) continue;
    if (frame) { const f = Math.abs(p.l) - gap; if (f > 26 && R() > Math.exp(-(f - 26) / 28)) continue; }
    if (p.s < (frame ? 3 : 12) && Math.abs(p.l) < (frame ? 13 : 26)) continue;
    if (ellipseK(x, d, green) < 2.3) continue;
    const s = H.surface(x, d);
    if (s === 'water' || s === 'ice' || s === 'sand' || s === 'mud' || s === 'green' || s === 'path' || s === 'lava') continue;
    // nothing grows at the foot of a sea cliff
    if (sides.some(z => z.cliff) && H.height(x, d) < Math.min(0, elev) - 5) continue;
    if (bunkers.some(b => Math.hypot(x - b.x, d - b.d) < b.r + 3)) continue;
    if (props.some(q => Math.hypot(x - q.x, d - q.d) < q.br + 4)) continue;
    // keep the line of play a little open on links courses
    if (st.gorse && Math.abs(p.l) < corridor && R() < 0.5) continue;
    { const kind = treeKind(st, R), ts = TREE_SIZE[kind] || [1, 1]; trees.push({ x, d, h: st.gorse ? 1.2 + R() * 1.2 : (8 + R() * 10) * (st.treeH || 1) * ts[1], r: st.gorse ? 1.5 + R() * 1.5 : (2.4 + R() * 2.4) * ts[0], kind, tint: R() }); }
  }
  // a framed hole: a few tall trees close by on each side of the tee, starting at different distances left and right,
  // so the shot is played out of the trees
  if (frame && !st.gorse) for (const side of [-1, 1]) {
    const s0 = 6 + R() * 26, k0 = 3 + Math.floor(R() * 3);
    for (let k = 0, sA = s0, tries2 = 0; k < k0 && tries2 < 40; tries2++, sA += 7 + R() * 9) {
      const a = along(line, sA), off = Math.max(fwSide(Math.max(fwS0, sA), side), 9) + 4 + R() * 9;
      const x = a.x + a.hd * off * side, d = a.d - a.hx * off * side, sf = H.surface(x, d);
      if (sf === 'water' || sf === 'sand' || sf === 'mud' || sf === 'fairway' || sf === 'tee' || sf === 'path' || sf === 'green') continue;
      if (trees.some(t => Math.hypot(t.x - x, t.d - d) < t.r + 2)) continue;
      const kind = treeKind(st, R), ts = TREE_SIZE[kind] || [1, 1];
      trees.push({ x, d, h: (15 + R() * 8) * (st.treeH || 1) * ts[1], r: (3 + R() * 2) * ts[0], kind, tint: R() }); k++;
    }
  }
  // stands of tall pines, packed close: each a solid clump, kept off the fairway, the tee and the green
  for (const st2 of stands) {
    const n = Math.max(3, Math.round(Math.PI * st2.r * st2.r / (st2.gap * st2.gap)));
    for (let k = 0, tries2 = 0; k < n && tries2 < n * 8; tries2++) {
      const a = R() * Math.PI * 2, rr = st2.r * Math.sqrt(R()), x = st2.x + Math.cos(a) * rr, d = st2.d + Math.sin(a) * rr;
      const sf = H.surface(x, d), p = project(line, x, d);
      if (sf === 'water' || sf === 'sand' || sf === 'mud' || sf === 'green' || sf === 'fringe' || sf === 'fairway' || sf === 'tee' || sf === 'path') continue;
      if (!st2.isle && fwInside(p) > -3) continue;
      if (p.s < 15 && Math.abs(p.l) < 20) continue;
      if (trees.some(t => Math.hypot(t.x - x, t.d - d) < st2.gap * 0.7)) continue;
      const tall = st2.h * (0.82 + 0.3 * R());
      trees.push({ x, d, h: tall, r: Math.max(3, tall * 0.2), kind: st2.kind, special: true, tint: R() * 0.6 }); k++;
    }
  }
  // the bands the hole notes call trees (or gorse on a links) are planted thickly
  for (const z of sides) {
    if (z.kind !== 'trees') continue;
    const len = Math.min(z.s1, total + 20) - z.s0, want = Math.round(len / (st.gorse ? 3.2 : 7) * (st.bands || 1));
    for (let k = 0, tries2 = 0; k < want && tries2 < want * 6; tries2++) {
      const sA = z.s0 + R() * len, a = along(line, sA), off = z.off + R() * (st.gorse ? 16 : 24);
      const x = a.x + a.hd * off * z.side, d = a.d - a.hx * off * z.side;
      const sf = H.surface(x, d);
      if (sf === 'water' || sf === 'ice' || sf === 'sand' || sf === 'mud' || sf === 'green' || sf === 'path' || sf === 'fairway' || sf === 'tee' || sf === 'lava') continue;
      if (ellipseK(x, d, green) < 1.6) continue;
      if (trees.some(t => Math.hypot(t.x - x, t.d - d) < (st.gorse ? 1.6 : 3.5))) continue;
      { const kind = treeKind(st, R), ts = TREE_SIZE[kind] || [1, 1]; trees.push({ x, d, h: st.gorse ? 1.1 + R() * 1.3 : (9 + R() * 10) * (st.treeH || 1) * ts[1], r: st.gorse ? 1.6 + R() * 1.6 : (2.6 + R() * 2.4) * ts[0], kind, tint: R() }); } k++;
    }
  }
  // on an exposed cliff top the trees near the edge grow stunted, and flagged away from the wind
  if (st.lean && sides.some(cliffy)) for (const t of trees) {
    const p = project(line, t.x, t.d);
    for (const z of sides) { if (!cliffy(z) || p.s < z.s0 - 20 || p.s > z.s1 + 20) continue; const e = shore(z, Math.max(z.s0, Math.min(z.s1, p.s))); if (!e) continue;
      const dist = e.a - p.l * z.side; if (dist > 0 && dist < 34) { const f = dist / 34; t.h *= 0.5 + 0.5 * f; t.flag = Math.max(t.flag || 0, 1 - f); } }
  }
  // jungle on the hillside round each waterfall, behind and beside it, kept out of the stream's channel
  for (const f of fallsAt) {
    const V = f.V, hw = halfW(V), hh = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7 + V.seed * 74.7) * 43758.5453; return t - Math.floor(t); };
    for (let k = 0; k < 92; k++) {
      let lx, lz;
      if (k >= 76) { const sd = k % 2 ? 1 : -1; lx = sd * (hw - 1 + hh(k, 10) * 10); lz = -7 + hh(k, 11) * 11; }
      else if (k >= 70) { const v = V.step[0] + 3 + (k % 3) * 3.5, sd = k % 2 ? 1 : -1; lx = streamX(V, v) + sd * (5 + hh(k, 9) * 3); lz = -6.5 - v; }
      else if (k < 40) { lx = (hh(k, 1) - 0.5) * 2 * (hw + 18); lz = -8 - hh(k, 2) * 26; }
      else { const side = k % 2 ? 1 : -1; lx = side * (hw + 3 + hh(k, 3) * 24); lz = -8 + hh(k, 4) * 12; }
      const v = -lz - 6.5; if (v > -1 && Math.abs(lx - streamX(V, v)) < 4.5) continue;
      if (v < 3 && Math.abs(lx) < hw - 2) continue;
      if (hillY(V, lx, lz) < (k >= 76 ? 1.2 : 3)) continue;
      if (k >= 76 && Math.abs(lx) < hw + 1 && lz > -5) continue;   // not on the rock or in the pool
      const x = f.x + f.s * (lx * f.c - lz * f.sn), d = f.d - f.s * (lx * f.sn + lz * f.c);
      if (ellipseK(x, d, green) < 2.0 || fwInside(project(line, x, d)) > -6) continue;
      const sf = H.surface(x, d); if (sf === 'water' || sf === 'sand' || sf === 'mud' || sf === 'green' || sf === 'fairway' || sf === 'tee' || sf === 'path') continue;
      if (trees.some(t => Math.hypot(t.x - x, t.d - d) < 5)) continue;
      const r0 = k >= 76 ? 0.45 + hh(k, 5) * 0.55 : hh(k, 5), kind = r0 < 0.5 ? 'jungle' : r0 < 0.72 ? 'canopy' : r0 < 0.88 ? 'palm' : 'fern', ts = TREE_SIZE[kind] || [1, 1];
      trees.push({ x, d, h: (10 + hh(k, 6) * 9) * (st.treeH || 1) * ts[1], r: (2.8 + hh(k, 7) * 2.4) * ts[0], kind, tint: hh(k, 8) });
    }
  }
  H.trees = trees;
  // rocks out in the rough and the long grass: solid, the ball bounces off them
  const rocks = [];
  const nRocks = Math.round(26 * (st.rocks || 1));
  for (let i = 0; i < 400 * (st.rocks || 1) && rocks.length < nRocks; i++) {
    const sA = 45 + R() * Math.max(10, total - 45), a = along(line, sA), side = R() < 0.5 ? -1 : 1;
    const off = fwW / 2 + 12 + R() * Math.max(4, corridor - fwW / 2 - 12);
    const x = a.x + a.hd * off * side, d = a.d - a.hx * off * side;
    const sf = H.surface(x, d);
    if (sf !== 'rough' && sf !== 'native') continue;
    if (trees.some(t => Math.hypot(t.x - x, t.d - d) < t.r + 1.5)) continue;
    if (props.some(q => Math.hypot(x - q.x, d - q.d) < q.br + 3)) continue;
    const r = (0.5 + 1.6 * Math.pow(R(), 2)) * (st.rocks > 1 && R() < 0.3 ? 1.5 : 1);   // a rugged coast: more of them, some big
    rocks.push({ x, d, r, rot: R() * 6.28, tilt: R(), gy: H.height(x, d) });
  }
  // outcrops: clusters of bare rock breaking through the rough, the first one beside the tee
  for (let c = 0, tries = 0; c < (spec.outcrops != null ? spec.outcrops : frame && holeNo % 3 !== 0 ? Math.max(1, st.outcrops || 0) : st.outcrops || 0) && tries < 200; tries++) {
    const sA = c === 0 ? 14 + R() * 30 : 40 + R() * Math.max(10, total - 60), a = along(line, sA), side = R() < 0.5 ? -1 : 1;
    const off = fwW / 2 + 7 + R() * Math.max(4, corridor - fwW / 2 - 12);
    const cx = a.x + a.hd * off * side, cd = a.d - a.hx * off * side;
    const sf = H.surface(cx, cd);
    if (sf !== 'rough' && sf !== 'native') continue;
    if (trees.some(t => Math.hypot(t.x - cx, t.d - cd) < t.r + 3) || props.some(q => Math.hypot(cx - q.x, cd - q.d) < q.br + 5)) continue;
    const n = 3 + Math.floor(R() * 4);
    for (let k = 0; k < n; k++) {
      const x = cx + (R() - 0.5) * 7, d = cd + (R() - 0.5) * 7, sf2 = H.surface(x, d);
      if (sf2 !== 'rough' && sf2 !== 'native') continue;
      rocks.push({ x, d, r: k === 0 ? 1.8 + R() * 1.2 : 0.7 + R() * 1.4, rot: R() * 6.28, tilt: R(), gy: H.height(x, d), slab: true });
    }
    c++;
  }
  H.rocks = rocks;
  H.props = props;
  // whirlwinds: a column that lifts the ball and swings it round (stronger toward the middle and low down)
  H.twisters = twisters;
  H.pads = pads;
  H.moose = moose;
  // paint only: the long grass carries on past the edge of play in drifts that thin out, so that edge never shows as a ruled line
  // how far into the painted long grass a point is, in metres (+ inside), for a soft edge in the paint
  H.nativeVal = fwV ? (x, d) => { const p = project(line, x, d), wob = 4 * Math.sin(p.s / 23 + fph) + 3 * Math.sin(p.s / 9.3 + fph * 1.7), far = Math.abs(p.l) - corridor;
    return Math.min(nativeK(x, d, p, wob), -fwInside(p) - 14, 26 + 18 * (vn2(x / 40, d / 40 + 5) - 0.5) + 6 * Math.sin(d * 0.13 - x * 0.07) - far); } : null;
  H.nativePaint = fwV ? (x, d) => H.nativeVal(x, d) > 0 : null;
  // a framed hole's raised tee gets a front of its own (look only): long grass, a line of stones or a timber edge
  // (long grass most often, stones, now and then a timber edge, and some raised tees with none, so no one front
  // repeats like a stamp down a course)
  { const u = ((Math.sin(holeNo * 7.31 + spec.yd * 0.013) * 43758.5) % 1 + 1) % 1;
    H.teeFront = fwV && spec.frame && (spec.teeUp || 0) >= 3 ? (spec.teeFront || (u < 0.38 ? 'grass' : u < 0.68 ? 'stones' : u < 0.82 ? 'timber' : null)) : null; }
  H.teeCam = spec.teeCam || null;
  H.frameNo = fwV && spec.frame ? holeNo + 1 : 0;   // a hole's own camera on the tee: { up, back, look } (see render aimCamera)
  H.perch = !!spec.perch; H.dunes = spec.dunes || 0; H.duneAt = (x, d) => spec.dunes ? duneAt(x, d, project(line, x, d), -1e9) : 0; H.teeBox = TB; H.teeSdf = teeSdf;
  H.mooseAt = T => moose.map(m => mooseAt(m, T));
  // where the moose is at course time T: across one way, a rest in the rough, back the other way, a rest
  function mooseAt(m, T) {
    const walk = 2 * m.span / m.speed, cyc = 2 * (walk + m.rest), u = ((T + m.ph) % cyc + cyc) % cyc;
    let l, dir, moving = true;
    if (u < m.rest) { l = -m.span; dir = 1; moving = false; }
    else if (u < m.rest + walk) { l = -m.span + (u - m.rest) * m.speed; dir = 1; }
    else if (u < 2 * m.rest + walk) { l = m.span; dir = -1; moving = false; }
    else { l = m.span - (u - 2 * m.rest - walk) * m.speed; dir = -1; }
    // across the hole (the line of play's right is (hd, -hx)), with a gentle drift along it as it goes
    const wob = Math.sin(l * 0.05 + m.ph) * 3;
    const x = m.x + m.hd * l + m.hx * wob, d = m.d - m.hx * l + m.hd * wob;
    const head = Math.atan2(m.hd * dir, -m.hx * dir);
    return { x, d, head, moving, graze: !moving && Math.sin(T * 0.4 + m.ph) > 0 };
  }
  // the moose as a few spheres: body, chest, neck and head (its legs are thin: a ball can run between them)
  function mooseHit(m, T, x, d, y) {
    const p = mooseAt(m, T); if (Math.hypot(x - p.x, d - p.d) > 3 * MOOSE_SCALE) return null;
    const gy = H.height(p.x, p.d), c = Math.sin(p.head), s2 = Math.cos(p.head);
    const parts = [];
    for (const q of MOOSE_PARTS.concat(p.graze ? MOOSE_HEAD.down : MOOSE_HEAD.up)) { if (q[3]) { parts.push([q[0], q[1], q[2], q[3]], [q[0], q[1], q[2], -q[3]]); } else parts.push(q); }
    for (let [f, h, r, side = 0] of parts) {
      f *= MOOSE_SCALE; h *= MOOSE_SCALE; r *= MOOSE_SCALE; side *= MOOSE_SCALE;
      const cx = p.x + c * f + s2 * side, cd = p.d + s2 * f - c * side, cy = gy + h;
      const dx = x - cx, dd = d - cd, dy = y - cy, q = Math.hypot(dx, dd, dy);
      if (q < r) return { moose: true, nx: dx / (q || 1), ny: dy / (q || 1), nd: dd / (q || 1), q: q / r };
    }
    return null;
  }
  H.gust = twisters.length ? (x, d, y) => {
    for (const w of twisters) {
      const dx = x - w.x, dd = d - w.d, r = Math.hypot(dx, dd); if (r > w.r) continue;
      const above = y - H.height(w.x, w.d); if (above < -1 || above > w.h) continue;
      const k = (1 - r / w.r) * (1 - 0.5 * above / w.h), ux = dx / (r || 1), ud = dd / (r || 1);
      // up, round (anticlockwise seen from above) and a little outward, in map axes; flight wants world z = -d
      const ax = (-ud * 55 + ux * 12) * k, ad = (ux * 55 + ud * 12) * k;
      return { x: ax, y: 70 * k, d: ad };
    }
    return null;
  } : null;
  for (const pr of props) pr.gy = H.height(pr.x, pr.d);
  // the ball against a themed obstacle: in the obstacle's own frame, the sphere or box face it is inside
  function propAt(x, d, y) {
    for (const pr of props) {
      const dx = x - pr.x, dd = d - pr.d; if (dx * dx + dd * dd > (pr.br + 1) * (pr.br + 1)) continue;
      const c = Math.cos(pr.rot), sn = Math.sin(pr.rot), k = 1 / pr.s;
      let lx = (dx * c - dd * sn) * k, lz = (dx * sn + dd * c) * k, ly = (y - pr.gy - pr.lift) * k;
      const sh = PROPS[pr.kind]; if (sh.deco) continue;
      // undo the tilt: pitch about the prop's own x axis, then roll about its length
      const cp = Math.cos(pr.pitch), sp = Math.sin(pr.pitch), cr = Math.cos(pr.roll), sr = Math.sin(pr.roll);
      if (pr.pitch || pr.roll) { const y1 = ly * cp - lz * sp, z1 = ly * sp + lz * cp; const x2 = lx * cr + y1 * sr, y2 = -lx * sr + y1 * cr; lx = x2; ly = y2; lz = z1; }
      let n = null;
      for (const [sx, sy, sz, r] of sh.sph || []) { const ax = lx - sx, ay = ly - sy, az = lz - sz, q = Math.hypot(ax, ay, az); if (q < r) { n = [ax / (q || 1), ay / (q || 1), az / (q || 1)]; break; } }
      if (!n) for (const [cx, cy, cz, hx, hy, hz] of sh.box || []) {
        const ax = lx - cx, ay = ly - cy, az = lz - cz;
        const px = hx - Math.abs(ax), py = hy - Math.abs(ay), pz = hz - Math.abs(az);
        if (px > 0 && py > 0 && pz > 0) { n = px < py && px < pz ? [Math.sign(ax) || 1, 0, 0] : py < pz ? [0, Math.sign(ay) || 1, 0] : [0, 0, Math.sign(az) || 1]; break; }
      }
      if (n && (pr.pitch || pr.roll)) { const x1 = n[0] * cr - n[1] * sr, y1 = n[0] * sr + n[1] * cr; n = [x1, y1 * cp + n[2] * sp, -y1 * sp + n[2] * cp]; }
      if (n) return { prop: pr, nx: n[0] * c + n[2] * sn, ny: n[1], nd: -n[0] * sn + n[2] * c, q: 0.5 };
    }
    return null;
  }
  // the ball against a rock: an ellipsoid as wide as the rock and a bit lower than it is wide
  H.rockAt = (x, d, y, T) => {
    if (props.length) { const pp = propAt(x, d, y); if (pp) return pp; }
    if (moose.length && T != null) for (const m of moose) { const hit = mooseHit(m, T, x, d, y); if (hit) return hit; }
    for (const k of rocks) {
      const dx = x - k.x, dd = d - k.d; if (Math.abs(dx) > k.r * 1.5 || Math.abs(dd) > k.r * 1.5) continue;
      const rh = k.r * 1.15, rv = k.r * 0.72, dy = y - (k.gy + k.r * 0.12);
      const q = (dx * dx + dd * dd) / (rh * rh) + dy * dy / (rv * rv);
      if (q < 1) { let nx = dx / (rh * rh), ny = dy / (rv * rv), nd = dd / (rh * rh); const L = Math.hypot(nx, ny, nd) || 1; return { rock: k, nx: nx / L, ny: ny / L, nd: nd / L, q }; }
    }
    return null;
  };
  // tree lookup grid for collisions
  const cell = 12, grid = new Map();
  for (const t of trees) { if (t.kind === 'gorse') continue; const k = Math.floor(t.x / cell) + ',' + Math.floor(t.d / cell); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t); }
  // what the ball meets at a point inside a tree: the trunk (hard, it ricochets) or the crown (leaves and
  // branches: it slows, and a branch can knock it any which way). depth runs 0 at the edge to 1 at the core.
  // Shapes match the drawn trees (see treeModels in look.js).
  H.treeAt = (x, d, y) => {
    const cx = Math.floor(x / cell), cd = Math.floor(d / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const arr = grid.get((cx + i) + ',' + (cd + j)); if (!arr) continue;
      for (const t of arr) {
        const gy = t.gy != null ? t.gy : (t.gy = H.height(t.x, t.d));
        const above = y - gy;
        const sh = TREE_SHAPE[t.kind] || TREE_SHAPE.leaf, pine = sh.cone;
        const H_ = sh.cone ? t.h * sh.hk : Math.min(t.h, t.r * sh.hk), W = sh.wk * t.r;
        if (above < -0.2 || above > H_) continue;
        const dx = x - t.x, dd = d - t.d, rr = Math.hypot(dx, dd);
        const u = above / H_;
        const trunkR = Math.max(0.18, (pine ? 0.045 : 0.08) * W * (1 - 0.5 * Math.min(1, u / 0.6)));
        const trunkTop = sh.trunk;
        if (u < trunkTop && rr < trunkR) return { t, part: 'trunk', nx: dx / (rr || 1), nd: dd / (rr || 1), depth: 1, R: trunkR, pine };
        let k;
        if (pine) { if (u < sh.low) continue; k = 0.5 * W * Math.max(0, 1 - (u - sh.low) / (1 - sh.low)); }
        else { if (u < sh.low) continue; const mid = (sh.low + 1) / 2, half = (1 - sh.low) / 2; k = 0.44 * W * Math.sqrt(Math.max(0, 1 - ((u - mid) / half) ** 2)); }
        if (rr < k) return { t, part: 'crown', depth: 1 - rr / k, nx: dx / (rr || 1), nd: dd / (rr || 1), pine };
      }
    }
    return null;
  };
  H.playLine = [[0, 0], ...line.slice(1)];
  return H;
}

function bbox(line, m) {
  let x0 = Infinity, x1 = -Infinity, d0 = Infinity, d1 = -Infinity;
  for (const [x, d] of line) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  return { x0: x0 - m, x1: x1 + m, d0: d0 - Math.min(m, 45), d1: d1 + m };
}

// World adapters for the physics: world z = -d
export function worldEnv(H) {
  const surface = (x, z) => H.surface(x, -z);
  const height = (x, z) => H.height(x, -z);
  return {
    surface, height,
    slope(x, z) { const e = 0.25; return { gx: (height(x + e, z) - height(x - e, z)) / (2 * e), gz: (height(x, z + e) - height(x, z - e)) / (2 * e) }; },
    inBounds(x, z) { return surface(x, z) !== 'ob'; },
    tree(x, y, z) { return H.treeAt(x, -z, y); },
    rock(x, y, z, T) { const r = H.rockAt(x, -z, y, T); return r ? { nx: r.nx, ny: r.ny, nz: -r.nd, q: r.q, moose: r.moose } : null; },
    cup: H.pin ? { x: H.pin.x, z: -H.pin.d } : null,
    pads: (H.pads || []).map(p => ({ x: p.x, z: -p.d, r: p.r, kind: p.kind, tx: p.tx, tz: -p.td })),
    gust: H.gust ? (x, y, z) => { const g = H.gust(x, -z, y); return g ? { x: g.x, y: g.y, z: -g.d } : null; } : null
  };
}

// Water as it is drawn, a little wider than where a ball counts as in it: a creek's ribbon reaches about two thirds of
// its width out, a pond's shore a touch past its outline. Lava, ice and out of bounds count too.
export function wetSeen(H, x, d) {
  const s = H.surface(x, d);
  if (s === 'water' || s === 'lava' || s === 'ob' || s === 'ice') return true;
  for (const c of H.creeks || []) if (polyDist(c.line, x, d) < c.w * 0.65 + 0.6) return true;
  for (const w of H.ponds || []) { const k = pondK(x, d, w); if (k > 0.9 && k < 1.1) return true; }
  return false;
}
// Where a ball that went into water (or lava) is dropped: on dry, playable ground (no sand, green, tree, rock or
// steep bank), at least a couple of club lengths from the water as it is drawn, on the side the ball came from and
// never nearer the hole than where it crossed into the hazard. path: the shot's points in hole terms, {x, d}, ending
// where it went in; from: where it was played from. Falls back to where it was played from.
export function dropNear(H, path, from, pin) {
  let E = path[0] || from;
  for (let i = path.length - 1; i >= 0; i--) if (!wetSeen(H, path[i].x, path[i].d)) { E = path[i]; break; }
  const P = pin || H.pin || { x: 0, d: H.total || 0 }, eHole = Math.hypot(E.x - P.x, E.d - P.d);
  let ux = from.x - E.x, ud = from.d - E.d, L = Math.hypot(ux, ud);
  if (L < 1) { ux = E.x - P.x; ud = E.d - P.d; L = Math.hypot(ux, ud) || 1; }
  ux /= L; ud /= L;
  const BAD = new Set(['sand', 'mud', 'green', 'water', 'lava', 'ob', 'ice', 'bounce', 'path']);
  const dryAround = (x, d, r) => { if (wetSeen(H, x, d)) return false; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (wetSeen(H, x + Math.cos(a) * r, d + Math.sin(a) * r) || wetSeen(H, x + Math.cos(a) * r * 0.5, d + Math.sin(a) * r * 0.5)) return false; } return true; };
  const playable = (x, d) => {
    if (BAD.has(H.surface(x, d))) return false;
    const h = H.height(x, d);
    if (Math.abs(H.height(x + 0.7, d) - H.height(x - 0.7, d)) > 0.45 || Math.abs(H.height(x, d + 0.7) - H.height(x, d - 0.7)) > 0.45) return false;
    for (const [ox, od] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) {
      if (H.treeAt && (H.treeAt(x + ox, d + od, h + 0.3) || H.treeAt(x + ox, d + od, h + 1.2))) return false;
      if (H.rockAt && H.rockAt(x + ox, d + od, h + 0.12, null)) return false;
    }
    return true;
  };
  const far = Math.min(120, L + 2);
  for (let k = 2; k <= far; k += 0.75) for (const o of [0, 1.5, -1.5, 3, -3, 5, -5, 8, -8]) {
    const x = E.x + ux * k - ud * o, d = E.d + ud * k + ux * o;
    if (Math.hypot(x - P.x, d - P.d) < eHole - 0.05) continue;
    if (dryAround(x, d, 2.2) && playable(x, d)) return { x, d, from: E };
  }
  return { x: from.x, d: from.d, from: E, back: true };
}

// Point on the line of play about `dist` metres ahead of the ball, for auto-aim. It plays the safe line: on a sharp
// dogleg it stops short of a point whose straight path would cut across the corner (over the trees or water that
// guard it), and leaves the bold line over the corner to the player.
export function aimPoint(H, x, d, dist) {
  const p = project(H.playLine, x, d);
  const tot = H.total;
  let pick = null, safe = null, safeS = -1;
  for (let s = Math.max(0, p.s); s <= tot; s += 2) {
    const q = along(H.playLine, s), far = Math.hypot(q.x - x, q.d - d);
    if (far < 8) continue;
    if (clearPath(H, x, d, q.x, q.d)) { safe = [q.x, q.d]; safeS = s; }
    if (far >= dist) { pick = [q.x, q.d, s]; break; }
  }
  if (!pick) return [H.pin.x, H.pin.d];
  // a straight line to the point at full distance that stays in the corridor of play is fine
  if (clearPath(H, x, d, pick[0], pick[1])) return [pick[0], pick[1]];
  // otherwise the farthest point that is clear: on the line, or to one side of it when something sits on the line
  // itself (an island of pines splitting the fairway: go round it on the wide side)
  let best = safe ? { s: safeS - 6, t: safe } : null;
  for (let s = Math.max(0, p.s) + 20; s <= pick[2]; s += 4) {
    const q = along(H.playLine, s), half = H.fwHalf(Math.max(0, Math.min(tot, s)));
    for (const o of [10, -10, 18, -18, 26, -26]) {
      if (Math.abs(o) > half - 3) continue;
      const tx = q.x + q.hd * o, td = q.d - q.hx * o;
      if (Math.hypot(tx - x, td - d) > dist) continue;
      if ((!best || s > best.s) && clearPath(H, x, d, tx, td)) best = { s, t: [tx, td] };
    }
  }
  // a forced carry (water right across the hole) or nothing clear worth a shot: aim at the full-distance point and
  // carry it, rather than dribbling a short shot up to the water's edge
  // (never across out of bounds: that is not a carry, it is a lost ball)
  let crossesOb = false;
  for (let k = 1; k <= 20 && !crossesOb; k++) { const u = k / 20; if (H.surface(x + (pick[0] - x) * u, d + (pick[1] - d) * u) === 'ob') crossesOb = true; }
  if (!crossesOb && (!best || Math.hypot(best.t[0] - x, best.t[1] - d) < dist * 0.55)) return [pick[0], pick[1]];
  if (!best) return [x + (pick[0] - x) * 0.4, d + (pick[1] - d) * 0.4];
  return best.t;
}
// does a straight shot from (x, d) to (tx, td) stay over the fairway's corridor (a few metres outside its edge at
// most) once it is clear of the start?
function clearPath(H, x, d, tx, td) {
  const L = Math.hypot(tx - x, td - d), n = Math.ceil(L / 5), ux = (tx - x) / (L || 1), ud = (td - d) / (L || 1);
  for (let k = 1; k <= n; k++) {
    const u = k / n; if (u * L < 25) continue;
    const px = x + (tx - x) * u, pd = d + (td - d) * u, pr = H.project(px, pd), off = Math.abs(pr.l) - H.fwHalf(Math.max(0, Math.min(H.total, pr.s)));
    // a stand of pines or a set tree in the way (an island splitting the fairway too)
    if (H.trees.some(t => t.special && Math.hypot(t.x - px, t.d - pd) < t.r + 1.5)) return false;
    // water, out of bounds or lava under the line or just beside it (the safe line keeps a few metres clear)
    for (const o of [0, -4, 4]) { const sf = H.surface(px - ud * o, pd + ux * o); if (sf === 'water' || sf === 'ob' || sf === 'lava') return false; }
    if (off > 16) return false;
  }
  return true;
}

export function courseYards(course) { return course.holes.reduce((a, h) => a + h.yd, 0); }
export function coursePar(course) { return course.holes.reduce((a, h) => a + h.par, 0); }
