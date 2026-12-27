# How to design a character

Each project of the main AI has a character: the one of that AI, dressed for what the project is about. This page is for the AI that designs them, and for anybody curious.

A good design answers one question: **could the person guess the project without reading its name?** A bakery wears a baker's hat and carries bread; a budget has an adding machine.

## The base

| Quill (Claude) | Echo (ChatGPT) | Dew (Antigravity) |
|---|---|---|
| ![Quill without a hat or a tool](characters/quill.png) | ![Echo without a hat or a tool](characters/echo.png) | ![Dew without a hat or a tool](characters/dew.png) |
| [Pixel by pixel](characters/quill.txt) | [Pixel by pixel](characters/echo.txt) | [Pixel by pixel](characters/dew.txt) |

This is what you dress. The panel also has a style drawn by hand, and turns the same design into a drawing by itself: you always design with pixels, once for both styles. Each character is 40 × 40 pixels. The text files have the same drawing with one letter for each color.

**You can change:** the color of the body, the hat, the tool and the room.

**You cannot change:** the shape, the face, the arms, the movements and the dark outline. Everybody has to know at a glance which AI it is, and what it is doing. The panel adds the outline to your pieces by itself.

## The design

```json
{
  "project": "corner-bakery",
  "color": "#b5713a",
  "hat": {
    "palette": { "a": "#fffdf6", "b": "#d9d2c2" },
    "rows": [
      "..aaaaaa..",
      ".aaaaaaaa.",
      "aaaabaaaab",
      ".abaaabab.",
      ".aaaaaaaa.",
      ".bbbbbbbb."
    ]
  },
  "tool": {
    "palette": { "c": "#c98a45", "l": "#f0c988", "d": "#8f5a28", "w": "#5e83b8", "s": "#3d5c8a" },
    "rows": [
      "....cccccccccc....",
      "..ccllllllllllcc..",
      ".clllcllllclllllc.",
      "cllllccllllcclllcd",
      "clllllcllllllcllcd",
      "wwwwwwwwwwwwwwwwww",
      "wswwswwswwswwswwsw",
      "wwwwwwwwwwwwwwwwww",
      ".swwswwswwswwswws.",
      ".ssssssssssssssss."
    ]
  },
  "room": "house"
}
```

- `project`: the code or the name that `panel design` lists.
- `color`: `"#rrggbb"`, not too dark or too light, or one of `blue`, `brown`, `sky`, `magenta`, `purple`, `red`, `green`, `mustard`, `slate`, `pink`, `navy`, `olive`. In Dew the color is a soft tint.
- `hat` and `tool`: your own piece, or a ready-made one.
  - Hats: `cap`, `hardhat`, `beret`, `beanie`, `headphones`, `bow`, `visor`, `leaf`.
  - Tools: `laptop`, `sketch`, `book`, `paint`, `blocks`, `calculator`, `magnifier`, `toolbox`.
- `room`: the wall behind it, one of `ledger`, `blueprint`, `web`, `trophy`, `monitor`, `library`, `drafting`, `house`, `map`.

### Your own pieces

Each row is a line of pixels. Each letter is a color of the `palette`; a dot is transparent.

| | Hat | Tool |
|---|---|---|
| Largest size | 16 wide, 8 high | 24 wide, 11 high |
| Place | Centered; the last row rests on the head | Centered; the last row is at the feet |
| Colors | 1 to 8 | 1 to 8 |

- All the rows of a piece have the same length. An even number of columns stays centered.
- A hat can go over the forehead with `"down"`: 1 to 3 more rows. Do not cover the eyes.
- Make the tool 9 to 11 rows high and at least 16 wide. The hands are at that height and rest on its top corners; a lower or narrower one seems to float.
- A tool can move: write `"frames"`, 2 to 4 lists of rows with the same size, instead of `"rows"`. Two are enough. A hat too, but keep it still unless there is a reason.

## Rules

1. **One clear idea.** Choose the object that says the most about the project. One hat and one tool, no more.
2. **It has to be read small, and in both styles.** On the panel it is about the size of a thumb. The style drawn by hand rounds the corners and puts one line around the whole piece, so details of one pixel get lost. Big shapes, three or four colors, a light one above and a dark one below. No letters.
3. **Contrast.** The hat and the tool must not have the color of the body.
4. **All different.** Look at the other projects: do not repeat a color next to a similar one, or the same hat.
5. **Original.** No logos, mascots, flags of a brand or characters of anybody.
6. **Nobody dresses like the BOSS.** No suit, tie or director's glasses. And no crowns: nobody here is a king.
7. **Nothing private.** A design never shows names, numbers or data of the person.
8. **What you know is enough.** Use the name of the project and what you already know about it. Do not open private files for this. If you do not know what it is about, ask the person.

## Steps

```sh
node bin/panel.js design                         # the projects, and which ones have no design
node bin/panel.js design preview designs.json  # an image, in both styles; nothing is saved
node bin/panel.js design save designs.json     # one design, or a list: [ {...}, {...} ]
```

Look at the preview before saving. It has a row for each project, with the style made of pixels on the left and the one drawn by hand on the right. In each style: at work (two moments), waiting, finished and asleep; the last two are on dark. Check **in both** that the hat rests on the head, that the hat and the tool are understood without an explanation and that the projects are not alike. If a piece is only clear in pixels, make its shapes bigger and simpler, and look again.

A saved design does not change by itself. To change one because the person asks, add `--replace` to `save`. To go back to the automatic look: `node bin/panel.js design reset <project>`.

Write `designs.json` in a temporary folder, not in the repository. The panel keeps the designs in `data/designs.json`, which is not part of it.
