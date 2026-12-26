# A Flame Has No Shadow

A browser metroidvania drawn like a paper shadow theatre. You are a stray shadow in Tallow, a town built inside a lamp. A small flame follows you. Borrow the shadows of six sleeping townsfolk, then give them all back.

A borrowed shape stays behind when you leave the room, unless you have a **knot** to remember it by. There are five knots hidden in the town. One knot keeps one shape, so when they are full you choose what to forget.

![A giant hare's shadow thrown on the orchard wall by the flame](docs/orchard.jpg)

**The one rule:** the nearer the flame, the greater the shadow. It works on you and on the monsters.

## Controls

| | |
|---|---|
| A D or arrows | Move the Shadow |
| Space | Jump |
| Mouse | Guide the Wisp. Left alone, it copies the Shadow's movement |
| Click or F | Act, or borrow a glowing shadow |
| Shift or right click | Slip through danger |
| 1 to 7, wheel, Q E | Change shape |
| T | Knots: choose what to remember and what to forget |
| M or Tab | Map |

Touch and gamepads work too. Progress is saved in your browser.

## Run it

There is no build step and nothing to install. Serve the folder and open http://localhost:8080:

```bash
npm run serve
```

## How it is made

Plain JavaScript modules and one canvas. All the art is drawn in code and all the sound is made live, so there are no image or audio files.

- `js/player.js`, `js/room.js`, `js/game.js`: movement, tiles, rules
- `js/rooms.js`, `js/story.js`: the 30 rooms and every line of dialogue
- `js/foes.js`, `js/bosses.js`: everything that bites
- `js/draw.js`, `js/scenery.js`, `js/render.js`: silhouettes, backdrops, light and cast shadows
- `js/life.js`: everything that sways, squashes, drips, ripples or sparks. It watches the game and never changes the rules
- `js/opening.js`: the first room, painted as a paper lightbox
- `js/audio.js`: music and effects

## Checks

```bash
npm test
```

This checks that the map joins up, then plays every boss and the ending without a screen. `npm run test:routes` searches for a way through the rooms using the real movement code, and checks that plain Ink cannot get through the ones that need another shape. The other files in `test/` drive a real browser and need Playwright.
