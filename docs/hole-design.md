# Home Links hole design guide

Andrew's brief (Dec 25): too many holes are straight, "very boring and repetitive". Think like a course designer: a
couple of par 3s, a couple of straight 4s, and more doglegs and holes that let you get creative, like cutting across
water to a tricky landing, or over trees, or past tall pines like Eagle Crest 18. Trees that come into the fairway are
fine when they are purposeful and force a hard decision.

## The test every hole must pass

1. **From the tee you can see the choice** (Margaree 18 is the model). The thing you are deciding to carry, cut or
   play round is in view: a stand of pines in the corner, the water in the elbow, a bay, a split.
2. **The bold line pays.** It leaves a clearly shorter shot in (at least 25 yards; 15 on a split fairway, where the
   short side also gives the better angle), or reaches a par 5 in two. `tools/design.mjs` marks a hole that fails with !.
3. **The safe line works.** Auto-aim plays it, and a short hitter (85 % speed) makes par or bogey without a lost ball.
4. **It punishes the half-hearted shot.** Through the corner there is a bunker, trees or rough; short of the carry
   there is the hazard itself.

`tools/design.mjs` checks 2 and 3 with robot rounds: a decent hitter on the safe line (auto-aim) and on the boldest
line off the tee that stays dry, and a short hitter on the safe line. `tools/mapsheet.py` draws the map sheet.

## Distances (yards; the keyboard full swing)

| | carry | with roll |
|---|---|---|
| Decent driver | 230 | 250 |
| Short hitter driver | 185 | 205 |

So a dogleg's corner sits about **195 to 215 yards** out: the safe drive is a measured shot to the corner, and only a
full carry flies the corner and runs down the second leg.

## Hole types

| Type | Shape | The choice |
|---|---|---|
| **Corner pines** | Dogleg 40 to 60 degrees round a stand of tall pines (`corner`, `what: 'pines'`) | Carry the pines and run down the second leg, or lay up to the corner and face 180 in |
| **Cape** | Dogleg round water in the elbow (`corner`, `what: 'water'`) | Bite off as much water as you dare |
| **Coast cape** | A coast hole that bends round a bay; the sea is in the elbow | The same, over the sea (Margaree 18) |
| **Split** | A wide fairway with an island of pines in the landing area (`stand`, `isle: true`) | The short side is narrow and guarded; the wide side is longer |
| **Pinch** | One tall pine at the fairway's edge in the landing area (`tree`) | Shape it round, carry it, or lay back |
| **Drivable four** | 290 to 320 yards, the green guarded by water or sand | Go for the green, or lay up to a wedge |
| **S-bend five** | Two doglegs, the first round pines, the second round water | Two cuts to reach in two |
| **Reachable five** | 480 to 510 yards, water short of the green | Go for it in two or lay up |
| **Creek** | A creek across the landing area | Lay up short, or carry it |
| **Straight** | A plain, honest hole, bunkers and green doing the work | Two or three a round, never two in a row |
| **Par 3s** | Over water, a long one, a short one to a small green, downhill | Each one different |

## Routing an 18

- Four par 3s, four par 5s, ten par 4s; two or three straight holes in all.
- At least eight doglegs, about half each way, and never the same type twice in a row.
- A gentle first hole, a quiet hole after each big one, the boldest holes late in each nine.
- 9-hole courses: two par 3s, two par 5s, five par 4s; one straight hole.

## Trees

Stands of tall pines go where they change a decision: in the corner of a dogleg, splitting a landing area, or one pine
pinching the fairway. Elsewhere trees stay back off the line of play. A themed course swaps the pines for its own
thing (candy canes, dead trees, palms, rocks).
