// Course list. Real courses use their published scorecards (par and yards for each hole).
// Hole shapes come from the courses' own hole notes where those exist, otherwise they are a best guess.
// Hazard positions: `at` = yards from the tee along the line of play, `side` = metres right (+) or left (-).
import { rng } from './course.js?v=1225.0508';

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
      { par: 4, yd: 495, name: 'Road', legs: [[270, 18]], note: 'Drive over the hotel corner. Road Hole bunker front left, the road just behind the green.', green: { r: 12, shape: 0.6, rot: 0.6 }, hz: [{ t: 'ob', side: 'R', from: 0, to: 260, off: 18 }, { t: 'pot', at: 488, side: -12, r: 3.5 }, { t: 'path', from: 505, to: 520, side: 6, w: 5 }] },
      { par: 4, yd: 356, name: 'Tom Morris', fw: 75, note: 'Over the Swilcan Bridge. Road and out of bounds right. The Valley of Sin waits in front of the green.', hz: [{ t: 'creek', at: 60, w: 5, bridge: true }, { t: 'ob', side: 'R', off: 40 }, { t: 'hollow', at: 340, side: -5, r: 12, depth: 1.6 }] }
    ]
  },
  {
    id: 'pebble', name: 'Pebble Beach Golf Links', where: 'Pebble Beach, California', style: 'coastal', backdrop: 'sea',
    how: 'Par and yards from published scorecards (back tees). The ocean holes (4 to 10, 17 and 18) are placed on the right side of the coast. Inland holes and green shapes are simplified.',
    holes: [
      { par: 4, yd: 380, legs: [[240, 25]], hz: [B(245, -16, 6), GB('FR', 5)] },
      { par: 5, yd: 511, note: 'A barranca crosses the fairway short of the green.', hz: [{ t: 'creek', at: 430, w: 7 }, GB('FL', 6), GB('R', 5)] },
      { par: 4, yd: 404, legs: [[250, -30]], hz: [B(240, 18, 6), GB('FL', 5)] },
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
      { par: 5, yd: 580, legs: [[440, 30]], note: 'Long dogleg right to a raised green.', hz: [{ t: 'ob', side: 'R', from: 0, to: 420, off: 24 }, GB('F', 5), GB('L', 4)] },
      { par: 4, yd: 397, elev: -3, hz: [B(255, -15, 6), GB('FR', 5)] },
      { par: 4, yd: 403, hz: [B(260, 14, 6), { t: 'creek', at: 300, w: 4, angle: 25 }, GB('FL', 5)] },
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
    id: 'margaree', name: 'Margaree Bluffs', where: 'Cape Breton, Nova Scotia', style: 'capebreton', backdrop: 'sea', group: 'traditional',
    how: 'A made-up course inspired by the west coast of Cape Breton: dunes and a river valley going out, then a run along sea cliffs high over the Gulf of St. Lawrence coming home. Golden fescue, wind-bent spruce and fir, and the sea in view from almost every tee. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 396, name: 'Gulf Road', note: 'Downhill from a raised tee to a wide fairway, with the Gulf far off to the left.', teeUp: 6, hz: [{ t: 'mound', at: 230, side: -26, r: 14, h: 3 }, { t: 'pot', at: 248, side: 18 }, GB('FL', 4), GB('R', 4)] },
      { par: 4, yd: 418, name: 'Dune Ridge', note: 'Through the dunes. Pot bunkers at the corner and a green tucked behind a dune.', legs: [[250, -14]], hz: [{ t: 'mound', at: 150, side: 30, r: 16, h: 4 }, { t: 'mound', at: 270, side: 34, r: 18, h: 5 }, { t: 'pot', at: 240, side: -20 }, { t: 'pot', at: 252, side: -12 }, { t: 'mound', green: true, side: -24, dd: -10, r: 12, h: 3.5 }, GB('FR', 4)] },
      { par: 3, yd: 168, name: 'Marram', note: 'A green set down among the dunes, with sand on both sides.', green: { r: 14 }, hz: [{ t: 'mound', green: true, side: -22, r: 12, h: 4 }, { t: 'mound', green: true, side: 24, dd: 6, r: 12, h: 4.5 }, GB('L', 4), GB('R', 4), GB('FR', 3)] },
      { par: 5, yd: 548, name: 'Margaree Run', note: 'Down into the river valley. The river crosses at the end of the drive zone; lay up short of it or carry it to set up a go at the green.', elev: -8, legs: [[330, 16]], hz: [{ t: 'creek', at: 285, w: 12, angle: 10, wig: 6 }, { t: 'pond', at: 300, side: -34, rx: 22, rd: 30 }, { t: 'trees', side: 'L', off: 30 }, { t: 'trees', side: 'R', off: 32 }, GB('FL', 5), GB('BR', 4)] },
      { par: 4, yd: 384, name: 'Spruce Gap', note: 'A dogleg left through the spruce and fir. A moose sometimes wanders across the fairway short of the corner: wait for it, or play over it.', legs: [[230, -26]], hz: [{ t: 'moose', at: 150, ph: 0 }, { t: 'trees', side: 'L', off: 24 }, { t: 'trees', side: 'R', off: 28 }, { t: 'pot', at: 250, side: 18 }, GB('FR', 5)] },
      { par: 4, yd: 412, name: 'First Look', note: 'Up onto the bluffs and the first full view of the Gulf: the cliffs fall away down the left side.', teeUp: 7, perch: true, fwStart: 40, hz: [{ t: 'ocean', side: 'L', from: -160, off: 20, offTee: 11, cliff: 22, stacks: [170, 300] }, { t: 'pot', at: 255, side: 14 }, GB('FR', 4), GB('BL', 4)] },
      { par: 3, yd: 204, name: 'Over the Marsh', note: 'All carry over a wetland of reeds and still water, to a long green.', green: { r: 13, shape: 1.4 }, hz: [{ t: 'pond', at: 110, side: 0, rx: 34, rd: 40 }, GB('L', 4), { t: 'mound', green: true, side: 22, r: 10, h: 3 }] },
      { par: 4, yd: 362, name: 'The Saddle', note: 'Uphill to a green in a saddle between two dunes. Short is fine; long falls away.', elev: 6, hz: [{ t: 'mound', green: true, side: -24, r: 14, h: 5 }, { t: 'mound', green: true, side: 24, r: 14, h: 5 }, { t: 'pot', at: 230, side: -10 }, { t: 'pot', at: 236, side: 9 }, GB('F', 3)] },
      { par: 4, yd: 428, name: 'Cliff Edge', note: 'Along the cliff top to a green out on its own point, with the Gulf on the left, behind and round to the right. Bail out right off the tee; the approach has to carry onto the point.', teeUp: 7, perch: true, fwStart: 45, hz: [{ t: 'ocean', side: 'L', from: -160, off: 18, offTee: 11, cliff: 30, stacks: [230] }, { t: 'ocean', side: 'R', from: 372, off: 24, cliff: 30 }, { t: 'pot', at: 260, side: 20 }, GB('L', 3), GB('B', 3), { t: 'mound', at: 300, side: 34, r: 16, h: 3 }] },
      { par: 4, yd: 402, name: 'Turn for Home', note: 'Back inland over rolling ground, with the highlands in front of you, and a moose that likes this fairway.', legs: [[220, 12]], hz: [{ t: 'moose', at: 165, ph: 40 }, { t: 'mound', at: 200, side: -24, r: 16, h: 3 }, { t: 'pot', at: 232, side: -14 }, GB('FL', 5), GB('R', 4)] },
      { par: 5, yd: 562, name: 'Highland View', note: 'A long downhill par 5 toward the hills, through spruce. Reachable in two with a big drive.', elev: -12, hz: [{ t: 'trees', side: 'L', off: 30 }, { t: 'trees', side: 'R', off: 30 }, { t: 'pot', at: 300, side: 12 }, { t: 'pot', at: 430, side: -14 }, GB('FR', 5)] },
      { par: 3, yd: 162, name: 'Kettle Cove', note: 'From a bluff, all carry across a cove to a green set down in a hollow on the far headland, with a sea arch below it on the left. Short and right stays dry.', teeUp: 9, perch: true, green: { r: 14, up: -2, shape: 1.15 }, hz: [{ t: 'ocean', side: 'L', from: 16, to: 128, off: -24, cliff: 22, shape: 0.25 }, { t: 'ocean', side: 'L', from: 134, off: 17, cliff: 24, arch: 168 }, GB('R', 3), GB('BR', 3)] },
      { par: 4, yd: 352, name: 'The Chasm', note: 'A narrow chasm cuts in from the sea across the drive zone. Carry it down the left for a wedge in, or play right over the land bridge and come in from further back.', teeUp: 9, perch: true, fwStart: 40, hz: [{ t: 'ocean', side: 'L', from: -160, off: 24, offTee: 11, cliff: 26 }, { t: 'ocean', side: 'L', from: 122, to: 212, off: -20, cliff: 24, shape: 0.15 }, { t: 'mound', at: 175, side: 30, r: 16, h: 3 }, { t: 'pot', at: 252, side: 12 }, GB('FL', 3), GB('BR', 3)] },
      { par: 4, yd: 418, name: 'The Outcrop', note: 'The highest tee on the course, with the coast laid out below on the right and a sea arch beside the landing area. Downhill to a rocky outcrop ringed by bunkers. Go left of it to stay well clear of the cliffs.', teeUp: 9, perch: true, fwStart: 45, elev: -12, hz: [{ t: 'ocean', side: 'R', from: -160, off: 26, offTee: 12, cliff: 24, arch: 205, stacks: [330] }, { t: 'mound', at: 245, side: 2, r: 12, h: 3.5 }, { t: 'pot', at: 232, side: -6 }, { t: 'pot', at: 236, side: 9 }, { t: 'pot', at: 258, side: -4 }, { t: 'pot', at: 260, side: 8 }, GB('FR', 4), GB('BL', 4)] },
      { par: 5, yd: 528, name: 'Sea Road', note: 'From a knoll on the cliff edge, out along the cliffs high above the water, past a sea arch and stacks. Favour the right.', teeUp: 7, perch: true, fwStart: 45, hz: [{ t: 'ocean', side: 'L', from: -160, off: 19, offTee: 10, cliff: 26, arch: 135, stacks: [250, 400] }, { t: 'pot', at: 270, side: -12 }, { t: 'pot', at: 420, side: 14 }, GB('FR', 4)] },
      { par: 3, yd: 176, name: 'The Point', teeUp: 8, perch: true, note: 'A cliff-top par 3: the green sits out on a point over the Gulf, with sea on both sides and behind. A mid iron, if the wind lets you.', green: { r: 14, shape: 1.2 }, hz: [{ t: 'ocean', side: 'L', from: -160, off: 17, offTee: 10, cliff: 32 }, { t: 'ocean', side: 'R', from: 150, off: 18, cliff: 32 }, GB('FL', 2.5), GB('R', 3)] },
      { par: 4, yd: 398, name: 'Over the Drop', teeUp: 7, perch: true, fwStart: 40, note: 'From a knoll on the cliff edge, downhill with the cliffs down the right. A fade that holds its line is perfect; one that keeps going finds the Gulf.', elev: -10, legs: [[240, 18]], hz: [{ t: 'ocean', side: 'R', from: -160, off: 20, offTee: 11, cliff: 28, stacks: [210] }, { t: 'pot', at: 245, side: -16 }, GB('FL', 4), GB('L', 3)] },
      { par: 4, yd: 446, name: 'Last Light', note: 'The home hole bends left round a bay of the Gulf. The more of the bay you dare to carry, the shorter the way home; the safe line is out to the right. An angled green that opens up from the right.', teeUp: 8, perch: true, fwStart: 40, legs: [[240, -36]], green: { r: 14, shape: 1.3, rot: 0.6 }, hz: [{ t: 'ocean', side: 'L', from: -160, off: 13, offTee: 10, cliff: 20, shape: 0.4 }, { t: 'ocean', side: 'L', from: 150, to: 262, off: -3, cliff: 20, shape: 0.3 }, { t: 'pot', at: 270, side: 18 }, GB('FL', 5), GB('BR', 4)] }
    ]
  },
  {
    id: 'lavapoint', name: 'Lava Point', where: 'Kona coast, Hawaii', style: 'hawaii', backdrop: 'sea', group: 'tropical',
    how: 'A made-up course inspired by the lava coasts of Hawaii\'s Big Island: bright green fairways cut through fields of black lava rock, coconut palms and monkeypod trees, the Pacific along the shore and green ridges inland. A ball in the lava rock is lost: one stroke and a drop. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 392, name: 'Black Rock', note: 'Out through the lava. A tongue of black rock runs in from the right across most of the landing area. Play left of it, or carry it all.', hz: [{ t: 'lava', at: 236, side: 18, rx: 40, rd: 22, rot: 0.5 }, B(225, -20, 6), GB('FL', 4), GB('R', 4)] },
      { par: 5, yd: 522, name: 'Ridge View', note: 'Uphill toward the green ridges, round a lava field on the corner.', elev: 6, legs: [[290, -12]], hz: [{ t: 'lava', at: 300, side: 34, rx: 26, rd: 20 }, { t: 'lava', at: 430, side: -30, rx: 18, rd: 14 }, B(310, -22, 6), GB('FR', 5), GB('L', 4)] },
      { par: 3, yd: 182, name: 'Tide Pool', note: 'All carry over an inlet of the sea to a green on the far shore.', green: { r: 14 }, teeUp: 3, hz: [{ t: 'ocean', side: 'L', from: 30, to: 150, off: -32, drop: 2.5, beach: 6 }, GB('B', 4), GB('R', 3)] },
      { par: 4, yd: 410, name: 'Lava Walls', note: 'A dogleg right with lava rock close on both sides at the corner. Find the fairway.', legs: [[240, 18]], hz: [{ t: 'lava', side: 'L', from: 200, to: 330, off: 26 }, { t: 'lava', side: 'R', from: 210, to: 320, off: 28 }, GB('FL', 4), GB('BR', 4)] },
      { par: 4, yd: 362, name: 'Turtle Beach', note: 'Along a sandy beach on the right, where sea turtles come in to rest.', hz: [{ t: 'ocean', side: 'R', from: -40, off: 38, beach: 10 }, B(220, -18, 6), GB('L', 4)] },
      { par: 3, yd: 205, name: 'Point Break', note: 'To a green out on a point of black lava, the sea on three sides.', green: { r: 15 }, teeUp: 4, hz: [{ t: 'ocean', side: 'L', from: -60, off: 22, cliff: 4 }, { t: 'ocean', side: 'R', from: 110, off: 24, cliff: 4 }, GB('FL', 4)] },
      { par: 5, yd: 545, name: 'Long Flow', note: 'An old lava flow crosses the fairway on a slant at the second shot, then runs down the left to the green. Carry it or lay up short.', legs: [[300, 10]], hz: [{ t: 'lava', at: 330, side: 0, rx: 50, rd: 20, rot: -0.45 }, { t: 'lava', side: 'L', from: 380, to: 520, off: 24 }, B(250, 22, 6), GB('FR', 5), GB('BL', 4)] },
      { par: 4, yd: 380, name: 'Coconut Grove', note: 'Through a grove of coconut palms. Straight is good.', trees: 0.9, hz: [{ t: 'trees', side: 'L', off: 26 }, { t: 'trees', side: 'R', off: 26 }, GB('FL', 4), GB('FR', 4)] },
      { par: 4, yd: 418, name: 'Sunset', note: 'Home along the shore, the Pacific all down the left and whales offshore in winter.', hz: [{ t: 'ocean', side: 'L', from: -60, off: 30, beach: 8 }, { t: 'lava', at: 250, side: 34, rx: 20, rd: 16 }, GB('L', 4), GB('BR', 4)] }
    ]
  },
  {
    id: 'corallagoon', name: 'Coral Lagoon', where: 'Coral Coast, Fiji', style: 'fiji', backdrop: 'sea', group: 'tropical',
    how: 'A made-up course inspired by Fiji\'s Coral Coast: white sand beaches, a turquoise lagoon inside the reef, palms leaning out over the water and rolling green hills inland. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 378, name: 'Lagoon Start', note: 'Beside the lagoon, a white beach all down the left.', hz: [{ t: 'ocean', side: 'L', from: -60, off: 36, beach: 12 }, B(230, 20, 6), GB('FR', 4)] },
      { par: 4, yd: 402, name: 'Reef Run', note: 'The reef breaks on the right, and a lagoon inlet cuts in across the fairway short of the green. Lay up short of it or carry it.', legs: [[250, -8]], hz: [{ t: 'ocean', side: 'R', from: -40, to: 300, off: 32, beach: 10 }, { t: 'ocean', side: 'R', from: 300, to: 345, off: -14, beach: 6, drop: 2.5 }, { t: 'ocean', side: 'R', from: 345, off: 30, beach: 8 }, B(240, -20, 6), GB('L', 4), GB('BR', 3)] },
      { par: 3, yd: 158, name: 'Coral Isle', note: 'From a raised tee to a green on a little island of white sand and palms in the lagoon.', teeUp: 6, green: { r: 13 }, hz: [{ t: 'island', m: 30, beach: 5 }, { t: 'ocean', side: 'L', from: -60, off: 46, beach: 12 }] },
      { par: 5, yd: 512, name: 'Mangrove Creek', note: 'A creek from the mangroves crosses at the end of the drive zone, a pond waits right of the green.', legs: [[300, 12]], hz: [{ t: 'creek', at: 280, w: 10, angle: 8, wig: 5 }, { t: 'pond', at: 470, side: 30, rx: 22, rd: 20 }, GB('FL', 5)] },
      { par: 4, yd: 366, name: 'Hill Top', note: 'Inland and uphill to a green with views back over the lagoon.', elev: 8, teeUp: 4, hz: [{ t: 'trees', side: 'L', off: 28 }, B(220, 18, 6), GB('F', 3), GB('BL', 4)] },
      { par: 3, yd: 192, name: 'Ocean Shelf', note: 'Down to a green on a shelf above the beach. The lagoon runs down the left and round the back.', teeUp: 5, green: { r: 14 }, hz: [{ t: 'ocean', side: 'L', from: -60, off: 18, beach: 6 }, GB('R', 4)] },
      { par: 4, yd: 346, name: 'Two Coves', note: 'Short, between two sandy coves. A long iron off the tee is plenty.', hz: [{ t: 'ocean', side: 'L', from: 160, to: 300, off: 30, beach: 8 }, { t: 'ocean', side: 'R', from: 200, to: 330, off: 34, beach: 8 }, GB('FL', 4), GB('FR', 4)] },
      { par: 5, yd: 532, name: 'Long Lagoon', note: 'A long arm of the lagoon runs up the right for the second shot.', legs: [[280, -10]], hz: [{ t: 'water', side: 'R', from: 230, to: 470, off: 24, w: 60 }, B(270, -22, 7), GB('L', 5)] },
      { par: 4, yd: 420, name: 'Home Beach', note: 'Home along the white beach, the lagoon and the reef beyond on the left.', hz: [{ t: 'ocean', side: 'L', from: -60, off: 32, beach: 14 }, B(250, 22, 6), GB('L', 4), GB('BR', 4)] }
    ]
  },
  {
    id: 'hiddencove', name: 'Hidden Cove', where: 'A tropical island', style: 'cove', backdrop: 'sea', group: 'tropical',
    how: 'A made-up course in a jungle cove: tree ferns and palms, waterfalls down rock walls, and shots across the bay. Not a copy of any real course.',
    holes: [
      { par: 4, yd: 362, name: 'Jungle Gate', note: 'Out through the jungle, toward a waterfall behind the green.', hz: [{ t: 'trees', side: 'L', off: 24 }, { t: 'trees', side: 'R', off: 26 }, { t: 'prop', kind: 'waterfall', s: 1.5, green: true, pos: 'B', gap: 26 }, GB('FL', 4)] },
      { par: 3, yd: 176, name: 'Across the Bay', note: 'All carry across the bay to a green on the far side.', teeUp: 4, green: { r: 14 }, hz: [{ t: 'ocean', side: 'L', from: 25, to: 150, off: -34, beach: 6, drop: 3 }, GB('B', 4)] },
      { par: 4, yd: 392, name: 'The Falls', note: 'A stream from the falls crosses short of the green.', legs: [[250, 10]], hz: [{ t: 'creek', at: 330, w: 7, angle: -6, bridge: true }, { t: 'prop', kind: 'waterfall', s: 1.5, green: true, pos: 'BR', gap: 22 }, B(240, -18, 6), GB('L', 4)] },
      { par: 5, yd: 508, name: 'Canopy', note: 'A long dogleg left under tall trees. Cut the corner if you can carry it.', legs: [[280, -20]], trees: 0.8, hz: [{ t: 'trees', side: 'L', off: 26 }, { t: 'trees', side: 'R', off: 28 }, GB('FR', 5), GB('BL', 3)] },
      { par: 3, yd: 152, name: 'Lagoon Pool', note: 'Over a still pool to a green under a waterfall.', green: { r: 13 }, hz: [{ t: 'pond', at: 95, side: 0, rx: 22, rd: 24 }, { t: 'prop', kind: 'waterfall', s: 1.5, green: true, pos: 'BL', gap: 18 }, GB('R', 4)] },
      { par: 4, yd: 382, name: 'Cliff Path', note: 'Along a cliff over the cove. Everything kicks toward the sea on the left.', teeUp: 3, hz: [{ t: 'ocean', side: 'L', from: -60, off: 26, cliff: 12 }, B(232, 18, 6), GB('R', 4)] },
      { par: 4, yd: 332, name: 'Bay Carry', note: 'Drive across a corner of the bay. The longer the carry, the shorter the second.', legs: [[170, -14]], hz: [{ t: 'ocean', side: 'L', from: 30, to: 180, off: -22, drop: 2.5, beach: 6 }, GB('FL', 4), GB('BR', 3)] },
      { par: 3, yd: 198, name: 'Twin Falls', note: 'Two waterfalls pour into a pool that wraps round the front of a wide, shallow green. Carry the pool.', green: { r: 15, shape: 1.3 }, hz: [{ t: 'pond', at: 168, side: 0, rx: 30, rd: 12 },{ t: 'prop', kind: 'waterfall', s: 1.5, green: true, pos: 'BL', gap: 20 }, { t: 'prop', kind: 'waterfall', s: 1.5, green: true, pos: 'BR', gap: 20 }, GB('F', 4)] },
      { par: 5, yd: 522, name: 'Home Cove', note: 'Back round the cove, the beach and the bay along the right.', legs: [[300, 12]], hz: [{ t: 'ocean', side: 'R', from: -60, off: 34, beach: 10 }, B(270, -20, 7), GB('FL', 5)] }
    ]
  },
  {
    id: 'holly', name: 'Holly Hills', where: 'A Christmas course · 9 holes', style: 'winter', theme: 'christmas',
    how: 'A made-up Christmas course: snow in the rough, snowdrifts for bunkers, and frozen ponds the ball skates across. Snowmen, candy canes, presents and a gingerbread house are solid, so the ball bounces off them. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 372, name: 'Snowman Sentries', note: 'A big snowman stands in the middle of the landing area, with two more on guard at the edges. Go either side of him.', hz: [{ t: 'prop', kind: 'snowman', at: 244, side: 4, s: 1.7 }, { t: 'prop', kind: 'snowman', at: 232, side: -21, s: 1.4 }, { t: 'prop', kind: 'snowman', at: 252, side: 22, s: 1.4 }, GB('L', 5), { t: 'prop', kind: 'gifts', green: true, pos: 'BR', gap: 5 }] },
      { par: 3, yd: 152, name: 'The Skating Pond', note: 'A frozen pond wraps round the front of the green, and a runaway sleigh has crashed nose first through the ice. Land on the ice and the ball skates on.', green: { r: 14 }, hz: [{ t: 'pond', at: 108, side: -2, rx: 30, rd: 20, ice: true }, { t: 'prop', kind: 'sleigh', at: 104, side: -9, s: 1.5, rot: 0.7, pitch: 22, roll: -8, lift: -0.9 }, GB('L', 4), { t: 'prop', kind: 'gifts', green: true, pos: 'BL', gap: 4 }] },
      { par: 5, yd: 505, name: 'Candy Cane Lane', legs: [[262, 15]], note: 'Candy canes line the fairway and one stands in it. The striped jelly pad in the landing area bounces a ball high and on.', hz: [{ t: 'bounce', at: 250, side: -3, r: 9, long: 1.4 }, { t: 'prop', kind: 'cane', at: 405, side: -5, s: 1.5 }, { t: 'props', kind: 'cane', from: 70, to: 470, every: 36, s: 1.2 }, GB('FL', 5), GB('R', 4)] },
      { par: 4, yd: 338, name: 'Gingerbread Corner', legs: [[222, -30]], note: 'Dogleg left round a gingerbread house. Stop your drive in the red circle by the chimney and it shoots the ball up the chimney and onto the green.', trees: 1.1, hz: [{ t: 'pad', kind: 'chimney', at: 232, side: 6, r: 9 }, { t: 'prop', kind: 'house', at: 206, side: -30, s: 1.6, rot: 0.5 }, GB('R', 5), GB('BL', 4)] },
      { par: 3, yd: 176, name: 'Present Pile', note: 'You tee off from a rooftop high above the green, with piles of presents round it. It plays shorter than it looks.', teeUp: 14, green: { r: 14 }, hz: [{ t: 'prop', kind: 'gifts', at: 20, side: -13, s: 1.6 }, { t: 'prop', kind: 'gifts', at: 22, side: 14, s: 1.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'FL', gap: 2.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'FR', gap: 2.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'B', gap: 3 }, { t: 'prop', kind: 'gift', green: true, pos: 'L', gap: 2, s: 1.3 }, { t: 'prop', kind: 'gift', green: true, pos: 'R', gap: 2, s: 1.3, rot: 0.6 }] },
      { par: 4, yd: 402, name: 'Snowball Fort', note: 'Two snow walls across the landing area, with a gap in the middle and room round the ends.', hz: [{ t: 'prop', kind: 'wall', at: 240, side: -13, s: 1.2 }, { t: 'prop', kind: 'wall', at: 240, side: 13, s: 1.2 }, { t: 'prop', kind: 'snowman', at: 300, side: -21 }, GB('FR', 5), GB('BL', 4)] },
      { par: 4, yd: 364, name: 'Frozen Stream', legs: [[250, -16]], note: 'A frozen stream cuts across the fairway on a slant, so the longer you go left the further you carry. A drive that lands on the ice skates on.', hz: [{ t: 'prop', kind: 'gifts', at: 318, side: -4, s: 1.4 }, { t: 'pond', at: 238, side: 0, rx: 52, rd: 8, rot: 0.55, ice: true }, B(200, 18, 6), GB('FL', 5)] },
      { par: 3, yd: 138, name: 'Under the Tree', note: 'From a raised tee, down into a snowy bowl under the big tree: land on the slopes and the ball runs down to the green.', teeUp: 7, green: { r: 13, up: -3 }, hz: [{ t: 'prop', kind: 'xtree', green: true, pos: 'B', gap: 10, s: 1.4 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BL', gap: 4 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BR', gap: 4 }, GB('FL', 4), GB('FR', 4)] },
      { par: 5, yd: 520, name: 'Home for Christmas', legs: [[285, -14]], note: 'Snowmen at the turn, a frozen pond on the right going in, and the tree lit up behind the last green.', hz: [{ t: 'prop', kind: 'sleigh', at: 410, side: 5, s: 1.3, rot: 0.4 }, { t: 'prop', kind: 'snowman', at: 275, side: 22, s: 1.3 }, { t: 'prop', kind: 'snowman', at: 292, side: -21, s: 1.3 }, { t: 'pond', at: 440, side: 30, rx: 18, rd: 26, ice: true }, GB('FL', 5), { t: 'prop', kind: 'xtree', green: true, pos: 'B', gap: 11, s: 1.4 }, { t: 'prop', kind: 'sleigh', green: true, pos: 'BR', gap: 5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BL', gap: 5 }] }
    ]
  },
  {
    id: 'fossil', name: 'Fossil Falls', where: 'Dinosaur valley · 9 holes', style: 'jurassic', theme: 'dinosaurs',
    how: 'A made-up dinosaur course. The dinosaurs and the giant rib cages are solid: the ball bounces off them, and you can fly it through the gaps between the ribs. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 380, name: 'Long Neck', note: 'A long-necked dinosaur grazes beside the landing area. Stop your drive in the steaming pool and the geyser blasts the ball onto the green.', hz: [{ t: 'pad', kind: 'geyser', at: 238, side: -7, r: 9 }, { t: 'prop', kind: 'dino', at: 240, side: 34, rot: 1.4 }, GB('L', 5), { t: 'prop', kind: 'eggs', green: true, pos: 'BR', gap: 4 }] },
      { par: 3, yd: 162, name: 'Nest Egg', note: 'From a raised tee down into a giant nest ringed with eggs: land on its slopes and the ball feeds down to the green.', teeUp: 7, green: { r: 14, up: -2.5 }, hz: [{ t: 'prop', kind: 'eggs', green: true, pos: 'L', gap: 7, s: 1.3 }, { t: 'prop', kind: 'eggs', green: true, pos: 'R', gap: 7, s: 1.3 }, { t: 'prop', kind: 'eggs', green: true, pos: 'B', gap: 7, s: 1.3 }, { t: 'pond', at: 112, side: 0, rx: 26, rd: 14 }, { t: 'prop', kind: 'eggs', green: true, pos: 'FL', gap: 3 }, GB('R', 4)] },
      { par: 5, yd: 525, name: 'Rib Cage', note: 'Drive through the giant rib cage, or over it. A dinosaur watches from the left.', legs: [[300, 12]], hz: [{ t: 'prop', kind: 'ribs', at: 150, side: 0 }, { t: 'prop', kind: 'dino', at: 310, side: -36, rot: -1.3 }, GB('FL', 5), GB('R', 4)] },
      { par: 4, yd: 352, name: 'Lagoon Bend', note: 'Dogleg right round a lagoon, with a long-necked dinosaur wading in it right at the corner. Cut the corner over its back if you dare.', legs: [[230, 24]], hz: [{ t: 'prop', kind: 'eggs', at: 298, side: 5, s: 1.6 }, { t: 'prop', kind: 'dino', at: 215, side: 46, s: 1.2, rot: 2.2, lift: -2.2 }, { t: 'water', side: 'R', from: 150, to: 300, off: 24, w: 46 }, GB('L', 5), { t: 'prop', kind: 'eggs', green: true, pos: 'BL', gap: 4 }] },
      { par: 3, yd: 186, name: 'Volcano View', note: 'You tee off from high on the volcano, down to a green far below. A river of lava runs across in front of it, so carry the lot.', teeUp: 16, elev: -6, hz: [{ t: 'lava', at: 136, side: 0, rx: 46, rd: 16, rot: -0.35 }, GB('L', 5), GB('R', 5), GB('B', 4), { t: 'prop', kind: 'volcano', green: true, pos: 'B', gap: 380 }] },
      { par: 4, yd: 412, name: 'Herd Crossing', note: 'Two dinosaurs stand either side of the landing area. Thread it between them.', hz: [{ t: 'prop', kind: 'dino', at: 245, side: 3, s: 0.55, rot: 1.2 }, { t: 'prop', kind: 'dino', at: 228, side: -34, rot: -1.5 }, { t: 'prop', kind: 'dino', at: 262, side: 35, rot: 1.6 }, GB('FR', 5)] },
      { par: 4, yd: 332, name: 'Bone Yard', note: 'Your approach flies over a rib cage in front of the green.', hz: [{ t: 'prop', kind: 'ribs', at: 262, side: 0, s: 0.9 }, GB('FL', 4), GB('BR', 4)] },
      { par: 3, yd: 142, name: 'Hatchery', note: 'Nests of eggs ring a small green.', green: { r: 11 }, hz: [{ t: 'prop', kind: 'eggs', green: true, pos: 'FL', gap: 2.5 }, { t: 'prop', kind: 'eggs', green: true, pos: 'FR', gap: 2.5 }, { t: 'prop', kind: 'eggs', green: true, pos: 'B', gap: 3 }] },
      { par: 5, yd: 548, name: 'The Big One', note: 'Rib cage off the tee, a dinosaur at the turn, the volcano behind the last green.', legs: [[320, -14]], hz: [{ t: 'prop', kind: 'ribs', at: 160, side: 0 }, { t: 'prop', kind: 'dino', at: 335, side: 36, rot: 1.3 }, GB('FL', 5), GB('R', 5), { t: 'prop', kind: 'volcano', green: true, pos: 'B', gap: 420 }] }
    ]
  },
  {
    id: 'skull', name: 'Skull Cove', where: 'Pirate cove · 9 holes', style: 'pirate', theme: 'pirates', backdrop: 'sea',
    how: 'A made-up pirate course by a turquoise sea. The wrecked ships, cannons, chests and palms are solid: the ball bounces off them. The cannons fire puffs of smoke for show, and the kraken stays in the water. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 362, name: 'Shipwreck', note: 'A ship has run aground on the left, its bow driven up into the side of the fairway and its stern still in the sea. Play right of it, or carry the wreck.', teeUp: 3, hz: [{ t: 'ocean', side: 'L', from: -60, off: 28, beach: 7, drop: 4 }, { t: 'prop', kind: 'ship', at: 205, side: -32, s: 1.9, rot: 1.2, roll: 14, pitch: -6, lift: -1.6 }, { t: 'props', kind: 'palm', from: 60, to: 320, every: 40, side: 'R', off: 26 }, { t: 'prop', kind: 'chest', at: 236, side: -14, rot: 0.6 }, GB('R', 5)] },
      { par: 3, yd: 150, name: 'Kraken Bay', note: 'You tee off from the lookout high on the cliff to a green on a rock out in the bay. The kraken rises right beside it.', teeUp: 11, hz: [{ t: 'island', m: 9, beach: 3 }, { t: 'ocean', side: 'R', from: 40, off: 20 }, { t: 'prop', kind: 'kraken', at: 130, side: 30, s: 1.3 }, { t: 'prop', kind: 'chest', green: true, pos: 'BL', gap: 0.5, s: 0.8 }] },
      { par: 5, yd: 515, name: 'Cannon Row', note: 'Cannons line the left. They fire for show, but the cannons themselves are solid.', legs: [[290, -12]], hz: [{ t: 'prop', kind: 'cannon', at: 300, side: 6, s: 1.6, rot: 0.8 }, { t: 'props', kind: 'cannon', from: 80, to: 440, every: 72, side: 'L', off: 28, s: 1.2 }, { t: 'props', kind: 'palm', from: 70, to: 470, every: 36, side: 'R', off: 25 }, GB('FR', 5), GB('L', 4)] },
      { par: 4, yd: 342, name: 'Palm Alley', note: 'Palms all the way down both sides. Hit one and it kicks the ball away.', hz: [{ t: 'prop', kind: 'palm', at: 248, side: 3, s: 1.3 }, { t: 'props', kind: 'palm', from: 60, to: 320, every: 32 }, GB('FL', 4), GB('R', 4)] },
      { par: 3, yd: 176, name: 'Plank Walk', note: 'Water left and right of a narrow approach. A cannon guards each side of the green.', hz: [{ t: 'ocean', side: 'L', from: 60, off: 22 }, { t: 'ocean', side: 'R', from: 60, off: 22 }, { t: 'prop', kind: 'cannon', green: true, pos: 'FL', gap: 3 }, { t: 'prop', kind: 'cannon', green: true, pos: 'FR', gap: 3 }] },
      { par: 4, yd: 402, name: 'Low Tide', note: 'At low tide an old wreck lies on its side on the beach to the right, its masts across the edge of the fairway. Draw it round the masts or go over them.', hz: [{ t: 'prop', kind: 'chest', at: 335, side: -5, s: 1.8 }, { t: 'prop', kind: 'ship', at: 250, side: 30, s: 1.5, rot: -0.15, roll: -62, lift: -0.6 }, { t: 'ocean', side: 'R', off: 34, beach: 10, drop: 3 }, { t: 'props', kind: 'palm', from: 80, to: 380, every: 44, side: 'L', off: 26 }, GB('FL', 5)] },
      { par: 4, yd: 332, name: 'Powder Keg', note: 'Stop your drive in the gold circle and the cannon fires the ball at the green. Cannons sit either side of the green too.', hz: [{ t: 'pad', kind: 'cannon', at: 222, side: 5, r: 9 }, { t: 'prop', kind: 'cannon', green: true, pos: 'L', gap: 2.5 }, { t: 'prop', kind: 'cannon', green: true, pos: 'R', gap: 2.5 }, { t: 'prop', kind: 'chest', green: true, pos: 'B', gap: 4 }, GB('FL', 4), { t: 'props', kind: 'palm', from: 60, to: 300, every: 40, side: 'R', off: 24 }] },
      { par: 3, yd: 132, name: 'Treasure Hunt', note: 'Treasure island: from a raised tee to a green on a little island with a sandy beach, palms and a treasure chest. Carry the water.', teeUp: 7, hz: [{ t: 'island', m: 22, beach: 7 }, { t: 'prop', kind: 'chest', green: true, pos: 'B', gap: 6 }, { t: 'prop', kind: 'palm', green: true, pos: 'BL', gap: 6 }, { t: 'prop', kind: 'palm', green: true, pos: 'BR', gap: 5.5 }] },
      { par: 5, yd: 532, name: 'Home Port', note: 'The sea all down the left, a wreck at the turn and cannons by the last green.', legs: [[300, 14]], hz: [{ t: 'ocean', side: 'L', off: 26 }, { t: 'prop', kind: 'ship', at: 285, side: -18, rot: -0.3 }, { t: 'prop', kind: 'cannon', green: true, pos: 'FL', gap: 3 }, { t: 'prop', kind: 'cannon', green: true, pos: 'FR', gap: 3 }, { t: 'prop', kind: 'chest', green: true, pos: 'B', gap: 4 }, { t: 'props', kind: 'palm', from: 70, to: 480, every: 40, side: 'R', off: 25 }] }
    ]
  },
  {
    id: 'hollow', name: 'Hollow Creek', where: 'Haunted hills · 9 holes', style: 'haunted', theme: 'haunted',
    how: 'A made-up haunted course at dusk: fog over black water, ghosts drifting at the edges, crooked dead trees, gravestones and jack-o-lanterns. The trees, gravestones, fences and pumpkins are solid; the ghosts are not. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 372, name: 'Crooked Trees', note: 'Dead trees reach into the landing area from both sides, one right in the left half.', hz: [{ t: 'prop', kind: 'deadtree', at: 222, side: -24, s: 1.5, roll: -18 }, { t: 'prop', kind: 'deadtree', at: 240, side: -7, s: 1.2, roll: 8 }, { t: 'prop', kind: 'deadtree', at: 258, side: 24, s: 1.6, roll: 20 }, GB('FR', 5), { t: 'prop', kind: 'pumpkin', green: true, pos: 'BL', gap: 3 }] },
      { par: 3, yd: 156, name: 'Graveyard', note: 'A bunker in front, ringed by gravestones. Black water on the left.', hz: [{ t: 'bunker', at: 116, side: -6, r: 6 }, { t: 'prop', kind: 'graves', at: 111, side: -15, rot: 0.5, roll: 7 }, { t: 'prop', kind: 'graves', at: 122, side: 3, rot: -0.4, roll: -9, pitch: 5 }, { t: 'pond', at: 120, side: -28, rx: 14, rd: 22 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'BR', gap: 3 }] },
      { par: 5, yd: 506, name: 'Black Water', note: 'Dogleg left round a black lake. Lanterns light the way in.', legs: [[290, -24]], hz: [{ t: 'water', side: 'L', from: 220, to: 420, off: 24, w: 50 }, { t: 'prop', kind: 'deadtree', at: 300, side: -40, s: 1.8, roll: -14, lift: -1.2 }, { t: 'prop', kind: 'deadtree', at: 200, side: 26, s: 1.3 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FL', gap: 3 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FR', gap: 3 }, GB('R', 5)] },
      { par: 4, yd: 346, name: 'Iron Gate', note: 'Two iron fences cross the landing area, with a gate-wide gap between them.', hz: [{ t: 'prop', kind: 'fence', at: 226, side: -12, s: 1.1 }, { t: 'prop', kind: 'fence', at: 226, side: 12, s: 1.1 }, GB('FL', 4), GB('BR', 4)] },
      { par: 3, yd: 172, name: 'Pumpkin Patch', note: 'The green sits up on top of a crypt, ringed with jack-o-lanterns. Come up short and it rolls back down.', green: { r: 14, up: 3.5 }, hz: [{ t: 'prop', kind: 'pumpkin', green: true, pos: 'FL', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FR', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'L', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'R', gap: 2 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'B', gap: 2 }, GB('F', 4)] },
      { par: 4, yd: 396, name: 'Lantern Walk', note: 'Lanterns line both sides. Stop your drive in the purple circle and the portal sends the ball to the green.', hz: [{ t: 'pad', kind: 'portal', at: 232, side: -7, r: 9 }, { t: 'props', kind: 'pumpkin', from: 70, to: 360, every: 38, off: 22 }, { t: 'prop', kind: 'deadtree', at: 250, side: 14, s: 1.3 }, GB('FL', 5)] },
      { par: 4, yd: 336, name: 'The Mist', note: 'A creek crosses short of the green, black and still.', hz: [{ t: 'prop', kind: 'graves', at: 292, side: -5 }, { t: 'creek', at: 245, w: 7, angle: 8, bridge: true }, { t: 'prop', kind: 'deadtree', at: 200, side: -22, s: 1.2 }, GB('BR', 4)] },
      { par: 3, yd: 146, name: 'Last Rites', note: 'You tee off from the old bell tower, high above a green with gravestones behind it. Don\'t go long.', teeUp: 13, hz: [{ t: 'prop', kind: 'graves', green: true, pos: 'B', gap: 3 }, { t: 'prop', kind: 'fence', green: true, pos: 'B', gap: 8 }, GB('FL', 4), GB('FR', 4)] },
      { par: 5, yd: 524, name: 'Midnight', note: 'Dead trees off the tee, a graveyard bunker at the turn, lanterns by the last green.', legs: [[300, 16]], hz: [{ t: 'prop', kind: 'deadtree', at: 230, side: -10, s: 1.3 }, { t: 'prop', kind: 'deadtree', at: 245, side: 22, s: 1.3 }, { t: 'bunker', at: 330, side: 16, r: 6 }, { t: 'prop', kind: 'graves', at: 325, side: 7, rot: 0.5 }, { t: 'prop', kind: 'graves', at: 336, side: 25, rot: -0.4 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FL', gap: 3 }, { t: 'prop', kind: 'pumpkin', green: true, pos: 'FR', gap: 3 }, { t: 'prop', kind: 'graves', green: true, pos: 'BL', gap: 5 }] }
    ]
  },
  {
    id: 'mars', name: 'Red Planet Links', where: 'Mars base · 9 holes', style: 'mars', theme: 'mars', air: { g: 0.6, rho: 0.55 },
    how: 'A made-up course on Mars. Gravity is lower and the air is thinner, so every club flies about two thirds further, and the holes are longer to match. Craters are bunkers. The rocket, domes, rovers and dishes are solid.',
    holes: [
      { par: 4, yd: 640, name: 'Touchdown', note: 'Lower gravity: your drives fly much further. Craters in the landing area.', fw: 60, width: 90, hz: [{ t: 'prop', kind: 'dish', at: 565, side: 7, s: 1.6 }, { t: 'hollow', at: 380, side: -16, r: 13, depth: 1.6 }, { t: 'bunker', at: 380, side: -16, r: 8 }, { t: 'hollow', at: 410, side: 22, r: 12, depth: 1.6 }, { t: 'bunker', at: 410, side: 22, r: 7 }, { t: 'prop', kind: 'dome', at: 200, side: -70, s: 1.2 }, GB('FR', 6)] },
      { par: 3, yd: 265, name: 'Habitat', note: 'Land on the bounce pad short of the green and it springs the ball on, low gravity and all.', green: { r: 15 }, hz: [{ t: 'bounce', at: 222, side: 0, r: 11 }, { t: 'hollow', at: 200, side: 0, r: 14, depth: 1.6 }, { t: 'bunker', at: 200, side: 0, r: 9 }, { t: 'prop', kind: 'dome', green: true, pos: 'BL', gap: 8 }, { t: 'prop', kind: 'dome', green: true, pos: 'BR', gap: 10, s: 0.8 }, GB('L', 5)] },
      { par: 5, yd: 920, name: 'The Long Haul', note: 'A rover parked in the fairway and a field of craters.', fw: 60, width: 90, legs: [[520, -12]], hz: [{ t: 'prop', kind: 'rover', at: 420, side: -10, s: 1.3 }, { t: 'hollow', at: 520, side: 14, r: 14, depth: 1.6 }, { t: 'bunker', at: 520, side: 14, r: 9 }, { t: 'hollow', at: 600, side: -18, r: 13, depth: 1.6 }, { t: 'bunker', at: 600, side: -18, r: 8 }, { t: 'hollow', at: 760, side: 6, r: 12, depth: 1.6 }, { t: 'bunker', at: 760, side: 6, r: 7 }, GB('FL', 6)] },
      { par: 4, yd: 590, name: 'Dish Ridge', note: 'Dishes line the ridge on the right. Uphill all the way.', fw: 60, width: 90, elev: 12, hz: [{ t: 'prop', kind: 'rover', at: 500, side: 6, s: 1.3, rot: 0.9 }, { t: 'props', kind: 'dish', from: 160, to: 520, every: 90, side: 'R', off: 40, s: 1.3 }, { t: 'hollow', at: 400, side: -12, r: 13, depth: 1.6 }, { t: 'bunker', at: 400, side: -12, r: 8 }, GB('R', 5)] },
      { par: 3, yd: 290, name: 'Crater Rim', note: 'You tee off from the crater rim, over one crater to a green down in another.', teeUp: 10, green: { r: 15, up: -3 }, hz: [{ t: 'hollow', at: 245, side: 0, r: 18, depth: 1.6 }, { t: 'bunker', at: 245, side: 0, r: 13 }, { t: 'hollow', green: true, r: 30, depth: 3 }, GB('B', 5)] },
      { par: 4, yd: 660, name: 'Rover Tracks', note: 'One rover waits at the edge of the landing area, and another has rolled over in the middle of it.', fw: 60, width: 90, hz: [{ t: 'prop', kind: 'rover', at: 390, side: -26, s: 1.2, rot: 1.2 }, { t: 'prop', kind: 'rover', at: 405, side: 6, s: 1.5, rot: -1.0, roll: 160, lift: 1.2 }, { t: 'hollow', at: 560, side: 8, r: 12, depth: 1.6 }, { t: 'bunker', at: 560, side: 8, r: 7 }, GB('FL', 5)] },
      { par: 4, yd: 560, name: 'Dust Bowl', note: 'Craters right through the middle. Stop your drive on the orange launch pad and the rocket fires the ball to the green.', fw: 60, width: 90, legs: [[380, 16]], hz: [{ t: 'pad', kind: 'rocket', at: 390, side: 2, r: 10 }, { t: 'hollow', at: 330, side: -6, r: 13, depth: 1.6 }, { t: 'bunker', at: 330, side: -6, r: 8 }, { t: 'hollow', at: 370, side: 20, r: 12, depth: 1.6 }, { t: 'bunker', at: 370, side: 20, r: 7 }, { t: 'hollow', at: 420, side: -24, r: 13, depth: 1.6 }, { t: 'bunker', at: 420, side: -24, r: 8 }, GB('BR', 5)] },
      { par: 3, yd: 245, name: 'Base Camp', note: 'A small green tucked between two domes.', green: { r: 13 }, hz: [{ t: 'prop', kind: 'dome', green: true, pos: 'L', gap: 6, s: 0.7 }, { t: 'prop', kind: 'dome', green: true, pos: 'R', gap: 6, s: 0.7 }, GB('F', 5)] },
      { par: 5, yd: 940, name: 'Launch Pad', note: 'The rocket stands behind the last green. Craters and a rover on the way.', fw: 60, width: 90, legs: [[500, 10]], hz: [{ t: 'hollow', at: 450, side: 14, r: 14, depth: 1.6 }, { t: 'bunker', at: 450, side: 14, r: 9 }, { t: 'prop', kind: 'rover', at: 560, side: -22, s: 1.2 }, { t: 'hollow', at: 740, side: -8, r: 13, depth: 1.6 }, { t: 'bunker', at: 740, side: -8, r: 8 }, { t: 'prop', kind: 'rocket', green: true, pos: 'B', gap: 10, s: 1.2 }, { t: 'prop', kind: 'dish', green: true, pos: 'BR', gap: 8 }, GB('FL', 6)] }
    ]
  },
  {
    id: 'twister', name: 'Twister Flats', where: 'Wild weather · 9 holes', style: 'storm', theme: 'weather',
    how: 'A made-up course in a storm: rain, thunder and lightning. Twisters lift the ball and throw it about if it flies through them, and quicksand swallows it like water. Twisters stay put during a hole, so you can see where they are. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 382, name: 'Funnel Cloud', note: 'A twister spins in the left of the landing area. Fly through it and it throws the ball about.', hz: [{ t: 'twister', at: 232, side: -11, r: 8 }, GB('FR', 5), { t: 'prop', kind: 'hays', green: true, pos: 'BL', gap: 4 }] },
      { par: 3, yd: 162, name: 'Quicksand', note: 'You tee off from the top of a hill. A quicksand pit sits front left of the green.', teeUp: 10, hz: [{ t: 'quick', at: 140, side: -9, r: 7 }, GB('R', 4), { t: 'prop', kind: 'windsock', green: true, pos: 'BR', gap: 5 }] },
      { par: 5, yd: 522, name: 'Dust Devil', note: 'A twister in the right half at the turn, hay bales on the left.', legs: [[300, -12]], hz: [{ t: 'twister', at: 282, side: 12, r: 8 }, { t: 'prop', kind: 'hays', at: 205, side: -26 }, GB('FL', 5), { t: 'quick', at: 470, side: 16, r: 6 }] },
      { par: 4, yd: 352, name: 'Sinking Sands', note: 'Quicksand either side of the landing area, and a trampoline between them that bounces the ball on.', hz: [{ t: 'bounce', at: 238, side: 0, r: 8 }, { t: 'quick', at: 232, side: -17, r: 8 }, { t: 'quick', at: 244, side: 17, r: 8 }, GB('BR', 4)] },
      { par: 3, yd: 182, name: 'Eye of the Storm', note: 'A twister sits right of the line to the green. Go left of it, or high over it.', hz: [{ t: 'twister', at: 118, side: 10, r: 7 }, GB('L', 4), GB('B', 4)] },
      { par: 4, yd: 402, name: 'Hay Day', note: 'Hay bales in the rough and in the fairway. Stop your drive in the blue circle and the water spout blasts the ball to the green.', hz: [{ t: 'pad', kind: 'geyser', at: 262, side: -9, r: 9 }, { t: 'prop', kind: 'hays', at: 252, side: 5, s: 1.4, roll: 25, pitch: -12 }, { t: 'prop', kind: 'windsock', at: 12, side: 16 }, { t: 'props', kind: 'hays', from: 120, to: 360, every: 60, off: 26 }, { t: 'quick', at: 300, side: -8, r: 6 }, GB('FR', 5)] },
      { par: 4, yd: 342, name: 'Twin Twisters', note: 'Two twisters, one each side. Thread the gap between them.', hz: [{ t: 'twister', at: 205, side: -19, r: 8 }, { t: 'twister', at: 262, side: 17, r: 8 }, GB('FL', 4)] },
      { par: 3, yd: 142, name: 'Sink or Swim', note: 'Quicksand in front and behind a small green.', green: { r: 12 }, hz: [{ t: 'quick', at: 118, side: 2, r: 6 }, { t: 'quick', at: 168, side: -3, r: 5 }, GB('R', 4)] },
      { par: 5, yd: 542, name: 'The Big Blow', note: 'Twisters both sides of the second shot, quicksand by the last green.', legs: [[290, 10]], hz: [{ t: 'prop', kind: 'hays', at: 430, side: -6, s: 1.2 }, { t: 'twister', at: 300, side: -20, r: 8 }, { t: 'twister', at: 330, side: 22, r: 8 }, { t: 'quick', at: 520, side: 14, r: 6 }, { t: 'prop', kind: 'hays', at: 240, side: -26 }, GB('FL', 5)] }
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
  // par patterns that add up nicely
  const p9 = [[4, 4, 3, 5, 4, 3, 4, 5, 4], [4, 5, 3, 4, 4, 3, 5, 4, 4], [5, 4, 3, 4, 4, 5, 3, 4, 4], [4, 3, 4, 5, 4, 4, 3, 4, 5]];
  let pars = p9[Math.floor(R() * p9.length)].slice();
  if (nHoles === 18) pars = pars.concat(p9[Math.floor(R() * p9.length)]);
  const holes = pars.map((par, i) => genHole(par, R, style, i));
  signatureHoles(holes, R, style);
  const SIG = { tree: 'a lone tree', cape: 'round a lake', creek: 'over a creek', carry: 'over water' };
  const sigs = holes.map((h, i) => h.sig ? `${i + 1} (${SIG[h.sig]})` : null).filter(Boolean);
  return { id: 'gen' + seed, name, where: 'Generated course #' + seed, style, generated: true, seed, backdrop: style === 'coastal' || style === 'links' ? 'sea' : null,
    how: 'Made up by the course generator. Every number gives a different course.' + (sigs.length ? ` Signature holes: ${sigs.join(', ')}.` : ''), holes };
}

function genHole(par, R, style, i) {
  const pick = (a, b) => a + R() * (b - a);
  const yd = Math.round(par === 3 ? pick(125, 215) : par === 4 ? pick(320, 450) : pick(480, 580));
  const h = { par, yd, hz: [] };
  if (par > 3 && R() < 0.65) {
    const turnAt = par === 4 ? pick(210, 260) : pick(240, 300);
    const turn = (R() < 0.5 ? -1 : 1) * pick(10, 32);
    h.legs = [[turnAt, turn]];
    if (par === 5 && R() < 0.5) h.legs.push([turnAt + pick(150, 200), -turn * pick(0.4, 1.2)]);
  }
  if (R() < 0.35) h.elev = Math.round(pick(-8, 8));
  h.green = { r: Math.round(pick(11, 17)), shape: pick(0.75, 1.35), tilt: [pick(-0.015, 0.015), pick(-0.018, 0.006)] };
  h.fw = Math.round(pick(24, 38));
  // fairway bunkers near the landing area
  const land = par === 3 ? 0 : pick(215, 265);
  if (par > 3) {
    const nb = Math.floor(pick(0, 3.2));
    for (let k = 0; k < nb; k++) h.hz.push(B(Math.round(land + pick(-20, 30)), (R() < 0.5 ? -1 : 1) * pick(h.fw / 2 + 2, h.fw / 2 + 9), Math.round(pick(4, 8))));
  }
  const gpos = ['FL', 'FR', 'L', 'R', 'B', 'F'];
  const ng = Math.floor(pick(1, 3.6));
  for (let k = 0; k < ng; k++) h.hz.push(GB(gpos.splice(Math.floor(R() * gpos.length), 1)[0], Math.round(pick(4, 7))));
  // water
  const wr = R();
  if (par === 3 && wr < 0.2) h.hz.push({ t: 'pond', at: Math.round(yd * pick(0.45, 0.7)), side: pick(-8, 8), rx: pick(20, 34), rd: pick(18, 30) });
  else if (par > 3 && wr < 0.12) h.hz.push({ t: 'water', side: R() < 0.5 ? 'L' : 'R', from: Math.round(pick(150, 250)), off: Math.round(h.fw / 2 + pick(5, 14)) });
  else if (par > 3 && wr < 0.2) h.hz.push({ t: 'creek', at: Math.round(par === 4 ? yd - pick(70, 120) : pick(300, 380)), w: Math.round(pick(4, 7)), angle: pick(-20, 20) });
  else if (par > 3 && wr < 0.3) h.hz.push({ t: 'pond', at: Math.round(land + pick(10, 50)), side: (R() < 0.5 ? -1 : 1) * pick(h.fw / 2 + 12, h.fw / 2 + 20), rx: pick(12, 20), rd: pick(16, 28) });
  if (style === 'coastal' && par > 3 && R() < 0.4) h.hz.push({ t: 'ocean', side: R() < 0.5 ? 'L' : 'R', from: Math.round(pick(0, 120)), off: Math.round(h.fw / 2 + pick(8, 16)) });
  if (R() < 0.15) h.hz.push({ t: 'ob', side: R() < 0.5 ? 'L' : 'R', off: Math.round(h.fw / 2 + pick(14, 24)) });
  return h;
}

// A few signature holes per round, the way good architects place them: spread out, each a different question,
// quiet holes between, and always a fair way round for a shorter hitter.
//   tree:  a lone broad tree in the landing area, to play round, over or short of
//   cape:  a dogleg round the corner of a lake; carry as much of it as you dare
//   creek: a creek across the fairway that asks long hitters to lay up (with a footbridge)
//   carry: a par 3 over water with room to bail out to one side
function signatureHoles(holes, R, style) {
  const pick = (a, b) => a + R() * (b - a);
  // about one hole in three gets a feature (Andrew, Dec 24: something every 2 or 3 holes, not overdone)
  const n = Math.round(holes.length / 3), kinds = ['carry', 'cape', 'creek', 'tree'].filter(k => !(k === 'tree' && style === 'links'));
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const used = new Set(), chosen = [];
  const size = Math.floor(holes.length / n);
  for (let k = 0; k < n; k++) {
    // a hole in this stretch of the round that suits the kind, not next to another signature hole; if no hole
    // there suits it, the next kind in the list that does
    let kind = null, cand = [];
    for (let j = 0; j < kinds.length && !cand.length; j++) {
      kind = kinds[(k + j) % kinds.length]; cand = [];
      for (let i = Math.max(1, k * size); i < Math.min(holes.length, (k + 1) * size); i++) {
        const h = holes[i];
        if (used.has(i - 1) || used.has(i + 1) || used.has(i)) continue;
        if (kind === 'carry' ? h.par === 3 : h.par > 3) cand.push(i);
      }
    }
    if (!cand.length) continue;
    const i = cand[Math.floor(R() * cand.length)], h = holes[i];
    used.add(i); chosen.push(kind);
    // clear the random water off a signature hole so the one idea stands out
    h.hz = h.hz.filter(z => !['pond', 'water', 'creek', 'ob'].includes(z.t));
    h.sig = kind;
    if (kind === 'tree') {
      const at = h.par === 4 ? Math.round(pick(205, 235)) : Math.round(pick(225, 255));
      h.legs = null;
      h.hz = h.hz.filter(z => !(z.t === 'bunker' && Math.abs(z.at - at) < 40));
      h.hz.push({ t: 'tree', at, side: (R() < 0.5 ? -1 : 1) * pick(h.fw * 0.12, h.fw * 0.24), h: Math.round(pick(18, 22)), r: pick(7.6, 9), kind: style === 'parkland' || style === 'autumn' ? 'leaf' : 'pine' });
      h.note = 'A lone tree guards the landing area: go round it, over it, or lay up short.';
    } else if (kind === 'cape') {
      const turnAt = h.par === 4 ? Math.round(pick(220, 245)) : Math.round(pick(250, 280)), dir = R() < 0.5 ? -1 : 1, turn = dir * pick(22, 30);
      h.legs = [[turnAt, turn]];
      h.hz = h.hz.filter(z => z.t !== 'bunker');
      h.hz.push({ t: 'water', side: dir < 0 ? 'L' : 'R', from: turnAt - 80, to: turnAt + 75, off: Math.round(h.fw / 2 + 3), w: 52 });
      h.hz.push({ t: 'bunker', at: turnAt + 20, side: -dir * (h.fw / 2 + 4), r: 6 });
      h.note = `Dogleg ${dir < 0 ? 'left' : 'right'} round a lake. Carry the corner to shorten it, or play out to the ${dir < 0 ? 'right' : 'left'}.`;
    } else if (kind === 'creek') {
      if (h.par === 4) h.yd = Math.max(h.yd, 380);
      const at = h.par === 4 ? h.yd - Math.round(pick(100, 120)) : Math.round(pick(320, 350));
      h.legs = h.legs && h.legs[0] && Math.abs(h.legs[0][0] - at) < 60 ? null : h.legs;
      h.hz.push({ t: 'creek', at, w: Math.round(pick(6, 8)), angle: pick(-10, 10), bridge: true });
      h.note = h.par === 4 ? 'A creek crosses the fairway. Lay up short of it off the tee, or carry it if you can.' : 'A creek crosses the fairway in reach of the second shot: lay up or go for it.';
    } else if (kind === 'carry') {
      h.yd = Math.round(Math.min(Math.max(h.yd, 150), 190));
      const side = (R() < 0.5 ? -1 : 1);
      h.hz.push({ t: 'pond', at: Math.round(h.yd * 0.62), side: side * 7, rx: Math.round(pick(24, 30)), rd: Math.round(h.yd * 0.17), rot: 0 });
      h.hz = h.hz.filter(z => !(z.t === 'gbunker' && z.pos === 'F'));
      h.note = `All carry over water to the green. Bail out to the ${side > 0 ? 'left' : 'right'} if you need to.`;
    }
  }
  return chosen;
}

export const RANGE = {
  id: 'range', name: 'Driving range', where: 'Warm up and set your distances', style: 'parkland', range: true,
  holes: [{ par: 0, yd: 330, fw: 95, fwStart: 15, width: 75, green: { r: 9 }, trees: 0.6, treeGap: 30,
    hz: [50, 100, 150, 200, 250].map((y, i) => ({ t: 'mound', at: y, side: [-16, 14, -8, 18, -4][i], r: 3, h: 0.01 }))
  }],
  targets: [50, 100, 150, 200, 250].map((yd, i) => ({ yd, side: [-16, 14, -8, 18, -4][i], r: 6 + i * 1.5 }))
};
