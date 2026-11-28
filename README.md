# Walk Through Ephesus

An explorable 3D Ephesus as it stood in the apostle Paul's day (Acts 19–20, about AD 52–55), made for a youth group studying Ephesians. Walk from the harbor to the theatre and the Temple of Artemis, read the plaques, talk to the people who lived there, collect pieces of the letter, and witness the riot in the theatre.

**Play it:** https://dycksamuel.github.io/walk-through-ephesus/

It runs in any modern web browser on a phone, tablet, laptop or projector. On slower phones it quietly lowers the picture sharpness and turns off shadows to keep things smooth. Nothing to install, no accounts, no ads, nothing is tracked or sent anywhere. Progress is saved only on the device being used.

## How to play

| | Phone or tablet | Laptop |
|---|---|---|
| Walk | Left thumb on the joystick | W A S D or arrow keys (Shift to jog) |
| Look around | Drag anywhere else on the screen | Click and drag |
| Read, talk, pick up | Tap the button that appears, or tap the thing itself | Press E (or Enter), or click the thing |
| Map | Tap the little map | M |
| Journal | Journal button (top left) | J |

- **Gold diamonds** are plaques. Each one says what archaeologists know and what the game has imagined.
- **People with a white pointer** over their heads can be talked to. Paul is teaching in the Hall of Tyrannus.
- **Glowing scrolls** are pieces of the letter. There are nine. Each one adds a passage of Ephesians to the journal, with a note on why it belongs in that place and two or three discussion questions.
- After five pieces, a crowd gathers in the theatre: the riot of Acts 19. After the riot, there is one more piece waiting at the harbor.

## For group leaders

### Leader Mode
Open **Menu** (top left) and switch on **Leader Mode**. It is a convenience, not security. It:
- unlocks every passage in the journal and the riot scene,
- adds a **Jump to…** list so you can move the group straight to any place,
- leaves each player's own progress untouched: switch it off and their own collection comes back.

You can also share or bookmark a link that starts in Leader Mode:
https://dycksamuel.github.io/walk-through-ephesus/?leader=1

### On a projector or TV
- Switch on **Larger text** in the Menu.
- Turn **Sound** on or off in the Menu.
- Start the riot any time from the Menu (in Leader Mode).

### Discussion questions on paper
Open the **Journal** and press **Print journal**. Every page that is unlocked prints, one passage per page, with its notes and questions. In Leader Mode that is all of them.

### Starting over
Menu → **Reset all progress** erases what this device has saved.

## Changing the words

Every word in the game lives in the `content` folder, so you can change wording without touching any code.

| File | What it holds |
|---|---|
| `content/ui.json` | Buttons, menus, hints and the start screen |
| `content/locations.json` | The plaques: place names, "What we know" and "What's imagined here" |
| `content/characters.json` | Every conversation |
| `content/fragments.json` | The nine letter pieces and the harbor epilogue: titles, "Why here?" notes and discussion questions |
| `content/riot.json` | The riot scene, step by step, and its journal page |
| `content/about.json` | The "About this letter" and "About this game" pages |

**To edit on github.com:** open the file, click the pencil icon, change the words between the quotation marks, then click **Commit changes**. The live game updates about a minute later.

A few rules keep the files working:
- Only change text inside quotation marks. Keep the quotation marks, colons and commas around it.
- Inside the text you can use curly quotes and apostrophes (’ “ ”) freely. A straight double quote (") inside the text needs a backslash before it: `\"`.
- In `characters.json`, the words after `"to":` say which reply leads where. Leave those alone unless you are rewiring a conversation.
- **Scripture is quoted exactly from the World English Bible.** The passage text for fragments and the riot is filled in automatically from the `ref` field (for example `"ref": "Ephesians 1:1–14"`). If you change a `ref`, run `node tools/fill-scripture.mjs` to refresh the text, or ask whoever helps you with the code.

**Safety net:** every time the site is published, a checker reads all the content files first. If a file has a typo in its format, a conversation leads nowhere, or a Scripture quotation does not match the World English Bible word for word, the publish stops and the live game stays as it was. On github.com, the **Actions** tab shows a red ✗ and the exact problem. Fix it and commit again.

To run the same check on your own computer (needs [Node.js](https://nodejs.org)):
```bash
node tools/check-content.mjs
```

## Running it on your own computer

The game needs to be served by a small web server, not opened as a file. With Python installed:
```bash
python3 -m http.server 8000
```
Then open http://localhost:8000 in a browser.

## What's in the project

- `PLAN.md`: the plan, map sketch, and the decisions behind the game.
- `docs/history-notes.md`: the historian's reviews: what is known, what is reconstructed, what is invented, with sources.
- `CREDITS.md`: the libraries and texts used, and their licences.
- `textures/`: the ten CC0 surface photos (stone, plaster, roof tiles and so on), with a sharper set in `textures/hd/` for laptops and projectors. Phones load the small set (about 0.5 MB).
- `src/`: the game code. `src/world/layout.js` is the city plan as data (where every building, person and scroll stands).
- `.github/workflows/deploy.yml`: publishes the site to GitHub Pages whenever the main branch changes.
- `.claude/agents/`: the historian, scripture-writer and playtester helpers used to build and check the game.
