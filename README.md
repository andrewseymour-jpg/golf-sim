# Cozy Links

(First called Home Links. The repository, web address, saved-data keys and the Supabase setup file keep the old name so nothing already saved breaks.)

A home golf simulator that runs in a web page. Swing a real club in front of a laptop webcam or an iPhone, and play low-poly golf courses on a projector or TV. No app, no account, no ongoing cost.

## Ways to set it up

| Setup | What you need | How |
|---|---|---|
| **Laptop does everything** | Laptop with a webcam, HDMI to the projector | Open the page on the laptop, choose **Camera and game**. |
| **Phone camera, projector screen** | iPhone (Safari) and a projector or TV with a web browser | On the projector open the page and choose **Big screen only**: it shows a 4-letter room code. On the phone open the page, choose **Phone camera** and type the code. |
| **Phone does everything** | iPhone and an HDMI adapter | Open the page on the phone, choose **Camera and game**, turn the phone sideways and plug it into the projector. |
| **Keyboard only** | Any computer | Choose **Keyboard only**. No camera: you swing with a three-press meter. |

The phone and the big screen talk through Supabase Realtime (Cozy Links' own project, set in js/config.js; linking is broadcast only and stores nothing). Without a connection, two tabs of one browser can still link, for testing.

## Where to put the camera

- In front of you, facing you, 2 to 3 metres away. Any height works.
- It must see you from head to feet, with room above your head for the club at the top of the swing.
- Good light makes the camera faster, and a faster camera reads swings better. The setup screen shows the frame rate.
- You hit across the camera's view toward the screen, so the camera is never in the line of fire.

## Playing

1. Stand at the ball and keep still for a moment. The status line says **Ready: swing when you like**.
2. Swing. The shot flies on the big screen with its carry, total, ball speed, launch and tempo.
3. The game picks the club and aims along the hole for you. Change them with the phone buttons, or with the keys below.

Keys: left and right aim, Shift + left or right curves the shot (draw or fade), Shift + up or down adds topspin or backspin, up and down (or Q and E) change club, A goes back to automatic club, X practice swing, R replays your last swing, M mulligan, N next, C shows the camera, F full screen, P or Esc pauses.

**Keyboard swing:** press Space to start, press it again to set the power (the blue tick is the power the game suggests for the distance), then press it as the marker comes back across the white line. Right on the line is pure. A little early draws or pulls, a little late fades or pushes, well off hooks or slices, and way off chunks it or tops it. Going past full power makes the timing harder. Clicking or tapping the course works like Space.

**Wiffle ball (optional):** in Camera setup, tap the ball or press **Find my ball**. Then a swing only counts when the ball actually leaves the spot, and the camera reads how high it launched.

**Your distances:** the game learns your normal swing from your first few full swings. For real distances, open Camera setup and press **Calibrate my swing**: say whether you swing a real club, a swing stick or nothing, give your height and your real 7-iron (and driver) carry, then make 5 smooth 7-iron swings and, if you like, 3 driver swings. Each of club, stick and air swing keeps its own calibration.

**Keyboard shot preview:** a yellow marker shows where a clean strike with this club, power, curve and spin will land, and the swing meter's blue tick is the power that reaches the pin.

**Games on a course:** pick one beside Holes on the course list.
- **Stroke play:** every shot counts.
- **Stableford:** 2 points for par, 1 more for each stroke under, none for double bogey or worse. You pick up once no points are left.
- **Match play (2 players):** win holes, not strokes. The card shows who is up, and the match ends when one player can't be caught.
- **Skins (2 to 4 players):** the lowest score on a hole wins its skin. A tie carries the skin to the next hole.

**Range games:** Free practice, Closest to the pin (5 balls at one flag), Long drive (6 drives, must stop in the grid), Target points (10 balls through the five targets, rings worth 100, 50 and 20) and Club distances (3 good shots with each club; your own carries then set the club picks and the meter). With more players you take turns ball by ball.

**Wind and conditions (Settings):** each hole gets its own wind, shown with an arrow by the club box and on the flags. The distance line says what the shot plays like. Fairways can be soft, normal or firm, and greens slow, medium or fast.

**Swing replay:** after each camera swing, a slow-motion clip shows your body lines and the path of your hands (blue going back, yellow coming down). Press R to see it again. With the phone as the camera, the big screen replays the body lines.

**Touch screens:** in keyboard mode, or on a phone or tablet, buttons sit at the bottom right: aim left and right, the club (tap it for a list of clubs with their carries) and **Swing**. Only the Swing button swings.

**At impact:** turf, sand, grass or the tee fly up, and irons leave a divot. The club strike sound changes with the club and how well you hit it.

**How the ball reacts to the ground:** each bounce comes off the real slope, so a bank kicks the ball away and a cart path fires it on. Steep landings stop quicker than low running ones, backspin bites on the greens (wedges check or spin back), rough grabs the ball and bounces it unpredictably, sand stops it and can plug it, and a low, fast ball can skip across water.

**Sound:** club strikes that change with the club and the strike, landings for each surface, trees, splashes, the cup and applause. Around you: wind and rustling leaves that follow the gusts, birds (gulls by the sea), waves, crickets in autumn, and soft music. Each can be switched off in Settings.

**Graphics (Settings):** Best adds soft shadows, a glow over the picture, thick grass around the ball, butterflies, falling leaves in autumn and specks of light in the air. Every level has birds, cloud shadows and wind moving the grass and trees. Normal keeps the shadows with less grass. Fast is for older laptops and projectors.

## How swings are read

The camera runs Google's MediaPipe body tracking in the browser. A swing only counts if it passes every step: a still address, a backswing that rises and turns, a downswing faster than the backswing, a return to the ball and a follow-through, all inside sensible times with the hands clearly seen. Waggles, teeing up, stretching, walking about and blurry swings are ignored.

- **Speed** comes from how fast your hands travel through the downswing. It is scaled to your own normal swing.
- **Thin, topped and fat shots** come from your hands and chest rising or dipping at impact compared with your usual swing, and from the wiffle ball's launch when there is one.
- **Direction and curve** come from softer clues (hands ahead of or behind the ball, sliding toward the target, a rushed tempo). The camera cannot see the club face, so this is the least exact part.
- **Shot help** (Settings) smooths small misses. Big mistakes still come through on every setting.

## Courses

- **Eagle Crest** (Centreville, NS): scorecard yards and par, hole shapes and hazards from the course's own hole notes.
- **Ken-Wo** (New Minas, NS): scorecard yards and par. The club publishes no hole notes, so the shapes are a best guess.
- **Old Course, St Andrews** and **Pebble Beach**: published yards and par, famous hazards placed from hole guides.
- **Famous par 3s**: Sawgrass 17, Augusta 12, Pebble Beach 7 and Royal Troon 8.
- **Generated courses**: every number makes a different course. **New random course** makes another.
- **Driving range** with flags at 50 to 250 yards.

## Tests

```
node tests/swing2.test.mjs     # swing detector: real swings vs waggles, tee-ups, stretches, blur
node tests/shots.test.mjs      # shot model: pure, topped, fat, over the top, at each help level
node tests/courses.test.mjs    # builds every course and plays it with a test golfer
node tests/phys.test.mjs       # ball flight against typical carry distances
node tests/ball.test.mjs       # wiffle ball reader
```

`tests/mannequin.html` is a 3D test golfer. With `?detect=1` it runs the real body tracking on it. The `tests/*.cjs` scripts drive a headless Chrome (set `CHROME` to its path) for full rounds, the camera path and the phone link.

## Credits

three.js (MIT) and MediaPipe Tasks Vision with its pose models (Apache 2.0) are included in `vendor/`.
