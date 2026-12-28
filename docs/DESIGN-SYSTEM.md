# Design system

White and light grey surfaces, dark text, and one strong idea: the journey board. It letters your trip like the name board on the front of a bus, with the Malayalam name large and English below. Everything else stays quiet.

Tokens live in `src/app/globals.css` under `@theme`.

| Token | Value | Use |
|---|---|---|
| `ink` | `#18212b` | Text |
| `slate` | `#55616d` | Secondary text |
| `line` | `#dce1e6` | Dividers and card edges |
| `mist` | `#f3f5f7` | Light grey surfaces |
| `board` | `#7a1534` | Journey board, main buttons, links |
| `lettering` | `#ffd54a` | Destination name on the board only |
| `good`, `warn`, `bad` | green, amber, red | Timing status only, always with an icon and words |

**Type:** Anek Malayalam, a single family that covers both scripts. It is bundled with the site, so nothing loads from another server. Body text is 17 px.

**Corners:** 12 px for controls, 20 px for cards, 28 px for the search panel.

**Shadow:** the search panel and open menus only.

**Motion:** the board turns when a town changes. It is switched off for people who ask their device for less motion.

**Touch:** main controls are at least 44 px high.

**Words:** say what is known and what is not. Never write "no buses" when the truth is "no timetable published".
