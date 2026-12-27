// Course list. Real courses use their published scorecards (par and yards for each hole).
// Hole shapes come from the courses' own hole notes where those exist, otherwise they are a best guess.
// Hazard positions: `at` = yards from the tee along the line of play, `side` = metres right (+) or left (-).
import { rng } from './course.js?v=1227.0827';

const B = (at, side, r) => ({ t: 'bunker', at, side, r });
const GB = (pos, r) => ({ t: 'gbunker', pos, r });

export const COURSES = [
  {
    id: 'eaglecrest', name: 'Eagle Crest', where: 'Centreville, Nova Scotia', style: 'parkland',
    how: 'Scorecard yards and par from the course, hole shapes and hazards from the course tour notes. Exact shapes and green sizes are approximate.',
    holes: [
      { par: 3, yd: 178, note: 'Straight to the front half. Two bunkers by the green, hazard right and long.', green: { r: 13 }, hz: [GB('L', 5), GB('FR', 5), { t: 'water', side: 'R', from: 60, off: 22 }, { t: 'pond', at: 205, side: 4, rx: 22, rd: 8 }] },
      { par: 5, yd: 460, legs: [[250, 18]], note: 'Plays left to right. Water right near 100 out, hazard up the left from the turn.', hz: [{ t: 'pond', at: 362, side: 26, rx: 16, rd: 22 }, { t: 'water', side: 'L', from: 255, off: 30 }, GB('FL', 6)] },
      { par: 3, yd: 185, elev: 6, note: 'Slightly uphill to a big green. Take one more club.', green: { r: 17 }, hz: [GB('R', 5)] },
      { par: 5, yd: 531, legs: [[430, -28]], note: 'Turns left near 100 out. Lots of trouble round a sloped green.', green: { tilt: [-0.02, -0.012] }, hz: [B(280, -22, 7), GB('FL', 6), GB('R', 5), GB('B', 4)] },
      { par: 5, yd: 595, legs: [[300, 6], [480, -6]], note: 'Nearly 600 yards. Bunker right for long drives, front-left green bunker.', hz: [B(275, 20, 8), GB('FL', 7), { t: 'mound', green: true, side: 0, dd: 20, r: 10, h: 2 }] },
      { par: 4, yd: 271, legs: [[150, -8]], note: 'Short par 4. Water right about 25 yards out. Trees behind the green.', hz: [{ t: 'water', side: 'R', from: 15, to: 150, off: 16 }, { t: 'trees', side: 'L', from: 255, off: 14 }] },
      { par: 3, yd: 192, note: 'Water front right and left, woods behind. Anything straight works.', hz: [{ t: 'pond', at: 140, side: 18, rx: 16, rd: 22 }, { t: 'pond', at: 135, side: -20, rx: 15, rd: 20 }, { t: 'trees', side: 'L', from: 205, off: 12 }, { t: 'trees', side: 'R', from: 205, off: 12 }] },
      { par: 4, yd: 426, elev: -5, width: 34, note: 'The hardest hole. Trees both sides, out of bounds right, green downhill with water behind.', trees: 1.3, treeGap: 6, hz: [{ t: 'ob', side: 'R', off: 30 }, { t: 'pond', at: 462, side: 0, rx: 28, rd: 12 }] },
      { par: 4, yd: 344, legs: [[230, -24]], note: 'Dogleg left. Fairway bunkers, out of bounds long. Big green with a hidden break.', green: { r: 16, tilt: [0.016, 0] }, hz: [B(235, 14, 6), B(220, -14, 6), { t: 'ob', side: 'R', from: 345, off: 34 }] },
      { par: 4, yd: 407, legs: [[240, 14]], elev: -4, note: 'Elevated tee, turns slightly right. Trees right; a hazard behind the green.', hz: [{ t: 'trees', side: 'R', from: 120, to: 260, off: 18 }, { t: 'pond', at: 446, side: 0, rx: 30, rd: 9 }] },
      { par: 4, yd: 430, elev: 4, note: 'Straight, gently uphill. Ditch along the left all the way. Contoured green.', green: { tilt: [0.012, -0.014] }, hz: [{ t: 'water', side: 'L', from: 20, off: 24, w: 5 }] },
      { par: 4, yd: 354, note: 'Short but tricky: the green runs away from you. Bunker over the back, out of bounds far left and long.', green: { tilt: [0, 0.018] }, hz: [GB('B', 6), { t: 'ob', side: 'L', off: 40 }] },
      { par: 4, yd: 353, elev: -3, note: 'Scenic view from the tee. A few fairway bunkers. Aim for the middle of the green.', hz: [B(225, -15, 6), B(250, 16, 6), B(270, -12, 5)] },
      { par: 3, yd: 186, elev: -3, note: 'Most scenic par 3: carry over water to a small sloping green. Bunker left.', green: { r: 11, tilt: [0.01, -0.016] }, hz: [{ t: 'pond', at: 110, side: 0, rx: 30, rd: 46 }, GB('L', 5)] },
      { par: 4, yd: 320, legs: [[200, 12]], note: 'Drive about 185 right of centre, then a short iron to a back-to-front green.', green: { tilt: [0, -0.02] }, hz: [B(215, -12, 6), { t: 'trees', side: 'L', off: 16 }] },
      { par: 3, yd: 115, note: 'Ravine in front, trees all round, and a green with big slopes.', green: { r: 11, tilt: [0.018, -0.02] }, trees: 1.4, hz: [{ t: 'creek', at: 70, w: 9 }, { t: 'trees', side: 'L', off: 10 }, { t: 'trees', side: 'R', off: 10 }] },
      { par: 5, yd: 500, legs: [[230, -26]], note: 'Dogleg left, blind drive. Water right, out of bounds left all the way.', hz: [{ t: 'ob', side: 'L', off: 26 }, { t: 'water', side: 'R', from: 230, to: 430, off: 22 }, { t: 'trees', side: 'R', from: 440, off: 14 }] },
      { par: 5, yd: 489, legs: [[260, -22]], note: 'Dogleg left with a big pine in the fairway and water both sides. Small two-tier green.', green: { r: 11 }, hz: [{ t: 'tree', at: 245, side: -4, h: 18, r: 5 }, { t: 'water', side: 'L', from: 290, off: 20 }, { t: 'water', side: 'R', from: 300, to: 420, off: 22 }] }
    ]
  },
  {
    id: 'kenwo', name: 'Ken-Wo', where: 'New Minas, Nova Scotia', style: 'parkland', backdrop: 'sea',
    how: 'Scorecard yards and par from the course (blue tees, par 70). The club publishes no hole notes, so the doglegs, bunkers and trees are a best guess at a tree-lined parkland layout with views of the Minas Basin.',
    holes: [
      { par: 4, yd: 376, legs: [[240, 10]], hz: [B(235, -16, 6), GB('FL', 5), GB('R', 5)] },
      { par: 3, yd: 168, hz: [GB('FL', 5), GB('FR', 5)] },
      { par: 4, yd: 349, legs: [[220, -15]], hz: [B(225, 15, 7), GB('L', 5)] },
      { par: 4, yd: 374, hz: [B(240, 16, 6), B(255, -17, 6), GB('FR', 6)] },
      { par: 3, yd: 203, elev: -3, hz: [GB('L', 6), GB('R', 5)] },
      { par: 5, yd: 540, legs: [[270, 12], [430, -10]], hz: [B(280, -17, 7), B(445, 16, 6), GB('FL', 5), GB('B', 4)] },
      { par: 4, yd: 422, legs: [[250, -8]], elev: 3, hz: [B(250, 17, 7), GB('FR', 6)] },
      { par: 4, yd: 372, legs: [[230, 18]], hz: [B(240, -12, 6), { t: 'pond', at: 300, side: 26, rx: 14, rd: 18 }, GB('L', 5)] },
      { par: 4, yd: 383, hz: [B(230, -16, 6), GB('FL', 5), GB('FR', 5)] },
      { par: 4, yd: 357, legs: [[230, -14]], hz: [B(235, 15, 7), GB('R', 6)] },
      { par: 3, yd: 141, elev: -2, green: { r: 11 }, hz: [GB('F', 6), GB('B', 4)] },
      { par: 4, yd: 362, legs: [[240, 12]], hz: [B(245, -16, 6), GB('L', 5)] },
      { par: 3, yd: 162, hz: [{ t: 'pond', at: 95, side: -8, rx: 20, rd: 16 }, GB('R', 5)] },
      { par: 5, yd: 514, legs: [[260, -10], [410, 12]], hz: [B(270, 17, 7), B(400, -16, 6), GB('FR', 6)] },
      { par: 3, yd: 187, hz: [GB('L', 6), GB('FR', 5)] },
      { par: 4, yd: 426, legs: [[260, 9]], hz: [B(255, -17, 7), B(270, 17, 6), GB('FL', 6)] },
      { par: 5, yd: 490, legs: [[250, -16]], hz: [B(255, 16, 7), { t: 'creek', at: 400, w: 5, angle: 10 }, GB('R', 5)] },
      { par: 4, yd: 404, elev: 3, hz: [B(240, -16, 6), B(255, 16, 6), GB('FL', 5), GB('FR', 5)] }
    ]
  },
  {
    id: 'oldcourse', name: 'Old Course, St Andrews', where: 'St Andrews, Scotland', style: 'links', backdrop: 'sea',
    how: 'Par and yards from the Open Championship card. Famous features (Swilcan Burn, Road Hole bunker and road, Valley of Sin, Hell bunker, Beardies, the wall on 14) placed from hole guides. Fairways and double greens are simplified.',
    holes: [
      { par: 4, yd: 375, name: 'Burn', fw: 70, note: 'Huge fairway. The Swilcan Burn crosses right in front of the green.', hz: [{ t: 'creek', at: 345, w: 5, angle: 8 }, { t: 'water', side: 'R', from: 330, to: 360, off: 30 }] },
      { par: 4, yd: 452, name: 'Dyke', note: 'Cheape\'s bunker left, gorse right, deep bunker left of the green.', hz: [B(300, -20, 4), { t: 'trees', side: 'R', from: 80, to: 330, off: 22 }, GB('L', 4)] },
      { par: 4, yd: 398, name: 'Cartgate Out', note: 'Pot bunkers and gorse right. The big Cartgate bunker is left of the green.', hz: [{ t: 'pot', at: 250, side: 14, r: 3 }, { t: 'pot', at: 275, side: 18, r: 3 }, GB('L', 7)] },
      { par: 4, yd: 480, name: 'Ginger Beer', fw: 24, note: 'Narrow between mounds and gorse. Bunker left of a green that slopes right.', green: { tilt: [0.014, 0] }, hz: [{ t: 'trees', side: 'R', from: 110, to: 430, off: 20 }, { t: 'trees', side: 'L', from: 300, to: 440, off: 22 }, { t: 'mound', at: 260, side: -18, r: 14, h: 2.5 }, GB('L', 5)] },
      { par: 5, yd: 570, name: 'Hole O\'Cross Out', note: 'Seven bunkers right off the tee, two Spectacles bunkers short of a huge double green.', green: { r: 22, shape: 0.7 }, hz: [B(280, 15, 3), B(300, 19, 3), B(320, 13, 3), { t: 'pot', at: 500, side: -5, r: 3.5 }, { t: 'pot', at: 500, side: 5, r: 3.5 }] },
      { par: 4, yd: 414, name: 'Heathery Out', note: 'Blind drive over gorse. Hidden dip in front of the green.', hz: [B(245, -14, 3.5), B(255, 13, 3.5), { t: 'hollow', at: 395, side: 0, r: 9, depth: 1.1 }] },
      { par: 4, yd: 371, name: 'High Out', legs: [[240, 22]], note: 'Turns right. Shell bunker guards the front left of the green.', hz: [GB('FL', 7), { t: 'mound', at: 220, side: -10, r: 12, h: 2 }] },
      { par: 3, yd: 187, name: 'Short', note: 'A ridge hides part of the green. Steep bunker front left.', green: { r: 20, shape: 0.7 }, hz: [GB('FL', 4), { t: 'mound', at: 150, side: 0, r: 8, h: 1.4 }] },
      { par: 4, yd: 352, name: 'End', note: 'Drivable for big hitters. Two bunkers in front of the green.', hz: [B(200, 15, 4), B(220, 18, 3), { t: 'pot', at: 330, side: -6, r: 3 }, { t: 'pot', at: 325, side: 6, r: 3 }] },
      { par: 4, yd: 386, name: 'Bobby Jones', note: 'Rough left, two small bunkers right around 290. Raised front to the green.', hz: [B(290, 14, 3), B(300, 18, 3), { t: 'mound', at: 370, side: 0, r: 8, h: 1 }] },
      { par: 3, yd: 174, name: 'High In', note: 'Strath bunker in front, Hill bunker left. The green tilts hard toward you.', green: { r: 14, tilt: [0, -0.03] }, hz: [GB('F', 4), GB('L', 4)] },
      { par: 4, yd: 351, name: 'Heathery In', note: 'Four bunkers hidden from the tee. Two-tier green.', hz: [{ t: 'pot', at: 180, side: 2, r: 3.5 }, { t: 'pot', at: 220, side: -6, r: 3.5 }, { t: 'pot', at: 255, side: 6, r: 3 }, { t: 'pot', at: 290, side: -2, r: 3 }] },
      { par: 4, yd: 465, name: 'Hole O\'Cross In', note: 'Coffin bunkers left, a hollow left of the green, deep bunker right.', green: { r: 22, shape: 0.7 }, hz: [B(260, -14, 4), B(275, -10, 4), { t: 'hollow', green: true, side: -26, r: 10, depth: 1.5 }, GB('R', 4)] },
      { par: 5, yd: 614, name: 'Long', note: 'Stone wall out of bounds right. The Beardies left, Hell bunker in the middle on the way in.', hz: [{ t: 'ob', side: 'R', off: 24 }, B(250, -10, 3), B(260, -14, 3), B(270, -8, 3), B(240, -18, 3), B(520, -2, 11)] },
      { par: 4, yd: 455, name: 'Cartgate In', note: 'Sutherland bunker in the fairway. Humps in front of the green.', hz: [B(280, -4, 3.5), { t: 'mound', at: 425, side: 4, r: 10, h: 1.2 }] },
      { par: 4, yd: 418, name: 'Corner of the Dyke', note: 'Railway fence out of bounds right. Principal\'s Nose bunkers in the fairway.', hz: [{ t: 'ob', side: 'R', off: 20 }, B(260, 6, 3), B(268, 10, 3), B(262, 2, 3), GB('F', 4), GB('B', 4)] },
      { par: 4, yd: 495, name: 'Road', legs: [[260, 30]], note: 'Drive over the hotel corner. Road Hole bunker front left, the road just behind the green.', green: { r: 12, shape: 0.6, rot: 0.6 }, hz: [{ t: 'ob', side: 'R', from: 0, to: 225, off: 18 }, { t: 'pot', at: 488, side: -12, r: 3.5 }, { t: 'path', from: 505, to: 520, side: 6, w: 5 }] },
      { par: 4, yd: 356, name: 'Tom Morris', fw: 75, note: 'Over the Swilcan Bridge. Road and out of bounds right. The Valley of Sin waits in front of the green.', hz: [{ t: 'creek', at: 60, w: 5, bridge: true }, { t: 'ob', side: 'R', off: 40 }, { t: 'hollow', at: 340, side: -5, r: 12, depth: 1.6 }, { t: 'prop', kind: 'town', green: true, pos: 'B', gap: 55 }] }
    ]
  },
  {
    id: 'pebble', name: 'Pebble Beach Golf Links', where: 'Pebble Beach, California', style: 'coastal', backdrop: 'sea',
    how: 'Par and yards from published scorecards (back tees). The ocean holes (4 to 10, 17 and 18) are placed on the right side of the coast. Inland holes and green shapes are simplified.',
    holes: [
      { par: 4, yd: 380, legs: [[235, 40]], note: 'Dogleg right round a stand of cypress, bunkers left at the corner. Cut it if you can carry the trees.', hz: [{ t: 'corner', leg: 0, what: 'pines', kind: 'cypress', r: 18, h: 14 }, B(245, -20, 5), B(225, -16, 4), GB('FR', 5), GB('L', 4)] },
      { par: 5, yd: 511, note: 'A barranca crosses the fairway short of the green.', hz: [{ t: 'creek', at: 430, w: 7 }, GB('FL', 6), GB('R', 5)] },
      { par: 4, yd: 404, legs: [[235, -38]], note: 'Dogleg left over a barranca, trees on the left corner and three bunkers right through the fairway.', hz: [{ t: 'creek', at: 95, w: 6, angle: 6 }, { t: 'corner', leg: 0, what: 'pines', kind: 'cypress', r: 16, h: 14 }, B(250, 22, 4), B(262, 24, 4), B(274, 22, 4), GB('R', 5)] },
      { par: 4, yd: 331, note: 'First look at the ocean, all down the right.', hz: [{ t: 'ocean', side: 'R', off: 22 }, B(230, -14, 5), GB('L', 4), GB('FR', 4)] },
      { par: 3, yd: 195, note: 'Cliff and ocean right.', hz: [{ t: 'ocean', side: 'R', off: 22 }, GB('L', 5)] },
      { par: 5, yd: 523, legs: [[300, -10]], elev: 9, note: 'Second shot climbs a hill with the cliff all along the right.', hz: [{ t: 'ocean', side: 'R', off: 24 }, B(280, -15, 6), GB('L', 5)] },
      { par: 3, yd: 109, elev: -12, note: 'Tiny green, ocean left, right and long.', green: { r: 9, shape: 1.4 }, hz: [{ t: 'ocean', side: 'R', from: 40, off: 12 }, { t: 'ocean', side: 'L', from: 80, off: 18 }, { t: 'pond', at: 135, side: 0, rx: 40, rd: 10 }, GB('F', 4), GB('L', 3), GB('R', 3)] },
      { par: 4, yd: 428, note: 'Blind drive, then a second shot over a chasm of ocean to a small green.', green: { r: 11 }, hz: [{ t: 'ocean', side: 'R', off: 20 }, { t: 'creek', at: 325, w: 88, angle: -20, len: 75, wig: 5 }, GB('FL', 4)] },
      { par: 4, yd: 505, note: 'Long par 4 along the cliff edge.', hz: [{ t: 'ocean', side: 'R', off: 20 }, GB('L', 5)] },
      { par: 4, yd: 495, note: 'Cliff and beach right, fairway tilts toward the ocean.', hz: [{ t: 'ocean', side: 'R', off: 20 }, GB('FL', 5)], amp: 1.6 },
      { par: 4, yd: 390, elev: 5, hz: [B(240, 15, 5), GB('L', 4)] },
      { par: 3, yd: 202, hz: [GB('F', 6), GB('L', 4)] },
      { par: 4, yd: 445, hz: [B(250, -15, 7), GB('R', 5)] },
      { par: 5, yd: 580, legs: [[300, 48]], note: 'A hard dogleg right, then uphill to a raised, two-tier green with a deep bunker in front. Out of bounds right off the tee; two big bunkers in the corner.', hz: [{ t: 'ob', side: 'R', from: 0, to: 215, off: 26 }, { t: 'corner', leg: 0, what: 'sand', r: 8, gap: 1 }, B(290, -22, 5), GB('F', 5), GB('B', 4)] },
      { par: 4, yd: 397, elev: -3, hz: [B(255, -15, 6), GB('FR', 5)] },
      { par: 4, yd: 403, legs: [[245, 30]], note: 'Dogleg right with a lone cypress at the corner and bunkers on the right, then a sandy barranca to carry before a tilted green.', hz: [{ t: 'tree', at: 245, side: 22, h: 15, r: 6, kind: 'cypress' }, B(232, 20, 5), { t: 'creek', at: 300, w: 4, angle: 25 }, GB('FL', 5)] },
      { par: 3, yd: 208, note: 'Hourglass green with the ocean behind and left.', green: { r: 16, shape: 0.55, rot: 0.6 }, hz: [{ t: 'ocean', side: 'L', from: 160, off: 20 }, { t: 'ocean', side: 'R', from: 230, off: 0 }, GB('F', 7), GB('B', 4)] },
      { par: 5, yd: 543, legs: [[260, -15], [420, -10]], note: 'The ocean runs the whole way down the left. Tree in the right of the fairway.', hz: [{ t: 'ocean', side: 'L', off: 25 }, { t: 'tree', at: 250, side: 14, h: 15, r: 4.5 }, GB('L', 4), GB('R', 5)] }
    ]
  },
  {
    id: 'famous', name: 'Famous par 3s', where: 'Four signature holes', style: 'coastal',
    how: 'Four well-known short holes built from their published yardages and hole guides: Sawgrass 17, Augusta 12, Pebble Beach 7 and Royal Troon 8. Shapes are simplified.',
    holes: [
      { par: 3, yd: 137, name: 'Island Green (TPC Sawgrass 17)', note: 'All carry to an island. One small bunker on the front right.', green: { r: 14, shape: 0.85 }, trees: 0.3, hz: [{ t: 'island', m: 6 }, { t: 'pond', at: 95, side: 0, rx: 34, rd: 56 }, GB('FR', 3)] },
      { par: 3, yd: 155, name: 'Golden Bell (Augusta 12)', note: 'Rae\'s Creek in front, a shallow wide green, bunkers front and back.', green: { r: 18, shape: 0.42, rot: 0.25 }, trees: 1.2, hz: [{ t: 'creek', at: 124, w: 9, angle: 6, wig: 2 }, GB('F', 5), GB('BL', 5), GB('BR', 4)] },
      { par: 3, yd: 109, name: 'Pebble Beach 7', elev: -12, note: 'Straight downhill to a tiny green with the ocean all round.', green: { r: 9, shape: 1.4 }, hz: [{ t: 'ocean', side: 'R', from: 40, off: 12 }, { t: 'ocean', side: 'L', from: 80, off: 18 }, { t: 'pond', at: 135, side: 0, rx: 40, rd: 10 }, GB('F', 4), GB('L', 3), GB('R', 3)] },
      { par: 3, yd: 123, name: 'Postage Stamp (Royal Troon 8)', elev: 3, note: 'A narrow green on a dune, five deep bunkers round it.', green: { r: 11, shape: 2.2 }, trees: 0.1, hz: [GB('L', 4), GB('R', 4), GB('FL', 3), GB('FR', 3), GB('B', 3), { t: 'mound', green: true, side: -20, r: 10, h: 3 }, { t: 'mound', green: true, side: 20, r: 10, h: 3 }] }
    ]
  },
  {
    id: 'margaree', layout: 2, name: 'Margaree Bluffs', where: 'Cape Breton, Nova Scotia', style: 'capebreton', backdrop: 'sea', group: 'traditional',
    how: 'A made-up course inspired by the west coast of Cape Breton: dunes and a river valley going out, then a run along sea cliffs high over the Gulf of St. Lawrence coming home. Golden fescue, wind-bent spruce and fir, and the sea in view from almost every tee. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 396, name: 'Gulf Road', note: 'Downhill from a raised tee to a wide fairway, with the Gulf far off to the left.', teeUp: 6, hz: [{ t: 'mound', at: 230, side: -26, r: 14, h: 3 }, { t: 'pot', at: 248, side: 18 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'R', r: 4 }], green: { r: 13, shape: 1.4, rot: -0.25, tilt: [0.0046, -0.012], tier: [-0.7, 0.35] } },
      { par: 4, yd: 418, name: 'Dune Ridge', note: 'A sharp dogleg left through the dunes, round a thicket of wind-bent spruce and a sand blowout in the corner. Carry them for a short iron in, or play out to the right and come in from 190.', legs: [[192, -58]], hz: [{ t: 'corner', leg: 0, what: 'pines', kind: 'spruce', r: 24, h: 15 }, { t: 'corner', leg: 0, what: 'sand', r: 9, gap: -2 }, { t: 'trees', side: 'R', from: 170, to: 250, off: 20 }, { t: 'mound', at: 150, side: 30, r: 16, h: 4 }, { t: 'mound', at: 260, side: 34, r: 18, h: 5 }, { t: 'pot', at: 228, side: 22 }, { t: 'pot', at: 175, side: -24 }, { t: 'mound', green: true, side: -24, dd: -10, r: 12, h: 3.5 }, { t: 'gbunker', pos: 'FR', r: 4 }], green: { r: 15, shape: 1.18, rot: 0.22, tilt: [0.0039, -0.0088], ff: 0.34 } },
      { par: 3, yd: 168, name: 'Marram', note: 'A green set down among the dunes, with sand on both sides.', green: { r: 14, shape: 1.27, rot: 0.24, tilt: [0.0035, -0.0116], ridge: [1.7, 0.33] }, hz: [{ t: 'mound', green: true, side: -22, r: 12, h: 4 }, { t: 'mound', green: true, side: 24, dd: 6, r: 12, h: 4.5 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'gbunker', pos: 'R', r: 4 }, { t: 'gbunker', pos: 'FR', r: 3 }] },
      { par: 5, yd: 548, name: 'Margaree Run', note: 'Down into the river valley. The river crosses at the end of the drive zone; lay up short of it or carry it to set up a go at the green.', elev: -8, legs: [[330, 16]], hz: [{ t: 'creek', at: 285, w: 12, angle: 10, wig: 6 }, { t: 'pond', at: 300, side: -34, rx: 22, rd: 30 }, { t: 'trees', side: 'L', off: 30 }, { t: 'trees', side: 'R', off: 32 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'gbunker', pos: 'BR', r: 4 }], green: { r: 14, shape: 1.16, rot: 0.51, tilt: [-0.0083, -0.0105] } },
      { par: 4, yd: 384, name: 'Spruce Gap', note: 'One tall, wind-bent spruce stands in the left half of the landing area, where the hole bends left. Shape it round the tree, or play right. A moose sometimes wanders across short of it: wait for it, or play over it.', legs: [[235, -14]], hz: [{ t: 'moose', at: 150, ph: 0 }, { t: 'pot', at: 222, side: 16 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'tree', at: 240, side: -7, h: 21, r: 5, kind: 'spruce' }, { t: 'trees', side: 'R', off: 24 }], green: { r: 16, shape: 1.4, rot: -0.15, tilt: [0.0055, -0.0091] } },
      { par: 4, yd: 412, name: 'First Look', note: 'Up onto the bluffs and the first full view of the Gulf: the cliffs fall away down the left side.', teeUp: 7, perch: true, fwStart: 40, hz: [{ t: 'ocean', side: 'L', from: -160, off: 20, offTee: 11, cliff: 22, stacks: [170, 300] }, { t: 'pot', at: 255, side: 14 }, { t: 'gbunker', pos: 'FR', r: 4 }, { t: 'gbunker', pos: 'BL', r: 4 }], green: { r: 13, shape: 1.03, rot: -0.09, tilt: [0.0085, -0.01], tier: [0.9, 0.36] } },
      { par: 3, yd: 204, name: 'Over the Marsh', note: 'All carry over a wetland of reeds and still water, to a long green.', green: { r: 13, shape: 1.4, rot: -0.53, tilt: [0.0012, -0.0125] }, hz: [{ t: 'pond', at: 110, side: 0, rx: 34, rd: 40 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'mound', green: true, side: 22, r: 10, h: 3 }] },
      { par: 4, yd: 362, name: 'The Saddle', note: 'Uphill to a green in a saddle between two dunes. Short is fine; long falls away.', elev: 6, hz: [{ t: 'mound', green: true, side: -24, r: 14, h: 5 }, { t: 'mound', green: true, side: 24, r: 14, h: 5 }, { t: 'pot', at: 230, side: -10 }, { t: 'pot', at: 236, side: 9 }, { t: 'gbunker', pos: 'F', r: 3 }], green: { r: 14, shape: 0.97, rot: 0.49, tilt: [-0.0023, -0.0105], ridge: [0.7, 0.35] } },
      { par: 4, yd: 428, name: 'Cliff Edge', note: 'Along the cliff top, bending left round a bay of the Gulf to a green out on its own point. Carry the bay for a short iron onto the point, or play out to the right and come in from further back.', teeUp: 7, perch: true, fwStart: 45, legs: [[215, -38]], hz: [{ t: 'ocean', side: 'L', from: -160, off: 18, offTee: 11, cliff: 30, stacks: [120] }, { t: 'ocean', side: 'L', from: 160, to: 268, off: -4, cliff: 26, shape: 0.3 }, { t: 'ocean', side: 'R', from: 372, off: 24, cliff: 30 }, { t: 'pot', at: 248, side: 22 }, { t: 'gbunker', pos: 'L', r: 3 }, { t: 'gbunker', pos: 'B', r: 3 }, { t: 'mound', at: 300, side: 34, r: 16, h: 3 }], green: { r: 15, shape: 0.95, rot: -0.11, tilt: [-0.0025, -0.0114] } },
      { par: 4, yd: 402, name: 'Turn for Home', note: 'Back inland, bending right round a highland lake. Bite off some of the lake for a shorter shot in, or play out to the left. A moose likes this fairway.', legs: [[208, 40]], hz: [{ t: 'moose', at: 140, ph: 40 }, { t: 'corner', leg: 0, what: 'water', r: 28, long: 1.5, gap: 1 }, { t: 'trees', side: 'L', from: 175, to: 250, off: 22 }, { t: 'pot', at: 222, side: -16 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'gbunker', pos: 'R', r: 4 }], green: { r: 14, shape: 1.17, rot: 0.14, tilt: [0.0073, -0.0096], ff: 0.4 } },
      { par: 5, yd: 540, name: 'Highland View', note: 'A long downhill par 5 toward the hills, turning sharp left round a stand of tall spruce. Carry the spruce and the hole is reachable in two; play out to the corner and it is a three-shot hole.', elev: -12, legs: [[190, -56]], hz: [{ t: 'corner', leg: 0, what: 'pines', r: 27, kind: 'spruce', h: 19 }, { t: 'trees', side: 'R', from: 165, to: 260, off: 22 }, { t: 'trees', side: 'L', from: 260, off: 30 }, { t: 'pot', at: 214, side: 18 }, { t: 'pot', at: 430, side: -14 }, { t: 'gbunker', pos: 'FR', r: 5 }], green: { r: 16, shape: 1.23, rot: 0.02, tilt: [0.0052, -0.0165] } },
      { par: 3, yd: 162, name: 'Kettle Cove', note: 'From a bluff, all carry across a cove to a green set down in a hollow on the far headland, with a sea arch below it on the left. Short and right stays dry.', teeUp: 9, perch: true, green: { r: 14, shape: 1.15, rot: -0.12, up: -2, tilt: [-0.0001, 0.0135] }, hz: [{ t: 'ocean', side: 'L', from: 16, to: 128, off: -24, cliff: 22, shape: 0.25 }, { t: 'ocean', side: 'L', from: 134, off: 17, cliff: 24, arch: 168 }, { t: 'gbunker', pos: 'R', r: 3 }, { t: 'gbunker', pos: 'BR', r: 3 }] },
      { par: 4, yd: 352, name: 'The Chasm', note: 'From the high tee you look straight across a chasm that cuts in from the sea, and the hole swings right beyond it. Fly the edge of the chasm for a wedge in, or play right over the land bridge past the spruce.', teeUp: 9, perch: true, fwStart: 40, legs: [[110, 30]], hz: [{ t: 'ocean', side: 'L', from: -160, off: 24, offTee: 11, cliff: 26 }, { t: 'ocean', side: 'L', from: 140, to: 222, off: -13, cliff: 24, shape: 0.15 }, { t: 'stand', at: 205, side: 34, r: 10, kind: 'spruce', h: 15 }, { t: 'mound', at: 175, side: 30, r: 16, h: 3 }, { t: 'pot', at: 252, side: 12 }, { t: 'gbunker', pos: 'FL', r: 3 }, { t: 'gbunker', pos: 'BR', r: 3 }], green: { r: 14, shape: 1.05, rot: -0.13, tilt: [0.0059, -0.0057], tier: [1.3, 0.25] } },
      { par: 4, yd: 418, name: 'The Outcrop', note: 'The highest tee on the course, with the coast laid out below on the right and a sea arch beside the landing area. Downhill to a rocky outcrop ringed by bunkers. Go left of it to stay well clear of the cliffs.', teeUp: 9, perch: true, fwStart: 45, elev: -12, hz: [{ t: 'ocean', side: 'R', from: -160, off: 26, offTee: 12, cliff: 24, arch: 205, stacks: [330] }, { t: 'mound', at: 245, side: 2, r: 12, h: 3.5 }, { t: 'pot', at: 232, side: -6 }, { t: 'pot', at: 236, side: 9 }, { t: 'pot', at: 258, side: -4 }, { t: 'pot', at: 260, side: 8 }, { t: 'gbunker', pos: 'FR', r: 4 }, { t: 'gbunker', pos: 'BL', r: 4 }], green: { r: 14, shape: 0.94, rot: -0.51, tilt: [0.0026, 0.0137], ff: 0.32 } },
      { par: 5, yd: 508, name: 'Sea Road', note: 'From a knoll on the cliff edge, out along the cliffs past a sea arch, then the hole bends hard left round a bay. Drive down the left and a second shot over the bay gets home in two; the safe way round the bay to the right takes three.', teeUp: 7, perch: true, fwStart: 45, legs: [[262, -52]], hz: [{ t: 'ocean', side: 'L', from: -160, off: 19, offTee: 10, cliff: 26, arch: 135, stacks: [200] }, { t: 'ocean', side: 'L', from: 215, to: 345, off: -8, cliff: 24, shape: 0.3 }, { t: 'trees', side: 'R', from: 240, to: 330, off: 22 }, { t: 'pot', at: 250, side: 16 }, { t: 'pot', at: 420, side: 14 }, { t: 'gbunker', pos: 'FR', r: 4 }], green: { r: 15, shape: 1.21, rot: -0.43, tilt: [0.0126, -0.0111], ridge: [1.5, 0.35] } },
      { par: 3, yd: 176, name: 'The Point', teeUp: 8, perch: true, note: 'A cliff-top par 3: the green sits out on a point over the Gulf, with sea on both sides and behind. A mid iron, if the wind lets you.', green: { r: 14, shape: 1.2, rot: 0.31, tilt: [-0.0069, -0.0069] }, hz: [{ t: 'ocean', side: 'L', from: -160, off: 17, offTee: 10, cliff: 32 }, { t: 'ocean', side: 'R', from: 150, off: 18, cliff: 32 }, { t: 'gbunker', pos: 'FL', r: 2.5 }, { t: 'gbunker', pos: 'R', r: 3 }] },
      { par: 4, yd: 398, name: 'Over the Drop', teeUp: 7, perch: true, fwStart: 40, note: 'From a knoll on the cliff edge, downhill with the cliffs down the right. A fade that holds its line is perfect; one that keeps going finds the Gulf.', elev: -10, legs: [[240, 18]], hz: [{ t: 'ocean', side: 'R', from: -160, off: 20, offTee: 11, cliff: 28, stacks: [210] }, { t: 'pot', at: 245, side: -16 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'L', r: 3 }], green: { r: 13, shape: 0.85, rot: 0.14, tilt: [0.0047, -0.0115] } },
      { par: 4, yd: 446, name: 'Last Light', note: 'The home hole bends left round a bay of the Gulf. The more of the bay you dare to carry, the shorter the way home; the safe line is out to the right. An angled green that opens up from the right.', teeUp: 8, perch: true, fwStart: 40, legs: [[222, -46]], green: { r: 14, shape: 1.3, rot: 0.6, tilt: [0.0013, 0.0167], tier: [-1.1, 0.29] }, hz: [{ t: 'ocean', side: 'L', from: -160, off: 13, offTee: 10, cliff: 20, shape: 0.4 }, { t: 'ocean', side: 'L', from: 135, to: 262, off: -7, cliff: 20, shape: 0.3 }, { t: 'trees', side: 'R', from: 190, to: 280, off: 22 }, { t: 'pot', at: 270, side: 18 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'gbunker', pos: 'BR', r: 4 }] }
    ]
  },
  {
    id: 'lavapoint', layout: 2, name: 'Lava Point', where: 'Kona coast, Hawaii', style: 'hawaii', backdrop: 'sea', group: 'tropical',
    how: 'A made-up course inspired by the lava coasts of Hawaii\'s Big Island: bright green fairways cut through fields of black lava rock, coconut palms and monkeypod trees, the Pacific along the shore and green ridges inland. A ball in the lava rock is lost: one stroke and a drop. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 392, name: 'Black Rock', note: 'Out through the lava. A tongue of black rock runs in from the right across most of the landing area. Play left of it, or carry it all.', hz: [{ t: 'lava', at: 236, side: 18, rx: 40, rd: 22, rot: 0.5 }, { t: 'bunker', at: 225, side: -20, r: 6 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'R', r: 4 }], green: { r: 16, shape: 0.92, rot: -0.01, tilt: [0.0086, -0.0111] } },
      { par: 5, yd: 512, name: 'Ridge View', note: 'Uphill toward the green ridges in a gentle S. A tongue of black lava pokes into the left of the landing area: carry it to set up a go in two, or play right of it.', elev: 6, legs: [[245, -14], [400, 12]], hz: [{ t: 'trees', side: 'R', from: 165, to: 250, off: 22 }, { t: 'lava', at: 430, side: -30, rx: 18, rd: 14 }, { t: 'bunker', at: 215, side: 20, r: 6 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'lava', at: 240, side: -13, rx: 15, rd: 11 }], green: { r: 17, shape: 0.86, rot: 0.48, tilt: [0.009, -0.0097], ridge: [0.7, 0.26] } },
      { par: 3, yd: 182, name: 'Tide Pool', note: 'All carry over an inlet of the sea to a green on the far shore.', green: { r: 14, shape: 0.98, rot: -0.35, tilt: [-0.0102, -0.0117] }, teeUp: 3, hz: [{ t: 'ocean', side: 'L', from: 30, to: 150, off: -32, drop: 2.5, beach: 6 }, { t: 'gbunker', pos: 'B', r: 4 }, { t: 'gbunker', pos: 'R', r: 3 }] },
      { par: 4, yd: 412, name: 'Lava Walls', note: 'A sharp dogleg right with black lava in the corner and palms through it. Carry the lava for a wedge in, or lay up to the corner.', legs: [[190, 58]], hz: [{ t: 'corner', leg: 0, what: 'lava', r: 26, long: 1.4 }, { t: 'trees', side: 'L', from: 165, to: 250, off: 20 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'BR', r: 4 }], green: { r: 15, shape: 1.28, rot: 0, tilt: [-0.01, -0.0139], ff: 0.32 } },
      { par: 4, yd: 372, name: 'Turtle Beach', teeUp: 7, note: 'Along a sandy beach where sea turtles come in to rest, the sea down the right. Hug the beach for the short way in, or play left and come in from further back.', legs: [[240, 12]], hz: [{ t: 'ocean', side: 'R', from: -40, off: 38, beach: 10 }, { t: 'trees', side: 'L', from: 170, to: 250, off: 22 }, { t: 'gbunker', pos: 'L', r: 4 }], green: { r: 15, shape: 1.39, rot: -0.56, tilt: [0.0115, -0.0137] } },
      { par: 3, yd: 205, name: 'Point Break', note: 'To a green out on a point of black lava, the sea on three sides.', green: { r: 15, shape: 1.42, rot: 0.32, tilt: [-0.0059, -0.0138] }, teeUp: 4, hz: [{ t: 'ocean', side: 'L', from: -60, off: 22, cliff: 4 }, { t: 'ocean', side: 'R', from: 110, off: 24, cliff: 4 }, { t: 'gbunker', pos: 'FL', r: 4 }] },
      { par: 5, yd: 545, name: 'Long Flow', note: 'An old lava flow crosses the fairway on a slant at the second shot, then runs down the left to the green. Carry it or lay up short.', legs: [[300, 10]], hz: [{ t: 'lava', at: 330, side: 0, rx: 50, rd: 20, rot: -0.45 }, { t: 'lava', side: 'L', from: 380, to: 520, off: 24 }, { t: 'bunker', at: 250, side: 22, r: 6 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'gbunker', pos: 'BL', r: 4 }], green: { r: 17, shape: 1.09, rot: -0.32, tilt: [0.0076, -0.0107], tier: [-0.6, 0.33] } },
      { par: 4, yd: 402, name: 'Coconut Grove', note: 'A grove of tall coconut palms splits the fairway. The left side is narrow but opens up the green; the right is wide and longer.', legs: [[262, -28]], hz: [{ t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'FR', r: 4 }, { t: 'stand', at: 234, side: -6, r: 11, h: 18, kind: 'palm', isle: true }], fw: 70, green: { r: 15, shape: 1.05, rot: 0.27, tilt: [-0.0048, -0.0092], ff: 0.42 } },
      { par: 4, yd: 428, name: 'Sunset', note: 'Home round a bay of the Pacific, the sea all down the left and whales offshore in winter. The more of the bay you carry, the shorter the way in; the safe line is out to the right, past the lava.', legs: [[205, -46]], hz: [{ t: 'ocean', side: 'L', from: -60, off: 30, beach: 8 }, { t: 'ocean', side: 'L', from: 130, to: 262, off: 3, beach: 6, drop: 2.5 }, { t: 'lava', at: 250, side: 38, rx: 20, rd: 16 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'gbunker', pos: 'BR', r: 4 }], green: { r: 16, shape: 1.23, rot: 0.45, tilt: [0.0044, 0.0134], ridge: [-1.5, 0.29] } }
    ]
  },
  {
    id: 'corallagoon', layout: 2, name: 'Coral Lagoon', where: 'Coral Coast, Fiji', style: 'fiji', backdrop: 'sea', group: 'tropical',
    how: 'A made-up course inspired by Fiji\'s Coral Coast: white sand beaches, a turquoise lagoon inside the reef, palms leaning out over the water and rolling green hills inland. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 378, name: 'Lagoon Start', note: 'Beside the lagoon, a white beach all down the left.', hz: [{ t: 'ocean', side: 'L', from: -60, off: 36, beach: 12 }, { t: 'bunker', at: 230, side: 20, r: 6 }, { t: 'gbunker', pos: 'FR', r: 4 }], green: { r: 15, shape: 1.31, rot: 0.53, tilt: [-0.0057, -0.0105] } },
      { par: 4, yd: 402, name: 'Reef Run', note: 'The reef breaks on the right, and a lagoon inlet cuts in across the fairway short of the green. Lay up short of it or carry it.', legs: [[250, -8]], hz: [{ t: 'ocean', side: 'R', from: -40, to: 300, off: 32, beach: 10 }, { t: 'ocean', side: 'R', from: 300, to: 345, off: -14, beach: 6, drop: 2.5 }, { t: 'ocean', side: 'R', from: 345, off: 30, beach: 8 }, { t: 'bunker', at: 240, side: -20, r: 6 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'gbunker', pos: 'BR', r: 3 }], green: { r: 13, shape: 1.25, rot: 0.03, tilt: [0.0002, -0.0153] } },
      { par: 3, yd: 158, name: 'Coral Isle', note: 'From a raised tee to a green on a little island of white sand and palms in the lagoon.', teeUp: 6, green: { r: 13, shape: 1.07, rot: 0.3, tilt: [-0.0041, -0.0123], tier: [-1.2, 0.34] }, hz: [{ t: 'island', m: 30, beach: 5 }, { t: 'ocean', side: 'L', from: -60, off: 46, beach: 12 }] },
      { par: 5, yd: 520, name: 'Mangrove Creek', note: 'A double dogleg: right round a mangrove thicket, then back left round a lagoon pond. Cut both corners to get home in two.', legs: [[192, 56], [365, -44]], hz: [{ t: 'corner', leg: 0, what: 'pines', kind: 'canopy', r: 25, h: 14 }, { t: 'corner', leg: 1, what: 'water', r: 20, long: 1.4 }, { t: 'gbunker', pos: 'FL', r: 5 }], green: { r: 15, shape: 0.99, rot: 0.19, tilt: [-0.0097, -0.0121] } },
      { par: 4, yd: 372, name: 'Hill Top', note: 'Inland and uphill, bending right, with one tall palm leaning over the right side of the landing area. Draw it round the palm, carry it, or lay back short of it.', elev: 8, teeUp: 4, legs: [[240, 22]], hz: [{ t: 'tree', at: 228, side: 10, h: 20, r: 6, kind: 'palm' }, { t: 'trees', side: 'L', off: 28 }, { t: 'bunker', at: 232, side: -20, r: 6 }, { t: 'gbunker', pos: 'F', r: 3 }, { t: 'gbunker', pos: 'BL', r: 4 }], green: { r: 15, shape: 1.4, rot: 0.49, tilt: [0.007, -0.0019], ridge: [1, 0.3] } },
      { par: 3, yd: 192, name: 'Ocean Shelf', note: 'Down to a green on a shelf above the beach. The lagoon runs down the left and round the back.', teeUp: 5, green: { r: 14, shape: 1.28, rot: 0.48, tilt: [-0.0043, -0.0066] }, hz: [{ t: 'ocean', side: 'L', from: -60, off: 18, beach: 6 }, { t: 'gbunker', pos: 'R', r: 4 }] },
      { par: 4, yd: 314, name: 'Two Coves', note: 'Short enough to drive, between two sandy coves that pinch in at the green. Go for it over the coves, or lay up with an iron and pitch on.', hz: [{ t: 'ocean', side: 'L', from: 150, to: 300, off: 22, beach: 8 }, { t: 'ocean', side: 'R', from: 190, to: 320, off: 24, beach: 8 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'FR', r: 4 }], green: { r: 13, shape: 0.9, rot: -0.59, tilt: [0.0086, -0.003], ff: 0.32 } },
      { par: 5, yd: 515, name: 'Long Lagoon', note: 'Reachable in two, but an arm of the lagoon runs right across the front of the green. Go for it over the water, or lay up and pitch on.', legs: [[260, 14]], hz: [{ t: 'trees', side: 'L', from: 170, to: 260, off: 22 }, { t: 'bunker', at: 380, side: -20, r: 7 }, { t: 'gbunker', pos: 'L', r: 5 }, { t: 'pond', at: 483, side: 0, rx: 26, rd: 11 }], green: { r: 15, shape: 1.25, rot: -0.31, tilt: [0.0083, -0.0082] } },
      { par: 4, yd: 426, name: 'Home Beach', note: 'Home along the white beach, the reef beyond it on the left. Hug the beach for the shorter way in; a lagoon inlet guards the front right of the green.', legs: [[245, -14]], hz: [{ t: 'ocean', side: 'L', from: -60, off: 32, beach: 14 }, { t: 'trees', side: 'R', from: 180, to: 270, off: 22 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'gbunker', pos: 'BR', r: 4 }, { t: 'pond', at: 400, side: 14, rx: 14, rd: 10 }], green: { r: 15, shape: 1.31, rot: -0.12, tilt: [-0.0062, -0.0073] } }
    ]
  },
  {
    id: 'hiddencove', layout: 2, name: 'Hidden Cove', where: 'A tropical island', style: 'cove', backdrop: 'sea', group: 'tropical',
    how: 'A made-up course in a jungle cove: tree ferns and palms, waterfalls down rock walls, and shots across the bay. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 362, name: 'Jungle Gate', note: 'Out through the jungle, toward a waterfall behind the green.', hz: [{ t: 'trees', side: 'L', off: 24 }, { t: 'trees', side: 'R', off: 26 }, { t: 'prop', kind: 'waterfall', fall: 'tall', s: 1.5, green: true, pos: 'B', gap: 26 }, { t: 'gbunker', pos: 'FL', r: 4 }], green: { r: 15, shape: 1.43, rot: -0.42, tilt: [-0.0083, -0.0005], tier: [-1.2, 0.32] } },
      { par: 3, yd: 176, name: 'Across the Bay', note: 'All carry across the bay to a green on the far side.', teeUp: 4, green: { r: 14, shape: 0.95, rot: -0.51, tilt: [0.003, -0.0128], tier: [-0.1, 0.38] }, hz: [{ t: 'ocean', side: 'L', from: 25, to: 150, off: -34, beach: 6, drop: 3 }, { t: 'gbunker', pos: 'B', r: 4 }] },
      { par: 4, yd: 396, name: 'The Falls', note: 'Bends right round a wall of jungle, then a stream crosses short of the green. Cut some of the jungle for a wedge over the stream, or play left and come in longer.', legs: [[210, 40]], hz: [{ t: 'corner', leg: 0, what: 'pines', kind: 'jungle', r: 25, h: 18 }, { t: 'creek', at: 345, w: 7, angle: -6, bridge: true }, { t: 'trees', side: 'L', from: 165, to: 250, off: 22 }, { t: 'gbunker', pos: 'L', r: 4 }], green: { r: 13, shape: 1.1, rot: -0.22, tilt: [-0.0082, -0.0081], ridge: [-1.6, 0.25] } },
      { par: 5, yd: 510, name: 'Canopy', teeUp: 7, note: 'A sharp dogleg left under tall trees. Carry the corner of the canopy and you can reach in two; go round it and it is three.', legs: [[190, -58]], trees: 0.8, hz: [{ t: 'corner', leg: 0, what: 'pines', kind: 'canopy', r: 26, h: 16 }, { t: 'trees', side: 'R', from: 165, to: 260, off: 22 }, { t: 'trees', side: 'L', from: 260, off: 26 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'gbunker', pos: 'BL', r: 3 }], green: { r: 17, shape: 1.32, rot: 0.32, tilt: [0.0095, -0.0148] } },
      { par: 3, yd: 152, name: 'Lagoon Pool', note: 'Over a still jungle pool to a green on the far bank.', green: { r: 13, shape: 1.33, rot: 0.19, tilt: [-0.0028, -0.0111] }, hz: [{ t: 'pond', at: 95, side: 0, rx: 22, rd: 24 }, { t: 'gbunker', pos: 'R', r: 4 }] },
      { par: 4, yd: 382, name: 'Cliff Path', note: 'Along a cliff over the cove, bending left toward the sea, with one tall palm on the left of the landing area. Everything kicks toward the sea.', teeUp: 3, legs: [[235, -22]], hz: [{ t: 'ocean', side: 'L', from: -60, off: 26, cliff: 12 }, { t: 'tree', at: 225, side: -9, h: 20, r: 6, kind: 'palm' }, { t: 'bunker', at: 232, side: 18, r: 6 }, { t: 'gbunker', pos: 'R', r: 4 }], green: { r: 14, shape: 1.15, rot: 0.08, tilt: [-0.0071, -0.012], tier: [0.9, 0.36] } },
      { par: 4, yd: 332, name: 'Bay Carry', note: 'Drive across a corner of the bay. The longer the carry, the shorter the second.', legs: [[170, -14]], hz: [{ t: 'ocean', side: 'L', from: 30, to: 180, off: -22, drop: 2.5, beach: 6 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'BR', r: 3 }], green: { r: 16, shape: 1.44, rot: -0.07, tilt: [0.0118, -0.0132] } },
      { par: 3, yd: 198, name: 'Twin Falls', note: 'Two waterfalls pour into a pool that wraps round the front of a wide, shallow green. Carry the pool.', green: { r: 15, shape: 1.3, rot: -0.17, tilt: [-0.0042, -0.0162], ridge: [0.8, 0.32] }, hz: [{ t: 'pond', at: 168, side: 0, rx: 30, rd: 12 }, { t: 'prop', kind: 'waterfall', fall: 'step', s: 1.5, green: true, pos: 'BL', gap: 20 }, { t: 'prop', kind: 'waterfall', fall: 'wide', s: 1.3, green: true, pos: 'BR', gap: 22 }, { t: 'gbunker', pos: 'F', r: 4 }] },
      { par: 5, yd: 505, name: 'Home Cove', note: 'Back along the cove, the sea down the right. A grove of jungle splits the landing area: the right side is narrow but sets up a go in two, the left is safe and longer.', legs: [[266, 26]], hz: [{ t: 'ocean', side: 'R', from: -60, off: 34, beach: 10 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'stand', at: 240, side: 6, r: 11, h: 20, kind: 'jungle', isle: true }, { t: 'trees', side: 'L', off: 26 }], fw: 70, green: { r: 17, shape: 1.32, rot: -0.35, tilt: [0.0037, -0.0072] } }
    ]
  },
  {
    id: 'holly', layout: 2, name: 'Holly Hills', where: 'A Christmas course · 9 holes', style: 'winter', theme: 'christmas',
    how: 'A made-up Christmas course: snow in the rough, snowdrifts for bunkers, and frozen ponds the ball skates across. Snowmen, candy canes, presents and a gingerbread house are solid, so the ball bounces off them. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 372, name: 'The Big Snowman', note: 'A big snowman stands in the left half of the landing area, and the hole bends gently right past him. Go right for the open line, or carry him to shorten it.', hz: [{ t: 'prop', kind: 'snowman', at: 240, side: -8, s: 1.9 }, { t: 'gbunker', pos: 'L', r: 5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BR', gap: 5 }], legs: [[250, 14]], green: { r: 16, shape: 1.33, rot: 0.16, tilt: [-0.0116, -0.0027], ff: 0.4 } },
      { par: 4, yd: 364, name: 'Frozen Stream', legs: [[250, -16]], note: 'A frozen stream cuts across the fairway on a slant, so the longer you go left the further you carry. A drive that lands on the ice skates on.', hz: [{ t: 'prop', kind: 'gifts', at: 318, side: -4, s: 1.4 }, { t: 'pond', at: 238, side: 0, rx: 52, rd: 8, rot: 0.55, ice: true }, { t: 'bunker', at: 200, side: 18, r: 6 }, { t: 'gbunker', pos: 'FL', r: 5 }], green: { r: 15, shape: 1.37, rot: -0.28, tilt: [-0.0104, 0.0046] } },
      { par: 3, yd: 152, name: 'The Skating Pond', note: 'A frozen pond wraps round the front of the green, and a runaway sleigh has crashed nose first through the ice. Land on the ice and the ball skates on.', green: { r: 14, shape: 0.96, rot: 0.11, tilt: [0.0096, -0.0129] }, hz: [{ t: 'pond', at: 108, side: -2, rx: 30, rd: 20, ice: true }, { t: 'prop', kind: 'sleigh', at: 104, side: -9, s: 1.5, rot: 0.7, pitch: 22, roll: -8, lift: -0.9 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BL', gap: 4 }] },
      { par: 5, yd: 505, name: 'Candy Cane Lane', legs: [[192, 56]], note: 'A sharp dogleg right round a stand of snowy firs, candy canes all the way. Fly the firs and the striped jelly pad on the far side bounces the ball high and on, maybe home in two; go round and it is three.', hz: [{ t: 'corner', leg: 0, what: 'pines', r: 25, h: 17 }, { t: 'trees', side: 'L', from: 165, to: 250, off: 22 }, { t: 'bounce', at: 262, side: 4, r: 9, long: 1.4 }, { t: 'prop', kind: 'cane', at: 405, side: -5, s: 1.5 }, { t: 'props', kind: 'cane', from: 70, to: 470, every: 36, s: 1.2 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'gbunker', pos: 'R', r: 4 }], green: { r: 15, shape: 1.26, rot: 0.45, tilt: [-0.0052, -0.0163], tier: [-2, 0.26] } },
      { par: 4, yd: 338, name: 'Gingerbread Corner', legs: [[222, -30]], note: 'Dogleg left round a gingerbread house. Carry the roof to cut the corner for a short pitch, or play out to the right and come in from further back.', trees: 1.1, hz: [{ t: 'prop', kind: 'house', at: 206, side: -30, s: 1.6, rot: 0.5 }, { t: 'gbunker', pos: 'R', r: 5 }, { t: 'gbunker', pos: 'BL', r: 4 }], green: { r: 14, shape: 0.86, rot: 0.23, tilt: [0.0043, 0.0083], ff: 0.41 } },
      { par: 3, yd: 138, name: 'Under the Tree', note: 'Down into a snowy bowl under the big tree: land on the slopes and the ball runs down to the green.', teeUp: 2, green: { r: 13, shape: 1.27, rot: -0.39, up: -3, tilt: [0.0014, -0.007] }, hz: [{ t: 'prop', kind: 'xtree', green: true, pos: 'B', gap: 10, s: 1.4 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BL', gap: 4 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BR', gap: 4 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'FR', r: 4 }] },
      { par: 4, yd: 402, name: 'Snowball Fort', legs: [[275, 22]], note: 'Two snow walls across the landing area, with a gap in the middle and room round the ends. Past the walls the hole bends right to the green.', hz: [{ t: 'prop', kind: 'wall', at: 240, side: -13, s: 1.2 }, { t: 'prop', kind: 'wall', at: 240, side: 13, s: 1.2 }, { t: 'prop', kind: 'snowman', at: 300, side: -21 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'gbunker', pos: 'BL', r: 4 }], green: { r: 15, shape: 1.2, rot: 0.3, tilt: [-0.004, -0.0143] } },
      { par: 3, yd: 176, name: 'Present Pile', note: 'You tee off from a rooftop high above the green, with piles of presents round it. It plays shorter than it looks.', teeUp: 14, green: { r: 14, shape: 1.42, rot: 0.06, tilt: [0.0063, -0.0133] }, hz: [{ t: 'prop', kind: 'gifts', at: 20, side: -13, s: 1.6 }, { t: 'prop', kind: 'gifts', at: 22, side: 14, s: 1.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'FL', gap: 2.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'FR', gap: 2.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'B', gap: 3 }, { t: 'prop', kind: 'gift', green: true, pos: 'L', gap: 2, s: 1.3 }, { t: 'prop', kind: 'gift', green: true, pos: 'R', gap: 2, s: 1.3, rot: 0.6 }] },
      { par: 5, yd: 520, name: 'Home for Christmas', legs: [[255, 14], [420, -12]], note: 'A gentle S toward the big tree behind the last green. A frozen pond guards the front: carry it to get home in two, or lay up short and pitch over.', hz: [{ t: 'trees', side: 'R', from: 170, to: 290, off: 24 }, { t: 'prop', kind: 'snowman', at: 250, side: -20, s: 1.3 }, { t: 'prop', kind: 'sleigh', at: 335, side: 19, s: 1.3, rot: 0.4 }, { t: 'pond', at: 494, side: -2, rx: 20, rd: 9, ice: true }, { t: 'bunker', at: 300, side: 15, r: 6 }, { t: 'gbunker', pos: 'R', r: 5 }, { t: 'prop', kind: 'xtree', green: true, pos: 'B', gap: 11, s: 1.4 }], green: { r: 16, shape: 1.21, rot: -0.48, tilt: [0.0017, -0.0093], tier: [0.3, 0.28] } }
    ]
  },
  {
    id: 'fossil', layout: 2, name: 'Fossil Falls', where: 'Dinosaur valley · 9 holes', style: 'jurassic', theme: 'dinosaurs',
    how: 'A made-up dinosaur course. The dinosaurs and the giant rib cages are solid: the ball bounces off them, and you can fly it through the gaps between the ribs. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 380, name: 'Long Neck', note: 'A long-necked dinosaur grazes on the right. A tar pit sits in the left half of the landing area and swallows a ball like water: go right of it, or carry it.', hz: [{ t: 'prop', kind: 'dino', at: 240, side: 34, rot: 1.4 }, { t: 'gbunker', pos: 'L', r: 5 }, { t: 'prop', kind: 'eggs', green: true, pos: 'BR', gap: 4 }, { t: 'quick', at: 236, side: -11, r: 11 }], green: { r: 14, shape: 1.22, rot: 0.16, tilt: [0.0011, 0.0169] } },
      { par: 5, yd: 515, name: 'Rib Cage', note: 'Drive through the giant rib cage, or over it, then the hole turns sharp right round a stand of giant tree ferns. Carry the ferns to reach in two; a dinosaur watches from the left.', legs: [[200, 54]], hz: [{ t: 'prop', kind: 'ribs', at: 120, side: 0 }, { t: 'corner', leg: 0, what: 'pines', r: 24, h: 17 }, { t: 'trees', side: 'L', from: 175, to: 260, off: 22 }, { t: 'prop', kind: 'dino', at: 320, side: -36, rot: -1.3 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'gbunker', pos: 'R', r: 4 }], green: { r: 14, shape: 1.26, rot: -0.11, tilt: [-0.0085, -0.0134], ridge: [-1.6, 0.35] } },
      { par: 3, yd: 162, name: 'Nest Egg', note: 'Down into a giant nest ringed with eggs: land on its slopes and the ball feeds down to the green.', teeUp: 2, green: { r: 14, shape: 1.15, rot: 0.39, up: -2.5, tilt: [0.0087, -0.0131] }, hz: [{ t: 'prop', kind: 'eggs', green: true, pos: 'L', gap: 7, s: 1.3 }, { t: 'prop', kind: 'eggs', green: true, pos: 'R', gap: 7, s: 1.3 }, { t: 'prop', kind: 'eggs', green: true, pos: 'B', gap: 7, s: 1.3 }, { t: 'pond', at: 112, side: 0, rx: 26, rd: 14 }, { t: 'prop', kind: 'eggs', green: true, pos: 'FL', gap: 3 }, { t: 'gbunker', pos: 'R', r: 4 }] },
      { par: 4, yd: 332, name: 'Bone Yard', legs: [[150, 26]], note: 'Your approach flies over a rib cage in front of the green. The hole bends right early, so the bolder the drive the shorter the pitch over the ribs.', hz: [{ t: 'prop', kind: 'ribs', at: 262, side: 0, s: 0.9 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'BR', r: 4 }], green: { r: 15, shape: 1.39, rot: 0.43, tilt: [0.003, -0.0082], ff: 0.32 } },
      { par: 4, yd: 412, name: 'Herd Crossing', legs: [[280, -24]], note: 'Two dinosaurs stand either side of the landing area. Thread it between them. Beyond the herd the fairway swings left.', hz: [{ t: 'prop', kind: 'dino', at: 245, side: 3, s: 0.55, rot: 1.2 }, { t: 'prop', kind: 'dino', at: 228, side: -34, rot: -1.5 }, { t: 'prop', kind: 'dino', at: 262, side: 35, rot: 1.6 }, { t: 'gbunker', pos: 'FR', r: 5 }], green: { r: 16, shape: 1.42, rot: -0.53, tilt: [-0.0064, -0.0161] } },
      { par: 3, yd: 186, name: 'Volcano View', note: 'You tee off from high on the volcano, down to a green far below. A river of lava runs across in front of it, so carry the lot.', teeUp: 16, elev: -6, hz: [{ t: 'lava', at: 136, side: 0, rx: 46, rd: 16, rot: -0.35 }, { t: 'gbunker', pos: 'L', r: 5 }, { t: 'gbunker', pos: 'R', r: 5 }, { t: 'gbunker', pos: 'B', r: 4 }, { t: 'prop', kind: 'volcano', green: true, pos: 'B', gap: 380 }], green: { r: 15, shape: 1.42, rot: -0.27, tilt: [-0.0083, -0.0089] } },
      { par: 4, yd: 392, name: 'Lagoon Bend', note: 'Bends right round a lagoon, with a long-necked dinosaur wading in it at the corner. Cut some of the lagoon off for a short iron in, or play left and come in from further back.', legs: [[212, 40]], hz: [{ t: 'corner', leg: 0, what: 'water', r: 27, long: 1.5, gap: 1 }, { t: 'prop', kind: 'dino', at: 175, side: 44, s: 1.2, rot: 2.2, lift: -2.2 }, { t: 'trees', side: 'L', from: 170, to: 250, off: 22 }, { t: 'gbunker', pos: 'L', r: 5 }, { t: 'prop', kind: 'eggs', green: true, pos: 'BL', gap: 4 }], green: { r: 15, shape: 0.93, rot: -0.21, tilt: [-0.0032, -0.0069], tier: [-1.8, 0.25] } },
      { par: 3, yd: 142, name: 'Hatchery', note: 'Nests of eggs ring a small green.', green: { r: 11, shape: 1.23, rot: -0.04, tilt: [-0.0017, -0.0125], tier: [0.8, 0.29] }, hz: [{ t: 'prop', kind: 'eggs', green: true, pos: 'FL', gap: 2.5 }, { t: 'prop', kind: 'eggs', green: true, pos: 'FR', gap: 2.5 }, { t: 'prop', kind: 'eggs', green: true, pos: 'B', gap: 3 }] },
      { par: 5, yd: 525, name: 'The Big One', note: 'A grove of giant ferns splits the landing area: the left side is narrow but sets up a go in two, the right is wide and longer. A river of lava crosses before the last green, under the volcano.', legs: [[280, -28]], hz: [{ t: 'prop', kind: 'ribs', at: 115, side: 0, s: 1.3 }, { t: 'stand', at: 246, side: -6, r: 12, h: 18, kind: 'fern', isle: true }, { t: 'lava', at: 478, side: 0, rx: 40, rd: 8, rot: 0.4 }, { t: 'prop', kind: 'dino', at: 335, side: 30 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'gbunker', pos: 'R', r: 4 }, { t: 'prop', kind: 'volcano', green: true, pos: 'B', gap: 420 }], fw: 70, green: { r: 16, shape: 1.43, rot: 0.32, tilt: [-0.0033, -0.0132], ridge: [1.2, 0.24] } }
    ]
  },
  {
    id: 'skull', layout: 2, name: 'Skull Cove', where: 'Pirate cove · 9 holes', style: 'pirate', theme: 'pirates', backdrop: 'sea',
    how: 'A made-up pirate course by a turquoise sea. The wrecked ships, cannons, chests and palms are solid: the ball bounces off them. The cannons fire puffs of smoke for show, and the kraken stays in the water. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 362, name: 'Shipwreck', note: 'A ship has run aground on the left, its bow driven up into the side of the fairway and its stern still in the sea. Play right of it, or carry the wreck.', teeUp: 3, hz: [{ t: 'ocean', side: 'L', from: -60, off: 28, beach: 7, drop: 4 }, { t: 'prop', kind: 'ship', at: 205, side: -32, s: 1.9, rot: 1.2, roll: 14, pitch: -6, lift: -1.6 }, { t: 'props', kind: 'palm', from: 60, to: 320, every: 40, side: 'R', off: 26 }, { t: 'prop', kind: 'chest', at: 236, side: -14, rot: 0.6 }, { t: 'gbunker', pos: 'R', r: 5 }], green: { r: 13, shape: 1.29, rot: 0.18, tilt: [0.0008, -0.0112] } },
      { par: 4, yd: 342, name: 'Palm Alley', legs: [[260, 22]], note: 'Palms all the way down both sides. Hit one and it kicks the ball away. It bends right past the palm in the fairway.', hz: [{ t: 'prop', kind: 'palm', at: 248, side: 3, s: 1.3 }, { t: 'props', kind: 'palm', from: 60, to: 320, every: 32 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'R', r: 4 }], green: { r: 14, shape: 0.92, rot: -0.52, tilt: [-0.0025, -0.0105] } },
      { par: 3, yd: 150, name: 'Kraken Bay', note: 'You tee off from the lookout high on the cliff to a green on a rock out in the bay. The kraken rises right beside it.', teeUp: 11, hz: [{ t: 'island', m: 9, beach: 3 }, { t: 'ocean', side: 'R', from: 40, off: 20 }, { t: 'prop', kind: 'kraken', at: 130, side: 30, s: 1.3 }, { t: 'prop', kind: 'chest', green: true, pos: 'BL', gap: 0.5, s: 0.8 }], green: { r: 13, shape: 1.23, rot: -0.45, tilt: [-0.0116, -0.0113], tier: [1.5, 0.25] } },
      { par: 4, yd: 400, name: 'Low Tide', teeUp: 7, note: 'Bends right round a bay at low tide, an old wreck on its side on the beach. Drive over the corner of the bay and the wreck for a pitch in, or play left round it.', legs: [[196, 50]], hz: [{ t: 'ocean', side: 'R', off: 34, beach: 10, drop: 3 }, { t: 'ocean', side: 'R', from: 130, to: 255, off: 3, beach: 8, drop: 2.5 }, { t: 'prop', kind: 'ship', at: 190, side: 30, s: 1.5, rot: -0.15, roll: -62, lift: -0.6 }, { t: 'trees', side: 'L', from: 170, to: 255, off: 22 }, { t: 'prop', kind: 'chest', at: 335, side: -5, s: 1.8 }, { t: 'gbunker', pos: 'FL', r: 5 }], green: { r: 15, shape: 1.04, rot: -0.12, tilt: [0.0021, -0.0068] } },
      { par: 5, yd: 510, name: 'Cannon Row', note: 'A sharp dogleg left round a grove of palms, cannons along the left. Fly the palms to reach in two. The cannons fire for show, but they are solid.', legs: [[192, -56]], hz: [{ t: 'corner', leg: 0, what: 'pines', kind: 'palm', r: 25, h: 18 }, { t: 'trees', side: 'R', from: 165, to: 255, off: 22 }, { t: 'prop', kind: 'cannon', at: 330, side: 6, s: 1.6, rot: 0.8 }, { t: 'props', kind: 'cannon', from: 260, to: 440, every: 60, side: 'L', off: 28, s: 1.2 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'gbunker', pos: 'L', r: 4 }], green: { r: 17, shape: 0.97, rot: 0.17, tilt: [-0.006, -0.0065], ridge: [1, 0.33] } },
      { par: 3, yd: 132, name: 'Treasure Hunt', note: 'Over a strip of water to a green on a sandy spit, with palms and a treasure chest behind it.', teeUp: 2, hz: [{ t: 'pond', at: 78, side: 0, rx: 26, rd: 20 }, { t: 'prop', kind: 'chest', green: true, pos: 'B', gap: 6 }, { t: 'prop', kind: 'palm', green: true, pos: 'BL', gap: 6 }, { t: 'prop', kind: 'palm', green: true, pos: 'BR', gap: 5.5 }], green: { r: 13, shape: 1.36, rot: 0.38, tilt: [-0.0007, -0.0103] } },
      { par: 4, yd: 332, name: 'Powder Keg', legs: [[240, -24]], note: 'Stop your drive in the gold circle and the cannon fires the ball at the green. Cannons sit either side of the green too. Past the circle the hole bends left.', hz: [{ t: 'pad', kind: 'cannon', at: 222, side: 5, r: 9 }, { t: 'prop', kind: 'cannon', green: true, pos: 'L', gap: 2.5 }, { t: 'prop', kind: 'cannon', green: true, pos: 'R', gap: 2.5 }, { t: 'prop', kind: 'chest', green: true, pos: 'B', gap: 4 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'props', kind: 'palm', from: 60, to: 300, every: 40, side: 'R', off: 24 }], green: { r: 14, shape: 1.38, rot: 0.44, tilt: [-0.0165, 0.0002], ff: 0.4 } },
      { par: 3, yd: 176, name: 'Plank Walk', note: 'Water left and right of a narrow approach. A cannon guards each side of the green.', hz: [{ t: 'ocean', side: 'L', from: 60, off: 22 }, { t: 'ocean', side: 'R', from: 60, off: 22 }, { t: 'prop', kind: 'cannon', green: true, pos: 'FL', gap: 3 }, { t: 'prop', kind: 'cannon', green: true, pos: 'FR', gap: 3 }], green: { r: 14, shape: 1.31, rot: 0.56, tilt: [-0.0033, 0.0145] } },
      { par: 5, yd: 515, name: 'Home Port', note: 'Up the harbour to the fort. The sea runs all down the left and a moat guards the front of the last green, so going for it in two is a long carry.', legs: [[250, 18]], hz: [{ t: 'ocean', side: 'L', from: -60, off: 36, beach: 10 }, { t: 'prop', kind: 'ship', at: 205, side: -34, rot: -0.3, lift: -1.2 }, { t: 'props', kind: 'cannon', side: 'R', from: 260, to: 440, every: 45 }, { t: 'pond', at: 492, side: 0, rx: 26, rd: 9 }, { t: 'bunker', at: 330, side: 16, r: 6 }, { t: 'gbunker', pos: 'L', r: 5 }, { t: 'prop', kind: 'chest', green: true, pos: 'B', gap: 4 }], green: { r: 15, shape: 1.37, rot: -0.4, tilt: [-0.0087, -0.0134] } }
    ]
  },
  {
    id: 'hollow', layout: 2, name: 'Hollow Creek', where: 'Haunted hills · 9 holes', style: 'haunted', theme: 'haunted',
    how: 'A made-up haunted course at dusk: fog over black water, ghosts drifting at the edges, crooked dead trees, gravestones and jack-o-lanterns. The trees, gravestones, fences and pumpkins are solid; the ghosts are not. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 346, name: 'Iron Gate', legs: [[255, 24]], note: 'Two iron fences cross the landing area, with a gate-wide gap between them. Through the gate the hole bends right to the green.', hz: [{ t: 'prop', kind: 'fence', at: 226, side: -12, s: 1.1 }, { t: 'prop', kind: 'fence', at: 226, side: 12, s: 1.1 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'BR', r: 4 }], green: { r: 14, shape: 1.33, rot: 0.39, tilt: [-0.0038, -0.0083], tier: [-1.9, 0.32] } },
      { par: 4, yd: 372, name: 'Crooked Trees', note: 'One huge dead tree reaches into the left half of the landing area, where the hole bends left. Go right of it, or shape it round the tree.', hz: [{ t: 'prop', kind: 'deadtree', at: 238, side: -7, s: 1.875, roll: -18 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'BL', gap: 3 }], legs: [[245, -12]], green: { r: 15, shape: 1.23, rot: 0.42, tilt: [0.0036, -0.0086], ff: 0.37 } },
      { par: 3, yd: 156, name: 'Graveyard', note: 'A bunker in front, ringed by gravestones. Black water on the left.', hz: [{ t: 'bunker', at: 116, side: -6, r: 6 }, { t: 'prop', kind: 'graves', at: 111, side: -15, rot: 0.5, roll: 7 }, { t: 'prop', kind: 'graves', at: 122, side: 3, rot: -0.4, roll: -9, pitch: 5 }, { t: 'pond', at: 120, side: -28, rx: 14, rd: 22 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'BR', gap: 3 }], green: { r: 13, shape: 1.08, rot: 0.05, tilt: [-0.0112, -0.0012], ridge: [0, 0.25] } },
      { par: 4, yd: 336, name: 'The Mist', legs: [[200, -26]], note: 'A creek crosses short of the green, black and still. The hole bends left before it.', hz: [{ t: 'prop', kind: 'graves', at: 292, side: -5 }, { t: 'creek', at: 245, w: 7, angle: 8, bridge: true }, { t: 'prop', kind: 'deadtree', at: 200, side: -22, s: 1.2 }, { t: 'gbunker', pos: 'BR', r: 4 }], green: { r: 15, shape: 1.31, rot: -0.24, tilt: [0.0024, -0.0129] } },
      { par: 5, yd: 508, name: 'Black Water', note: 'A sharp dogleg left round a black lake, a drowned dead tree at the corner. Carry the black water to get home in two; lanterns light the way in.', legs: [[194, -56]], hz: [{ t: 'corner', leg: 0, what: 'water', r: 28, long: 1.5, gap: 1 }, { t: 'trees', side: 'R', from: 170, to: 260, off: 22 }, { t: 'prop', kind: 'deadtree', at: 230, side: 30, s: 1.3 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FL', gap: 3 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FR', gap: 3 }, { t: 'gbunker', pos: 'R', r: 5 }], green: { r: 17, shape: 1.19, rot: -0.22, tilt: [-0.0125, -0.0062] } },
      { par: 3, yd: 172, name: 'Pumpkin Patch', note: 'The green sits up on top of a crypt, ringed with jack-o-lanterns. Come up short and it rolls back down.', green: { r: 14, shape: 1.19, rot: -0.41, up: 3.5, tilt: [-0.0061, -0.0087] }, hz: [{ t: 'prop', kind: 'pumpkin', green: true, pos: 'FL', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FR', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'L', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'R', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'B', gap: 2 }, { t: 'gbunker', pos: 'F', r: 4 }] },
      { par: 4, yd: 400, name: 'Lantern Walk', note: 'An island of dark wood splits the fairway, lanterns along the way. The right side is narrow but opens up the green; the left is wide and longer. Or stop your drive in the glowing ring and the portal sends the ball on.', legs: [[262, 28]], hz: [{ t: 'pad', kind: 'portal', at: 160, side: -6, r: 9 }, { t: 'props', kind: 'pumpkin', from: 70, to: 360, every: 38, off: 22 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'stand', at: 236, side: 6, r: 11, h: 20, isle: true }], fw: 70, green: { r: 15, shape: 1.37, rot: 0.17, tilt: [-0.0028, -0.011] } },
      { par: 5, yd: 520, name: 'Midnight', note: 'A long walk home under the moon. A black creek crosses the drive zone, and a still pond guards the front left of the green.', legs: [[262, -14]], hz: [{ t: 'creek', at: 300, w: 7, angle: 8 }, { t: 'pond', at: 488, side: -8, rx: 20, rd: 11 }, { t: 'prop', kind: 'graves', at: 240, side: -24, rot: 0.5 }, { t: 'prop', kind: 'deadtree', at: 140, side: -22, s: 1.3 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FL', gap: 3 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FR', gap: 3 }, { t: 'trees', side: 'R', from: 180, to: 300, off: 24 }, { t: 'gbunker', pos: 'R', r: 5 }], green: { r: 14, shape: 0.94, rot: -0.54, tilt: [-0.0016, -0.0078], ridge: [0.5, 0.28] } },
      { par: 3, yd: 146, name: 'Last Rites', note: 'You tee off from the old bell tower, high above a green with gravestones behind it. Don\'t go long.', teeUp: 13, hz: [{ t: 'prop', kind: 'graves', green: true, pos: 'B', gap: 3 }, { t: 'prop', kind: 'fence', green: true, pos: 'B', gap: 8 }, { t: 'gbunker', pos: 'FL', r: 4 }, { t: 'gbunker', pos: 'FR', r: 4 }], green: { r: 13, shape: 0.91, rot: 0.41, tilt: [-0.0026, -0.0079] } }
    ]
  },
  {
    id: 'mars', layout: 2, name: 'Red Planet Links', where: 'Mars base · 9 holes', style: 'mars', theme: 'mars', air: { g: 0.6, rho: 0.55 },
    how: 'A made-up course on Mars. Gravity is lower and the air is thinner, so every club flies about two thirds further, and the holes are longer to match. Craters are bunkers. The rocket, domes, rovers and dishes are solid.',
    holes: [
      { par: 4, yd: 640, name: 'Touchdown', note: 'Lower gravity: your drives fly much further. Craters in the landing area.', fw: 60, width: 90, hz: [{ t: 'prop', kind: 'dish', at: 565, side: 7, s: 1.6 }, { t: 'hollow', at: 380, side: -16, r: 13, depth: 1.6 }, { t: 'bunker', at: 380, side: -16, r: 8 }, { t: 'hollow', at: 410, side: 22, r: 12, depth: 1.6 }, { t: 'bunker', at: 410, side: 22, r: 7 }, { t: 'prop', kind: 'dome', at: 200, side: -70, s: 1.2 }, { t: 'gbunker', pos: 'FR', r: 6 }], green: { r: 15, shape: 1.11, rot: -0.36, tilt: [-0.0135, -0.0072], ff: 0.39 } },
      { par: 3, yd: 290, name: 'Crater Rim', note: 'You tee off from the crater rim, over one crater to a green down in another.', teeUp: 10, green: { r: 15, shape: 1.15, rot: 0.44, up: -3, tilt: [0.0101, 0.0095] }, hz: [{ t: 'hollow', at: 245, side: 0, r: 18, depth: 1.6 }, { t: 'bunker', at: 245, side: 0, r: 13 }, { t: 'hollow', green: true, r: 30, depth: 3 }, { t: 'gbunker', pos: 'B', r: 5 }], pin: [0, 0] },
      { par: 5, yd: 900, name: 'The Long Haul', note: 'A double dogleg at Mars scale: right round a deep canyon (a ball in it is lost), then back left round a field of craters with a rover parked at the corner. Carry the canyon to have a go at the green in two.', fw: 60, width: 90, legs: [[322, 54], [600, -44]], hz: [{ t: 'corner', leg: 0, what: 'lava', r: 40, long: 1.4 }, { t: 'corner', leg: 1, what: 'sand', r: 14, gap: 0 }, { t: 'prop', kind: 'rover', at: 600, side: 40, s: 1.3 }, { t: 'hollow', at: 760, side: 6, r: 12, depth: 1.6 }, { t: 'bunker', at: 760, side: 6, r: 7 }, { t: 'gbunker', pos: 'FL', r: 6 }], green: { r: 15, shape: 1.38, rot: 0.1, tilt: [-0.0045, 0.0174] } },
      { par: 4, yd: 560, name: 'Dust Bowl', note: 'Craters right through the middle. Stop your drive on the orange launch pad and the rocket fires the ball to the green.', fw: 60, width: 90, legs: [[380, 34]], hz: [{ t: 'pad', kind: 'rocket', at: 390, side: 2, r: 10 }, { t: 'hollow', at: 330, side: -6, r: 13, depth: 1.6 }, { t: 'bunker', at: 330, side: -6, r: 8 }, { t: 'hollow', at: 370, side: 20, r: 12, depth: 1.6 }, { t: 'bunker', at: 370, side: 20, r: 7 }, { t: 'hollow', at: 420, side: -24, r: 13, depth: 1.6 }, { t: 'bunker', at: 420, side: -24, r: 8 }, { t: 'gbunker', pos: 'BR', r: 5 }], green: { r: 15, shape: 0.91, rot: -0.23, tilt: [0.012, -0.0089], tier: [0.2, 0.27] } },
      { par: 4, yd: 600, name: 'Dish Ridge', note: 'Uphill and bending right round the edge of a deep canyon, dishes along the ridge. Fly the edge of the canyon for a shorter shot in (a ball in it is lost), or play left.', fw: 60, width: 90, elev: 12, legs: [[330, 38]], hz: [{ t: 'corner', leg: 0, what: 'lava', r: 38, long: 1.4 }, { t: 'props', kind: 'dish', from: 120, to: 300, every: 90, side: 'L', off: 40, s: 1.3 }, { t: 'prop', kind: 'rover', at: 500, side: 6, s: 1.3, rot: 0.9 }, { t: 'gbunker', pos: 'R', r: 5 }], green: { r: 15, shape: 1.32, rot: -0.38, tilt: [-0.0055, -0.0122], ff: 0.41 } },
      { par: 3, yd: 265, name: 'Habitat', note: 'Land on the bounce pad short of the green and it springs the ball on, low gravity and all.', green: { r: 15, shape: 1.03, rot: -0.57, tilt: [-0.0137, -0.0013], ridge: [0.8, 0.32] }, hz: [{ t: 'bounce', at: 222, side: 0, r: 11 }, { t: 'hollow', at: 200, side: 0, r: 14, depth: 1.6 }, { t: 'bunker', at: 200, side: 0, r: 9 }, { t: 'prop', kind: 'dome', green: true, pos: 'BL', gap: 8 }, { t: 'prop', kind: 'dome', green: true, pos: 'BR', gap: 10, s: 0.8 }, { t: 'gbunker', pos: 'L', r: 5 }] },
      { par: 5, yd: 940, name: 'Launch Pad', note: 'Long and gently left at Mars scale, craters in the landing area, then a canyon cuts across in front of the green (a ball in it is lost). Carry it to have a go in two.', fw: 60, width: 90, legs: [[430, -16]], hz: [{ t: 'prop', kind: 'rover', at: 560, side: -22, s: 1.2 }, { t: 'hollow', at: 740, side: -8, r: 13, depth: 1.6 }, { t: 'bunker', at: 740, side: -8, r: 8 }, { t: 'prop', kind: 'rocket', green: true, pos: 'B', gap: 10, s: 1.2 }, { t: 'prop', kind: 'dish', green: true, pos: 'BR', gap: 8 }, { t: 'gbunker', pos: 'FL', r: 6 }, { t: 'lava', at: 650, side: 0, rx: 70, rd: 12, rot: 0.35 }], green: { r: 15, shape: 1.27, rot: 0.58, tilt: [-0.0057, -0.012] } },
      { par: 4, yd: 650, name: 'Rover Tracks', note: 'Bends left round a pit of soft dust that swallows a ball like water. Carry the edge of the pit to shorten it, past the rovers.', fw: 60, width: 90, legs: [[340, -38]], hz: [{ t: 'corner', leg: 0, what: 'quick', r: 34, long: 1.3 }, { t: 'prop', kind: 'rover', at: 430, side: 26, s: 1.2, rot: 1.2 }, { t: 'prop', kind: 'rover', at: 470, side: -6, s: 1.5, rot: -1, roll: 160, lift: 1.2 }, { t: 'gbunker', pos: 'FL', r: 5 }], green: { r: 15, shape: 1.23, rot: 0.08, tilt: [-0.0114, -0.0119] } },
      { par: 3, yd: 245, name: 'Base Camp', note: 'A small green tucked between two domes.', green: { r: 13, shape: 1.24, rot: 0.57, tilt: [0.0066, -0.016], tier: [0.3, 0.33] }, hz: [{ t: 'prop', kind: 'dome', green: true, pos: 'L', gap: 6, s: 0.7 }, { t: 'prop', kind: 'dome', green: true, pos: 'R', gap: 6, s: 0.7 }, { t: 'gbunker', pos: 'F', r: 5 }] }
    ]
  },
  {
    id: 'twister', layout: 2, name: 'Twister Flats', where: 'Wild weather · 9 holes', style: 'storm', theme: 'weather',
    how: 'A made-up course in a storm: rain, thunder and lightning. Twisters lift the ball and throw it about if it flies through them, and quicksand swallows it like water. Twisters stay put during a hole, so you can see where they are. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 382, name: 'Funnel Cloud', note: 'A twister spins in the left of the landing area. Fly through it and it throws the ball about.', hz: [{ t: 'twister', at: 232, side: -11, r: 8 }, { t: 'gbunker', pos: 'FR', r: 5 }, { t: 'prop', kind: 'hays', green: true, pos: 'BL', gap: 4 }], green: { r: 14, shape: 1, rot: -0.06, tilt: [-0.0088, -0.0099] } },
      { par: 4, yd: 352, name: 'Sinking Sands', legs: [[265, -22]], note: 'Quicksand on the left of the landing area, and a trampoline in the fairway beside it that bounces the ball on. Beyond it the hole bends left.', hz: [{ t: 'bounce', at: 238, side: 0, r: 8 }, { t: 'gbunker', pos: 'BR', r: 4 }, { t: 'quick', at: 232, side: -17, r: 8 }], green: { r: 15, shape: 1.35, rot: -0.5, tilt: [0.0021, -0.0115], ridge: [-0.7, 0.26] } },
      { par: 5, yd: 512, name: 'Dust Devil', note: 'A sharp dogleg left round a quicksand flat, a twister spinning past the corner. Carry the quicksand to get home in two; round it is three.', legs: [[194, -54]], hz: [{ t: 'corner', leg: 0, what: 'quick', r: 22, long: 1.4 }, { t: 'trees', side: 'R', from: 170, to: 260, off: 22 }, { t: 'twister', at: 300, side: 14, r: 8 }, { t: 'prop', kind: 'hays', at: 150, side: 24 }, { t: 'gbunker', pos: 'FL', r: 5 }], green: { r: 14, shape: 1.07, rot: -0.08, tilt: [-0.013, -0.0003] } },
      { par: 3, yd: 162, name: 'Quicksand', note: 'You tee off from the top of a hill. A quicksand pit sits front left of the green.', teeUp: 10, hz: [{ t: 'quick', at: 140, side: -9, r: 7 }, { t: 'gbunker', pos: 'R', r: 4 }, { t: 'prop', kind: 'windsock', green: true, pos: 'BR', gap: 5 }], green: { r: 13, shape: 1.22, rot: 0.48, tilt: [-0.0157, 0.0038], tier: [1.9, 0.33] } },
      { par: 4, yd: 342, name: 'Twin Twisters', legs: [[180, 30]], note: 'Two twisters, one each side. Thread the gap between them. The hole bends right between them.', hz: [{ t: 'twister', at: 205, side: -19, r: 8 }, { t: 'twister', at: 262, side: 17, r: 8 }, { t: 'gbunker', pos: 'FL', r: 4 }], green: { r: 14, shape: 1.23, rot: -0.54, tilt: [-0.0111, -0.0118] } },
      { par: 4, yd: 402, name: 'Hay Day', legs: [[285, 20]], note: 'Hay bales in the rough and in the fairway, and quicksand down the left of the second shot. The hole bends right past the barn.', hz: [{ t: 'prop', kind: 'hays', at: 252, side: 5, s: 1.4, roll: 25, pitch: -12 }, { t: 'prop', kind: 'windsock', at: 12, side: 16 }, { t: 'props', kind: 'hays', from: 120, to: 360, every: 60, off: 26 }, { t: 'quick', at: 300, side: -8, r: 6 }, { t: 'gbunker', pos: 'FR', r: 5 }], green: { r: 13, shape: 0.99, rot: 0.2, tilt: [-0.003, -0.008] } },
      { par: 3, yd: 142, name: 'Sink or Swim', note: 'Quicksand in front and behind a small green.', green: { r: 12, shape: 1.31, rot: -0.23, tilt: [0.0003, -0.0072], tier: [1.3, 0.37] }, hz: [{ t: 'quick', at: 118, side: 2, r: 6 }, { t: 'quick', at: 168, side: -3, r: 5 }, { t: 'gbunker', pos: 'R', r: 4 }] },
      { par: 5, yd: 515, name: 'The Big Blow', note: 'Bends gently right with twisters either side of the second shot, and quicksand short left of the green. Thread the twisters to get home in two.', legs: [[245, 20]], hz: [{ t: 'trees', side: 'L', from: 170, to: 260, off: 22 }, { t: 'twister', at: 330, side: -20, r: 8 }, { t: 'twister', at: 360, side: 22, r: 8 }, { t: 'prop', kind: 'hays', at: 430, side: -6, s: 1.2 }, { t: 'gbunker', pos: 'FL', r: 5 }, { t: 'quick', at: 481, side: -6, r: 8 }], green: { r: 16, shape: 1.42, rot: -0.51, tilt: [-0.012, -0.0132], ff: 0.36 } },
      { par: 3, yd: 182, name: 'Eye of the Storm', note: 'A twister sits right of the line to the green. Go left of it, or high over it.', hz: [{ t: 'twister', at: 118, side: 10, r: 7 }, { t: 'gbunker', pos: 'L', r: 4 }, { t: 'gbunker', pos: 'B', r: 4 }], green: { r: 13, shape: 1.16, rot: 0.4, tilt: [0.0018, -0.0069], ridge: [-1.5, 0.31] } }
    ]
  }
];

// ---------- Generated courses ----------
const NAMES = ['Fundy Shore', 'North Mountain', 'Apple Valley', 'Blomidon Links', 'Gaspereau Pines', 'Cape Split', 'Minas View', 'Harbour Ridge', 'Cornwallis Woods', 'Halls Harbour', 'Wolfville Glen', 'Kingsport Dunes'];

export function generateCourse(seed, nHoles = 9) {
  const R = rng((seed * 2654435761) ^ 0x9e3779b9);
  for (let i = 0; i < 5; i++) R();                       // stir the generator so close seeds differ
  const name = NAMES[seed % NAMES.length];
  // the look follows the name: links and dunes, shore and harbour, woods and pines
  const style = /Links|Dunes/.test(name) ? 'links' : /Shore|Harbour|Cape|View/.test(name) ? 'coastal' : (seed % 2 ? 'autumn' : 'parkland');
  const holes = routeCourse(R, style, nHoles);
  const sigs = holes.map((h, i) => h.sig ? `${i + 1} (${h.sig})` : null).filter(Boolean);
  return { id: 'gen' + seed, name, where: 'Generated course #' + seed, style, generated: true, seed, backdrop: style === 'coastal' || style === 'links' ? 'sea' : null,
    how: 'Made up by the course generator, routed like a designer would (docs/hole-design.md). Every number gives a different course.' + (sigs.length ? ` Holes to remember: ${sigs.join(', ')}.` : ''), holes };
}

// Routing a round (docs/hole-design.md): par 3s, 4s and 5s in a pattern that adds up, each hole a type, no type twice
// in a row, doglegs turning both ways, a gentle start, and the boldest holes late in each nine.
function routeCourse(R, style, nHoles) {
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const p9 = [[4, 4, 3, 5, 4, 3, 4, 5, 4], [4, 5, 3, 4, 4, 3, 5, 4, 4], [5, 4, 3, 4, 4, 5, 3, 4, 4], [4, 3, 4, 5, 4, 4, 3, 4, 5]];
  let pars = p9[Math.floor(R() * p9.length)].slice();
  if (nHoles === 18) pars = pars.concat(p9[Math.floor(R() * p9.length)]);
  const n4 = pars.filter(p => p === 4).length, n5 = pars.filter(p => p === 5).length, n3 = pars.filter(p => p === 3).length;
  // one or two straight holes a nine, the rest each a different question
  const pick4 = nHoles === 18 ? ['straight', 'cross', 'corner', 'cape', 'cape', 'split', 'pinch', 'drivable', 'creek', 'pinch', 'corner', 'split'] : ['straight', 'corner', 'cape', 'pinch', 'drivable', 'corner'];
  const t4 = shuffle(pick4.slice(0, Math.max(n4, 1)).concat([])); while (t4.length < n4) t4.push('pinch');
  const t5 = shuffle(['sbend', 'reach', 'cape5', 'long']).concat(shuffle(['sbend', 'reach', 'cape5', 'long'])).slice(0, n5);
  const t3 = shuffle(['carry', 'redan', 'drop', 'diagonal', 'long3', 'short']).slice(0, n3);
  // a gentle first hole: put a straight or pinch hole first if hole 1 is a par 4
  if (pars[0] === 4) { const k = t4.findIndex(t => t === 'straight' || t === 'pinch'); if (k > 0) [t4[0], t4[k]] = [t4[k], t4[0]]; }
  let i4 = 0, i5 = 0, i3 = 0;
  const types = pars.map(p => p === 4 ? t4[i4++] : p === 5 ? t5[i5++] : t3[i3++]);
  // no type twice in a row: swap with a later hole of the same par
  for (let i = 1; i < types.length; i++) if (types[i] === types[i - 1]) {
    for (let j = i + 1; j < types.length; j++) if (pars[j] === pars[i] && types[j] !== types[i] && types[j] !== types[i - 1]) { [types[i], types[j]] = [types[j], types[i]]; break; }
  }
  // the finishing hole is one of the strongest: water in play, a real decision
  { const k = types.length - 1, strong = pars[k] === 4 ? ['cape', 'corner'] : pars[k] === 5 ? ['sbend', 'cape5'] : ['carry'];
    if (!strong.includes(types[k])) { const j = types.findIndex((t, q) => q < k - 1 && pars[q] === pars[k] && strong.includes(t)); if (j >= 0) [types[j], types[k]] = [types[k], types[j]]; else types[k] = strong[0]; } }
  let dir = R() < 0.5 ? -1 : 1;
  return pars.map((par, i) => { const h = makeHole(types[i], par, R, style, dir); if (h.legs && Math.abs(h.legs[0][1]) >= 10) dir = -dir; return h; });
}

// One hole of a type. dir: which way a dogleg turns (-1 left, 1 right).
function makeHole(type, par, R, style, dir) {
  const pick = (a, b) => a + R() * (b - a), ri = (a, b) => Math.round(pick(a, b));
  const L = dir < 0 ? 'left' : 'right', O = dir < 0 ? 'right' : 'left';
  const green = (r0 = 11, r1 = 16) => ({ r: ri(r0, r1), shape: pick(0.8, 1.3), tilt: [pick(-0.014, 0.014), pick(-0.016, 0.006)] });
  const gbs = (n) => { const pos = ['FL', 'FR', 'L', 'R', 'B']; const out = []; for (let k = 0; k < n; k++) out.push(GB(pos.splice(Math.floor(R() * pos.length), 1)[0], ri(4, 7))); return out; };
  const fw = ri(30, 36);
  const h = { par, fw, green: green(), hz: [] };
  const pine = style === 'links' ? 'pine' : undefined;
  switch (type) {
    case 'corner': {
      // the corner close enough that a full carry over the pines runs well down the second leg, and woods through the
      // corner, so the safe drive is a measured one to the corner
      const at = ri(186, 196), turn = dir * pick(56, 66);
      Object.assign(h, { yd: ri(405, 430), legs: [[at, turn]], sig: 'tall pines in the corner', note: `Sharp dogleg ${L} round a stand of tall pines. Carry them to cut the corner and leave a wedge, or lay up to the corner and come in from 180.` });
      h.hz.push({ t: 'corner', leg: 0, what: 'pines', r: ri(26, 30), kind: pine }, { t: 'trees', side: dir < 0 ? 'R' : 'L', from: at - 25, to: at + 60, off: fw / 2 + 4 }, B(at + 18, -dir * (fw / 2 + 2), 6), ...gbs(2));
      break;
    }
    case 'cape': {
      // a gentler bend than the pines corner, so not every dogleg on a course is the same sharp turn
      const at = ri(200, 212), turn = dir * pick(36, 42);
      Object.assign(h, { yd: ri(405, 430), legs: [[at, turn]], sig: 'round the water', note: `Dogleg ${L} round water. Bite off as much of it as you dare for a short iron in, or play out to the corner and the ${O} side.` });
      h.hz.push({ t: 'corner', leg: 0, what: 'water', r: ri(28, 32), long: 1.5, gap: 1 }, { t: 'trees', side: dir < 0 ? 'R' : 'L', from: at - 20, to: at + 50, off: fw / 2 + 5 }, B(at + 20, -dir * (fw / 2 + 2), 6), ...gbs(1));
      break;
    }
    case 'split': {
      const at = ri(228, 242);
      Object.assign(h, { yd: ri(390, 420), fw: ri(70, 74), legs: [[ri(258, 268), dir * pick(28, 34)]], sig: 'a split fairway', note: `An island of tall pines splits the fairway. The ${L} side is shorter but narrow and guarded by sand; the ${O} side is wide open and longer.` });
      h.hz.push({ t: 'stand', at, side: dir * 6, r: 11, isle: true, kind: pine }, B(at + 18, dir * (h.fw / 2 + 1), 5), ...gbs(2));
      break;
    }
    case 'pinch': {
      const at = ri(222, 238);
      Object.assign(h, { yd: ri(360, 410), legs: [[ri(240, 260), dir * pick(16, 24)]], note: `A tall pine leans over the ${L} side of the landing area. Shape it round the tree, carry it, or lay back short of it.` });
      h.hz.push({ t: 'tree', at, side: dir * (fw * 0.3), h: 21, r: 6, kind: pine || 'pine' }, B(at + 6, -dir * (fw / 2 + 2), 6), ...gbs(2));
      break;
    }
    case 'drivable': {
      Object.assign(h, { yd: ri(292, 318), legs: [[ri(150, 170), dir * pick(16, 24)]], green: green(10, 13), sig: 'a drivable four', note: `Short enough to drive, but water guards the front ${L} of the green. Go for it, or lay up and pitch on.` });
      h.hz.push({ t: 'pond', at: h.yd - 22, side: dir * 14, rx: 16, rd: 14 }, GB(dir < 0 ? 'R' : 'L', 5), GB('B', 4));
      break;
    }
    case 'creek': {
      Object.assign(h, { yd: ri(390, 430), legs: R() < 0.5 ? [[ri(230, 250), dir * pick(12, 20)]] : undefined, note: 'A creek crosses the fairway in the landing area. Lay up short of it, or carry it for a short iron in.' });
      h.hz.push({ t: 'creek', at: ri(228, 240), w: ri(6, 8), angle: pick(-12, 12), bridge: true }, ...gbs(2));
      break;
    }
    case 'straight': {
      Object.assign(h, { yd: ri(395, 445), note: 'Straight away. Bunkers pinch the landing area; the green does the rest.' });
      const land = ri(225, 245); h.hz.push(B(land, -(fw / 2 + 2), 6), B(land + 22, fw / 2 + 2, 6), ...gbs(2));
      break;
    }
    case 'cross': {
      Object.assign(h, { yd: ri(420, 450), note: 'Straight, with a band of cross bunkers across the fairway at the end of a good drive. Lay up short of them, or carry them all for a short iron in.' });
      const at = ri(238, 248); h.hz.push(B(at, -10, 6), B(at + 4, 2, 6), B(at, 13, 5), ...gbs(2));
      break;
    }
    case 'sbend': {
      const a1 = ri(186, 196), a2 = a1 + ri(165, 175);
      Object.assign(h, { yd: ri(510, 530), legs: [[a1, dir * pick(40, 46)], [a2, -dir * pick(34, 40)]], sig: 'a double dogleg', note: `A double dogleg: ${L} round tall pines, then back ${O} round water. Cut both corners to get home in two.` });
      h.hz.push({ t: 'corner', leg: 0, what: 'pines', r: ri(24, 28), kind: pine }, { t: 'corner', leg: 1, what: 'water', r: ri(18, 22), long: 1.4 }, ...gbs(1));
      break;
    }
    case 'reach': {
      const yd = ri(482, 505);
      Object.assign(h, { yd, legs: [[ri(240, 260), dir * pick(14, 22)]], green: green(12, 15), sig: 'a par 5 to go for', note: 'Reachable in two with a big drive, but a creek runs right across the front of the green. Go for it, or lay up and pitch over.' });
      h.hz.push({ t: 'creek', at: yd - 26, w: 6, angle: pick(-8, 8), bridge: true }, B(ri(250, 262), -dir * (fw / 2 + 2), 6), GB('B', 5));
      break;
    }
    case 'cape5': {
      const at = ri(200, 212);
      Object.assign(h, { yd: ri(505, 525), legs: [[at, dir * pick(36, 42)]], sig: 'round the water', note: `Dogleg ${L} round a lake. The more you carry off the tee, the shorter the hole, and the second shot can get home.` });
      h.hz.push({ t: 'corner', leg: 0, what: 'water', r: ri(24, 28), long: 1.6 }, { t: 'trees', side: dir < 0 ? 'R' : 'L', from: at - 20, to: at + 50, off: fw / 2 + 5 }, B(ri(390, 410), dir * (fw / 2 + 2), 6), ...gbs(2));
      break;
    }
    case 'long': {
      Object.assign(h, { yd: ri(545, 585), legs: [[ri(280, 310), dir * pick(10, 16)]], note: 'A long one. Cross bunkers in the second landing area ask how far you can carry your second shot.' });
      h.hz.push(B(ri(230, 245), -dir * (fw / 2 + 2), 6), B(ri(400, 415), -4, 7), B(ri(400, 415), 10, 5), ...gbs(2));
      break;
    }
    case 'carry': {
      const yd = ri(150, 185), side = R() < 0.5 ? -1 : 1;
      Object.assign(h, { yd, sig: 'all carry over water', note: `All carry over water to the green. Bail out to the ${side > 0 ? 'left' : 'right'} if you need to.` });
      h.hz.push({ t: 'pond', at: Math.round(yd * 0.62), side: side * 7, rx: ri(24, 30), rd: Math.round(yd * 0.17), rot: 0 }, GB('B', 5));
      break;
    }
    case 'redan': {
      Object.assign(h, { yd: ri(175, 198), green: { r: 13, shape: 1.6, rot: dir * 0.65, tilt: [dir * 0.012, 0.014] }, note: `A redan: the green runs away from you on the diagonal, falling to the back ${L}. Land it short ${O} and let it feed down to the flag; a deep bunker guards the front ${L}.` });
      h.hz.push(GB(dir < 0 ? 'FL' : 'FR', 6), GB('B', 4));
      break;
    }
    case 'drop': {
      Object.assign(h, { yd: ri(150, 172), teeUp: 9, elev: -13, green: green(13, 15), note: 'A drop shot from a high tee down to a green ringed with sand. Take less club and let the wind have its say.' });
      h.hz.push(GB('FL', 4), GB('FR', 4), GB('B', 4));
      break;
    }
    case 'diagonal': {
      const yd = ri(165, 190);
      Object.assign(h, { yd, green: { r: 10, shape: 1.9, rot: dir * 0.85, tilt: [0.004, -0.008] }, note: `A long, narrow green set on the diagonal behind water. A back pin needs a carry over more water; the front ${O} is the safe side.` });
      h.hz.push({ t: 'pond', at: yd - 30, side: dir * 10, rx: 18, rd: 12, rot: dir * 0.6 }, GB(dir < 0 ? 'R' : 'L', 4));
      break;
    }
    case 'short': {
      Object.assign(h, { yd: ri(128, 148), green: green(9, 11), note: 'Short, to a small green ringed with sand. Only a precise wedge will do.' });
      h.hz.push(GB('FL', 4), GB('FR', 4), GB('B', 4));
      break;
    }
    case 'down': {
      Object.assign(h, { yd: ri(170, 200), elev: -ri(8, 12), note: 'Downhill: take one club less and let it drop onto the green.' });
      h.hz.push(...gbs(2));
      break;
    }
    default: {   // 'long3': a long par 3
      Object.assign(h, { yd: ri(200, 222), green: green(15, 18), note: 'A long par 3 to a big green. Bunkers either side of the front.' });
      h.hz.push(GB('FL', 5), GB('FR', 5));
    }
  }
  if (par === 3) { delete h.fw; delete h.legs; }
  // the coast and the dunes bring their own sea and out of bounds now and then, on holes with no water of their own
  if ((style === 'coastal' || style === 'links') && par > 3 && type === 'straight') h.hz.push({ t: 'ocean', side: dir < 0 ? 'L' : 'R', from: ri(0, 80), off: Math.round(h.fw / 2 + pick(10, 16)) });
  return h;
}

export const RANGE = {
  id: 'range', name: 'Driving range', where: 'Warm up and set your distances', style: 'parkland', range: true,
  holes: [{ par: 0, yd: 330, fw: 95, fwStart: 15, width: 75, green: { r: 9 }, trees: 0.6, treeGap: 30,
    hz: [50, 100, 150, 200, 250].map((y, i) => ({ t: 'mound', at: y, side: [-16, 14, -8, 18, -4][i], r: 3, h: 0.01 }))
  }],
  targets: [50, 100, 150, 200, 250].map((yd, i) => ({ yd, side: [-16, 14, -8, 18, -4][i], r: 6 + i * 1.5 }))
};
