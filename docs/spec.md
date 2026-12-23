# Canada & US Map Game: spec

Canada & US Map Game is a web game for learning the 13 Canadian provinces and territories, the 50 US states and all 63 capitals. It has eight modes and three maps. It’s designed for iPad first, and it also plays on phones and computers from a link that can be shared.

## Maps and lengths

Players pick one of three maps. The two bigger ones also offer a short game of 15 places, drawn at random each time.

| Map | Full game | Short game |
| --- | --- | --- |
| Canada | 13 places | None |
| US | 50 places | 15 places |
| Canada + US | 63 places | 15 places (5 Canadian, 10 American) |

Match It always uses the short game, or all 13 places for Canada. Learn It goes one region at a time, and List It always asks for every place. DC and US territories such as Puerto Rico are left out, so “territory” always means Yukon, Nunavut or the Northwest Territories.

## The eight modes

The first five cover names or capitals, and all of those but List It are played on the map. The last three have no map and are always about capitals.

| Mode | What you do | Guesses | Score |
| --- | --- | --- | --- |
| Learn It | Take a lesson on one region, then a quiz on it | No limit | None |
| Place It | Put each name on the map | 3 | 3, 2 or 1 points |
| Race It | Place every name against the clock | No limit | Total time |
| Name It | Name the highlighted place | 1 | 1 point |
| List It | Type every name from memory | No limit | 1 point without a hint |
| Match It | Draw lines from places to capitals | One check at the end | 1 point per pair |
| Capital Quiz | Give a place’s capital | 1 | 1 point |
| Reverse Quiz | Give the place a capital belongs to | 1 | 1 point |

### Learn It

Learn It is the gentlest mode. It teaches one part of a map, then quizzes you on just that part, with no score or timer.

1. You pick a region from the map or the list, and the map zooms in to it.
2. Each place lights up in turn with its name, its capital and a memory hook. For example, Vermont is wide at the top like a V, and New Hampshire beside it is the reverse.
3. A short quiz follows on only those places. Round 1 is Name It, with choices from the same region, and round 2 is Place It. A miss shows the right answer with its memory hook, and that place comes back until you’ve got them all.

Each region has two lessons that work this way: one on its names, then one on its capitals, with a memory hook for each. The main button at the end leads from the names to the capitals, and from there to the next region’s names. You can skip a region’s capitals for now, or start with them by using the switch on the region’s introduction. The first screen shows which lessons are finished.

There are 11 regions, with 3 to 8 places in each:

| Region | Places |
| --- | --- |
| Western Canada | British Columbia, Alberta, Saskatchewan, Manitoba |
| Central and Atlantic Canada | Ontario, Quebec, New Brunswick, Nova Scotia, Prince Edward Island, Newfoundland and Labrador |
| Northern Canada | Yukon, Northwest Territories, Nunavut |
| New England | Maine, New Hampshire, Vermont, Massachusetts, Rhode Island, Connecticut |
| Mid-Atlantic | New York, New Jersey, Pennsylvania, Delaware, Maryland |
| Southeast | Virginia, West Virginia, Kentucky, Tennessee, North Carolina, South Carolina, Georgia, Florida |
| South Central | Alabama, Mississippi, Louisiana, Arkansas, Oklahoma, Texas |
| Great Lakes | Ohio, Michigan, Indiana, Illinois, Wisconsin |
| Plains | Minnesota, Iowa, Missouri, North Dakota, South Dakota, Nebraska, Kansas |
| Mountain West | Montana, Idaho, Wyoming, Colorado, Utah, Nevada, Arizona, New Mexico |
| Pacific | Washington, Oregon, California, Alaska, Hawaii |

### Place It

Names come up one at a time, in random order, and you put each one on the map. In the capitals version, “Montpelier” goes on Vermont.

There are two ways to put a name on the map, here and in every other mode that asks for it:

- **Drag it** onto the place.
- **Tap the place.** It lights up in purple, and a question beside it asks “Put Vermont here?” Nothing counts until you say yes, and tapping another place moves the light there. Race It skips the question.

What happens next depends on the guess:

- **Right:** the place turns green and shows its name for the rest of the game. Any reds from earlier guesses clear.
- **Wrong:** the place you hit turns red and you try again, up to three guesses.
- **Three misses:** the right place turns yellow and the game moves on. The reds clear when the next name comes up, but the yellow stays.
- **Score:** 3 points on the first guess, 2 on the second, 1 on the third and 0 for a miss.
- **Not counted as a guess:** a drop in the water, on a finished place, or on a place already red for that name.

### Race It

This is the same as Place It, but against the clock. Your score is your total time.

- **Timer:** it starts after a 3-2-1 countdown and stops when the last name lands. There’s no pause, because a paused map could be studied.
- **Tapping:** a tap is a guess straight away, with no question to answer first.
- **Wrong guesses:** the place you hit turns red, and you keep going until you get it right. The reds then clear.
- **Penalty:** none, beyond the time the extra guesses take.

### Name It

One place is highlighted in blue, and you give its name or its capital. You either pick from five choices or type the answer.

- **Right:** the place turns green and you score 1 point.
- **Wrong:** the place turns yellow and the correct answer is shown.
- **Names on the map:** these appear only when the game ends, because seeing them would rule out some of the five choices.

### List It

You type every name on the map from memory, in any order. That’s 13 for Canada, 50 for the US and 63 for both. The capitals version works the same way, with capitals.

- **Typing:** a name goes on the list as soon as it’s complete, without pressing Return. After Return, short forms and small typos count too, unless spelling is strict.
- **The list:** it’s in alphabetical order, with a tally above it such as “14/50 states”. Canada + US has a list for each country, each with its own tally.
- **Hint:** this button gives a clue about one place that’s still missing. Pressing it again adds the place’s capital, then its number of letters and first letter, and in the end the name itself. In the capitals version, the first clue is which place it’s the capital of.
- **Show the rest:** this ends the game, after asking once. Whatever is missing goes on the list in yellow.
- **Score:** 1 point for each name, or none if you had a hint about it.

### Match It

Places are listed on the left and their capitals, in shuffled order, on the right. You draw lines between them, or tap one and then the other, and can change any line until you press Check.

- **Right:** the line turns green and scores 1 point.
- **Wrong:** the line turns red, and the correct match shows in yellow.

### Capital Quiz

You complete a sentence: “The capital of Vermont is \_\_\_\_.” You either pick from five choices or type the answer.

A setting adds a second part, with buttons for the type: “Vermont is a (state / province / territory) and its capital is \_\_\_\_.”

### Reverse Quiz

This is the same quiz the other way round: “Montpelier is the capital of \_\_\_\_.” With the setting on, it becomes “Montpelier is the capital of the (state / province / territory) of \_\_\_\_.”

## Checking answers

Wrong choices are picked to be plausible, and typed answers can be marked with forgiving or strict spelling.

- **Choosing a name:** the right answer comes with four nearby places in the same country. Vermont comes with New Hampshire, Maine, Massachusetts and Connecticut.
- **Choosing a capital:** the right answer comes with three nearby capitals from the same country and one trap, a big city in the same place that isn’t its capital. The trap is Vancouver for British Columbia and Chicago for Illinois.

When the answer is typed, upper or lower case, accents and punctuation never matter. Postal codes such as TX never count, but typing one by mistake doesn’t use up the guess. The rest depends on the Spelling setting, which starts on forgiving:

- **Forgiving:** small typos count as right, and the correct spelling is shown. Short forms count too, such as PEI, BC, Newfoundland and N Dakota.
- **Strict:** the full name has to have every letter right. A typo counts as wrong, and the correct spelling is shown beside what was typed. A short form doesn’t use up the guess, and the game asks for the full name instead.
- **Strict, in List It:** a name that’s nearly right stays off the list, and the game says “Almost. Check the spelling.”

## Settings

Players choose everything on the start screen, and the game remembers their last choices.

| Setting | Choices | Where it applies |
| --- | --- | --- |
| Map | Canada, US or Canada + US | All modes |
| Length | Full or 15 places | US and Canada + US, in every mode except Learn It, List It and Match It |
| Ask for | Names or capitals | Place It, Race It, Name It and List It |
| Answer by | Picking from five or typing | Name It, Capital Quiz and Reverse Quiz |
| Spelling | Forgiving or strict | List It, plus Name It and both quizzes when answers are typed |
| Coaching | On or off | All modes except Learn It, List It and Match It |
| State, province or territory question | On or off | Capital Quiz and Reverse Quiz, on the Canada and Canada + US maps |

### Coaching

Coaching explains wrong guesses, and it starts on. It helps people learn but can give away later answers, so it can be switched off.

- **Place It and Race It** name the place you hit, such as “That’s Kansas”. In the capitals version, they add its capital.
- **Name It** shows where the place you picked really is, in red.
- **The two quizzes** explain your pick, such as “Burlington is Vermont’s biggest city, but Montpelier is the capital”.

### State, province or territory question

This starts off, because it’s easy and slows the game down. With it off, the sentence leaves the type out, since seeing “territory” would narrow the answer to three places.

With it on:

- You score the point only if the type and the blank are both right. A miss shows which part was wrong and the full answer.
- Canada + US offers all three types, and Canada offers province or territory.
- The US never asks, because the answer would always be “state”.

## Look and map

The game looks like a page from a printed atlas, with pale land, soft blue water, thin borders and serif place names. The land stays one color so the five highlight colors stand out, except on Learn It’s first screen, where each region has its own pale tint. Each highlight color means the same thing in every mode.

| Color | Meaning |
| --- | --- |
| Blue | The place being asked about, or being taught in Learn It |
| Green | Right |
| Red | A wrong guess |
| Yellow | The right answer, after a miss |
| Purple | The place you tapped, waiting for a yes |

Red places carry a ✗, and green ones carry their name or a ✓, for people who can’t tell the two colors apart.

- **Boundaries** are real ones from [Natural Earth](https://github.com/nvkelso/natural-earth-vector), a public-domain map dataset.
- **Small places** such as Rhode Island, Delaware and PEI get enlarged boxes beside the map, and the map can be zoomed.
- **Alaska and Hawaii** sit in boxes on the US map. On Canada + US, Alaska is in its real position and only Hawaii gets a box.
- **On a touchscreen,** the name being dragged floats just above the finger, so the target stays visible.
- **Capitals** get a star on the map once their place is finished, where there’s room for it.

## When a game ends

Every scored game ends with the score or time, a list of what was missed, and a button to replay only those. The map modes and List It also show the finished map with every name on it.

- In Race It, “missed” means any place that took more than one guess.
- Best scores and times are kept separately for each combination of settings.
- Replays don’t count toward best scores.
- Race It is the only mode with a timer. A game in any other mode can be left and picked up again from the start screen.

## Saved progress

Best scores, finished lessons, settings and one unfinished game are saved in the player’s own browser, on that device only. Nothing is sent anywhere.

**Your progress**, a button on the start screen’s map, opens a small menu:

- **What’s saved:** the number of finished lessons and best scores.
- **Take it to another device:** a QR code for the other device’s camera, a button that sends a link, and a code to copy or type. Each one holds the finished lessons and best scores, but not an unfinished game.
- **Load a code or link:** one tap pastes it, or it can be typed. It loads by itself once it’s complete. Loading adds to what’s there and keeps the better of any two scores, so nothing is lost.
- **Delete progress:** erases best scores, finished lessons and the unfinished game, after asking once. Settings stay.

Scanning the QR code or opening the link starts the game, which asks “Add this progress?” and says how much is in it. Nothing is added without a yes. The progress is part of the link itself, after the #, and browsers don’t send that part to a server.

Codes use numbers and capital letters, without I, L, O and U, because those are easy to misread. They come in groups of four and are usually 8 to 64 characters long. The last four characters catch mistakes. If one character is wrong, missing, extra or swapped with its neighbor, the game puts it right, and it turns down anything worse.

On an iPad or iPhone, Safari clears a site’s saved data if you go 7 days without using it, but not in the Home Screen version ([WebKit’s policy](https://webkit.org/tracking-prevention/)). The Home Screen version keeps its own progress, and links open in Safari instead, so a code is the way to move progress there. The menu explains this to anyone playing in Safari.

## Left out of the first version

The first version has no accounts, no shared leaderboard and no sound, and it’s in English only.
