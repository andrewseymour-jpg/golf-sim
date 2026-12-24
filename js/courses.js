// Course list. Real courses use their published scorecards (par and yards for each hole).
// Hole shapes come from the courses' own hole notes where those exist, otherwise they are a best guess.
// Hazard positions: `at` = yards from the tee along the line of play, `side` = metres right (+) or left (-).
import { rng } from './course.js';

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
      { par: 4, yd: 356, name: 'Tom Morris', fw: 75, note: 'Over the Swilcan Bridge. Road and out of bounds right. The Valley of Sin waits in front of the green.', hz: [{ t: 'creek', at: 60, w: 5 }, { t: 'ob', side: 'R', off: 40 }, { t: 'hollow', at: 340, side: -5, r: 12, depth: 1.6 }] }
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
    id: 'holly', name: 'Holly Hills', where: 'A Christmas course · 9 holes', style: 'winter', theme: 'christmas',
    how: 'A made-up Christmas course: snow in the rough, snowdrifts for bunkers, and frozen ponds the ball skates across. Snowmen, candy canes, presents and a gingerbread house are solid, so the ball bounces off them. Every hole has a safe way round.',
    holes: [
      { par: 4, yd: 372, name: 'Snowman Sentries', note: 'Two snowmen stand guard at the edges of the landing area. Split them.', hz: [{ t: 'prop', kind: 'snowman', at: 232, side: -21, s: 1.4 }, { t: 'prop', kind: 'snowman', at: 252, side: 22, s: 1.4 }, GB('L', 5), { t: 'prop', kind: 'gifts', green: true, pos: 'BR', gap: 5 }] },
      { par: 3, yd: 152, name: 'The Skating Pond', note: 'A frozen pond in front of the green. Land on it and the ball skates on.', green: { r: 14 }, hz: [{ t: 'pond', at: 112, side: 0, rx: 24, rd: 15, ice: true }, GB('L', 4), { t: 'prop', kind: 'sleigh', green: true, pos: 'BL', gap: 4 }] },
      { par: 5, yd: 505, name: 'Candy Cane Lane', legs: [[262, 15]], note: 'Giant candy canes line both sides of the fairway. Hit one and it kicks the ball away.', hz: [{ t: 'props', kind: 'cane', from: 70, to: 470, every: 36, s: 1.2 }, GB('FL', 5), GB('R', 4)] },
      { par: 4, yd: 338, name: 'Gingerbread Corner', legs: [[222, -30]], note: 'Dogleg left round a gingerbread house. Go over the roof to cut the corner, or play out right.', trees: 1.1, hz: [{ t: 'prop', kind: 'house', at: 206, side: -30, s: 1.6, rot: 0.5 }, GB('R', 5), GB('BL', 4)] },
      { par: 3, yd: 176, name: 'Present Pile', note: 'Piles of presents round the green. They bounce a stray shot anywhere.', green: { r: 14 }, hz: [{ t: 'prop', kind: 'gifts', green: true, pos: 'FL', gap: 2.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'FR', gap: 2.5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'B', gap: 3 }, { t: 'prop', kind: 'gift', green: true, pos: 'L', gap: 2, s: 1.3 }, { t: 'prop', kind: 'gift', green: true, pos: 'R', gap: 2, s: 1.3, rot: 0.6 }] },
      { par: 4, yd: 402, name: 'Snowball Fort', note: 'Two snow walls across the landing area, with a gap in the middle and room round the ends.', hz: [{ t: 'prop', kind: 'wall', at: 240, side: -13, s: 1.2 }, { t: 'prop', kind: 'wall', at: 240, side: 13, s: 1.2 }, { t: 'prop', kind: 'snowman', at: 300, side: -21 }, GB('FR', 5), GB('BL', 4)] },
      { par: 4, yd: 364, name: 'Frozen Stream', note: 'A frozen stream crosses the fairway. A drive that lands on it skates on, and maybe into the snow.', hz: [{ t: 'pond', at: 262, side: 0, rx: 46, rd: 8, ice: true }, B(200, 18, 6), GB('FL', 5)] },
      { par: 3, yd: 138, name: 'Under the Tree', note: 'A big decorated tree behind the green, with presents round it.', green: { r: 13 }, hz: [{ t: 'prop', kind: 'xtree', green: true, pos: 'B', gap: 10, s: 1.4 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BL', gap: 4 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BR', gap: 4 }, GB('FL', 4), GB('FR', 4)] },
      { par: 5, yd: 520, name: 'Home for Christmas', legs: [[285, -14]], note: 'Snowmen at the turn, a frozen pond on the right going in, and the tree lit up behind the last green.', hz: [{ t: 'prop', kind: 'snowman', at: 275, side: 22, s: 1.3 }, { t: 'prop', kind: 'snowman', at: 292, side: -21, s: 1.3 }, { t: 'pond', at: 440, side: 30, rx: 18, rd: 26, ice: true }, GB('FL', 5), { t: 'prop', kind: 'xtree', green: true, pos: 'B', gap: 11, s: 1.4 }, { t: 'prop', kind: 'sleigh', green: true, pos: 'BR', gap: 5 }, { t: 'prop', kind: 'gifts', green: true, pos: 'BL', gap: 5 }] }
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
