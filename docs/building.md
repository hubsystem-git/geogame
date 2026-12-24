# How this is built

For anyone changing the game, or making another one like it. The [README](../README.md) says what each file holds, and [spec.md](spec.md) has the rules of every game. This covers what isn't obvious from either.

## The code

It's plain HTML, CSS and JavaScript modules, with no framework and no build step.

- **Rules are kept apart from drawing.** `rules.js`, `learning.js`, `answers.js` and `code.js` never touch the page, so they can be tested on their own. A game is a plain object, saved after every move, and that's all it takes to pick it up again later.
- **A screen is a function** that returns `{ el, begin, end }`. `main.js` swaps them in and out.
- **`applies(setup)` in `rules.js` decides which settings matter** for a game. The start screen shows only those, and `bestKey` keeps a separate best score for each combination of them.
- **What the game says about an answer is in `words.js`,** so messages sound alike from game to game.
- **Pages are built with `h()` and `svg()`,** which only ever add text as text.
- **Maps are drawn ahead of time.** `tools/build-maps.mjs` flattens Natural Earth's boundaries into SVG paths in `data/maps.json`, so the game needs no map library. `mapview.js` handles zooming, names and what's under a finger.
- **Progress codes depend on the order of `ITEMS` in `code.js`.** Anything new goes at the end, or saved codes stop meaning what they did.

## The layout

`fitScreen` in `main.js` measures the room there really is and describes it on `#app`. The CSS goes by that, because an on-screen keyboard changes the room without changing the window.

| Attribute | Values | Meaning |
| --- | --- | --- |
| `data-layout` | `side`, `stack` | Whether the panel is beside the map or under it |
| `data-size` | `small`, `large` | The compact layout is for phones, and for short stacked windows like half of an iPad |
| `data-short` | `yes`, `no` | Less than 800 pixels tall |
| `data-keyboard` | `open`, `closed` | Whether there's an on-screen keyboard up |
| `data-screen` | `start`, `game`, `regions`, `results` | What's showing |

Colors always mean the same thing: blue is asked, green is right, red is wrong, yellow is the answer after a miss, and purple is a tapped place waiting for a yes.

## What to know about iPads

- **The keyboard covers the page without resizing it.** Only `visualViewport` says how much is left. With an iPad on its side, that can be less than 300 pixels, so the typing screens use the width instead. The sentence goes beside the typing box, and Next goes beside the explanation.
- **Opening a dialog can put the cursor in its text box, which brings up the keyboard.** So the progress menu is filled in after it opens, with the focus on a button.
- **Windows can be any size.** Half of an iPad mini's screen is about 560 wide, and the narrowest window is 320. Fixed screen sizes miss problems in between, so the tests also sweep through widths.
- **Safari clears a site's saved data after 7 days without using it.** The Home Screen version is exempt, but it keeps its own data, and links always open in Safari. That's why progress can also be moved with a code.
- **`navigator.standalone` exists only on iPhones and iPads.** It's true from the Home Screen icon and false in Safari.
- **Copying, pasting and sharing only work straight from a tap,** and can still be refused, so each has something to fall back on.
- **Text boxes turn off autocorrect and spell check,** which would give the answers away. Their type is never under 16 pixels, or Safari can zoom in on them. The apostrophes it types are curly, so answers take both kinds.
- **Fingers hide what they touch.** A dragged name floats 46 pixels above the finger, and a tap can land up to 14 pixels off a small place and still count.
- **Older iPads don't know `light-dark()` or nested CSS,** so neither is used. `:has()` is fine. Container units like `cqi` need iPadOS 16, so there's always a plain size before them.

## Testing

```sh
npm install                              # once
npm test                                 # the rules, in seconds
npm run test:browser                     # plays the real game in Chrome, in about 15 minutes
npm run test:browser -- list spelling    # just some of it
npm run test:browser -- screens --test-name-pattern="iPad mini"
```

| In `tests/browser/` | What it covers |
| --- | --- |
| `play.mjs` | Every game from start to finish, and picking one up again |
| `touch.mjs` | Tapping, dragging and pinching, and the same with a mouse |
| `lessons.mjs` | All 22 lessons, and the order they lead on in |
| `list.mjs`, `spelling.mjs` | List It, and forgiving or strict spelling |
| `progress.mjs` | Moving progress by QR code, link and code |
| `loading.mjs` | Starting just after an update, without the maps, and on a slow device |
| `screens.mjs` | About 200 screens on each of 18 sizes: nothing cut off, off the screen, overlapping or too small to tap |
| `lib.mjs` | What they share: real touches, an iPad's keyboard, and the check for a screen that doesn't fit |

`SHOTS=some/folder npm run test:browser -- screens` also saves a picture of every screen. It's worth looking through them after changing how something looks, because a test can't tell when it's ugly.

These run in Chrome, set up to act like an iPad. They don't replace trying things on a real one, above all anything to do with the keyboard, sharing or the camera.

## Going live

Everything pushed to `main` is on the [live site](https://hubsystem-git.github.io/geogame/) a minute or two later, so run the tests first. The repo and the site are both public.

Browsers can hold on to files for ten minutes, so right after an update they may have a mix of old and new ones. If that stops the game from starting, the script in `index.html` fetches everything again, once.

## Making another game from this

- **As they are:** `dom.js`, `qr.js`, `drag.js` and `mapview.js`, which only needs a `places.js` laid out like this one, and the layout and basic styles in `style.css`.
- **With small changes:** `parts.js`, `store.js`, `code.js`, `progress.js` and `tests/browser/lib.mjs`. A new game needs its own `KEY` in `store.js` and its own list of `ITEMS`.
- **Made for this game:** `places.js`, `lessons.js`, `clues.js`, `words.js`, and the short forms in `answers.js`.

The [Leaders Game](https://github.com/hubsystem-git/chiefs) shares this one's design and some of its code. Its progress menu is an older version, without the QR code and links, so take that part from here.

All the games on `hubsystem-git.github.io` share one place for saved data. Each needs a different `KEY`, and one site that holds them all could read the progress people already have.

A world map would need some things this one doesn't:

- **Less detail.** The two countries here take up half a megabyte. Natural Earth has coarser versions of the same data, at 1:50 million and 1:110 million, which suit a whole-world map. Closer maps of one continent can use more detail.
- **Room for tiny countries.** Dozens are too small to tap on a world map. The enlarged boxes here work for a few places in one corner. A map for each continent would do more.
- **A decision on what counts as a country.** Natural Earth draws borders as they are on the ground, which won't match every list of countries.
