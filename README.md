# Regexpressionist

**A neural network that is one regular expression. Give it a small drawing made of text, and the pattern names it.**

![Doodles being drawn while the parts of the regex that match light up](demo.gif)

```
......####......................
......#######.............####..
.......###.####.........######..
........##..##############.##...
........######......#####..##...
........####..##....##.###.##...
........##....##....##..####....
.......##....##.....##...###....     → cat
.......##.......###.......##....
.......##......###........#####.
.##########...........######....
.......##.....#######...######..
...########............#######..
.......#####.........####.......
.....####.####..#######.........
....###.....######..............
```

The network is 158 neurons, trained on 261,000 doodles and written out as a single pattern of 225,473 characters. It names 90.2% of 12,000 doodles it never saw. There is no model file and no code that does arithmetic: the regex engine does all of it.

It knows twelve things: cat, fish, house, tree, star, sun, butterfly, umbrella, flower, snowman, bicycle and smiley.

## Try it

Open the [live demo](https://ayazai.github.io/regexpressionist/) or `index.html` and draw. The whole regex is on the page, and the parts that matched light up as you draw.

On the command line, with nothing installed but Perl:

```
$ perl examples/perl.pl drawings/*.txt
drawings/bicycle.txt bicycle
drawings/butterfly.txt butterfly
drawings/cat.txt cat
drawings/fish.txt fish
drawings/flower.txt umbrella
drawings/house.txt house
drawings/smiley.txt smiley
drawings/snowman.txt snowman
drawings/star.txt star
drawings/sun.txt sun
drawings/tree.txt tree
drawings/umbrella.txt umbrella
```

Eleven of the twelve are right. It takes the flower for an umbrella.

The same `regex.txt` runs in several languages:

| Language | Example | Changes to the pattern |
|---|---|---|
| JavaScript | `node examples/node.mjs drawings/cat.txt` | none |
| Perl | `perl examples/perl.pl drawings/cat.txt` | none |
| Java 20+ | `java examples/Regexpressionist.java drawings/cat.txt` | none |
| Python | `python3 examples/python.py drawings/cat.txt` | groups renamed, because Python stops counting `\1` at 99 |

PHP refuses it ("regular expression is too large") and Ruby reads the numbered references differently.

The drawing has to be 16 rows of 32 characters, `#` for ink and `.` for paper, matched with the `s` flag. The named group that matched is the answer.

## How a regex adds up

Regular expressions have no numbers, so the network counts by moving. How far the match has walked into your drawing is the running total.

**1. Read.** The pattern starts with one test for each character it cares about:

```
(?=(?:.{123}#.*)?(.*))
```

If character 123 is ink, `.*` runs to the end and the group captures nothing. If not, the group captures the whole drawing.

**2. Add.** A neuron is a row of steps that use those captures:

```
(?:\12.)?(?:\47.)?(?:\210.)?
```

If test 12 passed, `\12` is empty, so it matches and the dot walks one character forward. If it failed, `\12` is the whole drawing, which can't fit in the space that is left, so the step is skipped. A weight of −1 is a step taken when the character is *not* ink.

**3. Decide.** At the end of the row:

```
(?=(?:(?!.{490}).*)?(.*))
```

If fewer than 490 characters are left, the walk got far enough and the neuron is on. That is saved the same way: on captures nothing, off captures what is left. Each neuron has three of these with different limits.

**4. Vote.** Twelve longer rows count the votes. `(?:\1032..)?` is a neuron giving two votes.

**5. Compare.** Each total is a capture, and a shorter capture means a longer walk. So `(?<cat>…)` checks that the cat capture is no longer than any of the other eleven, then matches.

There is one odd piece left. The rows are bundled as `(?:(?!)|…)`, an "or" whose first choice can never match. It changes nothing about the answer. V8, the engine in Chrome and Node, follows the pattern recursively when it compiles it, and gives up with a stack overflow on a chain this long. The dead branch lets it reach the next bundle by a shortcut.

## How good is it?

`node test/test.mjs` scores it on 1,000 test drawings of each kind:

| Drawing | Named correctly |
|---|---|
| fish | 96.1% |
| snowman | 95.6% |
| bicycle | 95.0% |
| smiley | 93.2% |
| umbrella | 92.9% |
| house | 91.2% |
| butterfly | 88.8% |
| flower | 88.1% |
| sun | 87.0% |
| tree | 86.3% |
| star | 86.1% |
| cat | 81.6% |
| **all** | **90.2%** |

These are drawings that Google's own recogniser had accepted, and the page centres and scales what you draw in the same way. Loose scribbles do worse. Anything outside the twelve gets the closest of the twelve, because it has no way to say "none of these".

The network was trained once and the test drawings were scored once, at the end. The regex and the trained network it came from give the same answer on every one of the 12,000.

## Train your own

```
pip install numpy jax
sh train/download.sh                       # 16 MB of doodles for each of the twelve
python3 train/raster.py                    # strokes to 32×16 text
python3 train/train.py 160 96 5 24000 .006 3 1e-4
python3 train/compile.py train/data/net.npz # writes regex.txt
python3 src/build.py                       # puts it in index.html
```

Training takes about five minutes on four processor cores. The numbers for `train.py` are neurons, inputs per neuron, random seed, steps, learning rate, limits per neuron and a penalty on votes. Swap the names in `train/raster.py`, `train/compile.py`, `train/download.sh` and `src/app.js` for others from [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) to teach it something else.

## License

MIT. The doodles in `test/`, `drawings/` and the demo come from [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) by Google, under CC BY 4.0. The typefaces Londrina Solid and DM Mono are under the SIL Open Font License, included in `src/`.
