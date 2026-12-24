# Canada & US Map Game

A map game for learning Canada's 13 provinces and territories, the 50 US states, and all 63 capitals. It's designed for iPad first, and it also plays on phones and computers.

**[Play it here](https://hubsystem-git.github.io/geogame/)**

![Placing a name on the Canada + US map](docs/screenshot.jpg)

## The games

| Game | What you do | Score |
| --- | --- | --- |
| Learn It | Take a short lesson on one region, then a gentle quiz on it | None |
| Place It | Put each name on the map, with three guesses | 3, 2 or 1 points |
| Race It | The same, against the clock, with no limit on guesses | Your time |
| Name It | Name the place that lights up | 1 point each |
| List It | Type every name from memory, with hints when you're stuck | 1 point each without a hint |
| Match It | Draw lines from places to their capitals | 1 point each |
| Capital Quiz | "The capital of Vermont is ____." | 1 point each |
| Reverse Quiz | "Montpelier is the capital of ____." | 1 point each |

Every game works with Canada, the US, or both together. Most games on the two bigger maps can be played in full or as a quick 15. List It always asks for all of them. Everything but the last three games can cover names or capitals, and answers can be picked from five or typed. Typed answers can be marked two ways: forgiving spelling lets small typos and short forms through, and strict spelling wants the full name with every letter right. Coaching explains wrong guesses, and it can be switched off.

To put a name on the map, drag it there, or tap the place and say yes when the game asks. Race It skips the question, so a tap counts right away.

Learn It has 11 regions, with 3 to 8 places in each. A region has two lessons, one on its names and one on its capitals, and the game leads from one to the other and then to the next region. In a lesson, the places light up in turn with something to remember each one by. Then come two rounds of questions on just those places, and any you miss come back until you've got them all.

The full rules are in [docs/spec.md](docs/spec.md), and [docs/building.md](docs/building.md) explains how it's built.

## Playing it

On an iPad, open [the game](https://hubsystem-git.github.io/geogame/) in Safari and choose Share, then Add to Home Screen, to play it full screen.

It's plain HTML, CSS and JavaScript with no build step, so GitHub Pages hosts it as it is, from the `main` branch. Anything pushed there goes live.

To run it on a computer, start a small web server in this folder and open the address it prints:

```sh
npm start
```

Opening `index.html` by double-clicking won't work, because browsers won't load the map data that way.

## Saved progress

Best scores, finished lessons, settings and one unfinished game are saved in the browser, separately on each device. Nothing is sent anywhere.

**Your progress**, on the start screen, shows what's saved, moves it to another device and can delete it. There are three ways to move it: point the other device's camera at a QR code, send it a link, or load a short code there by pasting or typing it. Loading adds to what's already there and keeps the better of any two scores.

The progress is inside the link itself, after the `#`, which is a part of the address that browsers don't send to a server. Codes are made of numbers and letters, without the ones that are easy to mix up (I, L, O and U). If one character is wrong, missing, extra or swapped with its neighbor, the game puts it right.

On an iPad or iPhone, Safari [clears a site's saved data](https://webkit.org/tracking-prevention/) if you go 7 days without using it. The Home Screen version is exempt, so that's the safest way to play. It keeps its own progress, and links open in Safari instead, so load the code there to move yours.

## How it's put together

| Path | What it holds |
| --- | --- |
| `js/places.js` | The 63 places: names, types, capitals and trap cities |
| `js/lessons.js` | The 11 regions of Learn It, with an introduction to each and something to remember every place and capital by |
| `js/clues.js` | A clue for each of the 63 places, for List It |
| `js/rules.js` | The rules and scoring of the seven scored games, with no drawing code |
| `js/learning.js` | The rules of Learn It, with no drawing code |
| `js/answers.js` | Reading typed answers, with forgiving or strict spelling |
| `js/words.js` | What the game says after a guess, including coaching |
| `js/mapview.js` | Drawing, zooming and labelling a map |
| `js/drag.js` | Putting a name on a map, by dragging it or by tapping the place |
| `js/mapgame.js`, `quiz.js`, `match.js`, `listgame.js` | The game screens |
| `js/regions.js`, `lesson.js` | The Learn It screens: picking a region, then the lesson and its quiz |
| `js/start.js`, `results.js`, `parts.js` | The start screen, the end screen and shared pieces |
| `js/store.js` | Best scores, settings, finished lessons and the unfinished game |
| `js/code.js` | Turning progress into a short code, and back |
| `js/qr.js` | Drawing a QR code for the link with that code |
| `js/progress.js` | The "Your progress" menu, and the question a progress link brings up |
| `css/style.css` | All the styling, light and dark |
| `data/maps.json` | The maps, generated by `tools/build-maps.mjs` |
| `tests/` | Tests for the rules, lessons, typed answers, progress codes and QR codes |
| `tests/browser/` | Tests that play the real game in Chrome, with touches, at the sizes of real devices |

```sh
npm test                 # check the rules, lessons, typed answers, codes and QR codes (needs Node 20.11 or later)
npm install              # only needed before the two below
npm run test:browser     # play the real game in Chrome, on 18 screen sizes; takes about 15 minutes
npm run maps             # rebuild data/maps.json; downloads about 75 MB the first time
```

## Credits

Boundaries and capital locations come from [Natural Earth](https://github.com/nvkelso/natural-earth-vector), which is in the public domain. The typefaces are Libre Caslon and Cabin, used under the SIL Open Font License. Their license texts are in `fonts/`.
