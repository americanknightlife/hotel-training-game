# General Manager — Hotel Training Game

A one-page, offline-capable training game for the hotel industry. Start as a **porter**, work every department, take the front desk, learn the **PMS** and the **P&L**, and earn your way to **Professional Property Manager**.

Built for phones first: portrait layout, big touch targets, tap-to-define glossary, and save/resume on the same device.

## Play it

- **Online (recommended):** https://americanknightlife.github.io/hotel-training-game/ — works on any phone, no install.
- **Offline:** open `index.html` in any browser (double-click it — no server needed), or save the page from the link above.
- **Share it:** send the single `index.html` file by email or messaging app. It's fully self-contained.

Progress is saved automatically in the browser (`localStorage`), with a copyable progress code as backup.

**Certificates:** every chapter debrief has a **View certificate** button — type the learner's name on it, then print or save as a PDF from the browser dialog (works per chapter and for the final Professional Property Manager certificate). The name is remembered on this device and survives progress resets.

**Sharing:** the page ships with social preview metadata and an `og-image.png`, so links pasted into WhatsApp, Slack, or iMessage show a proper title card.

## The career path

| # | Chapter | You learn |
|---|---------|-----------|
| 1 | Porter / Houseman | Greetings, luggage, lost & found, public-area standards, teamwork |
| 2 | Laundry | Linen flow, chemical safety, PAR levels, uniforms |
| 3 | Housekeeping | Room turnaround, inspections, DND / occupied / OOO logic |
| 4 | Maintenance | Work orders, triage, preventive maintenance |
| 5 | Front Desk | **PMS deep simulation**: reservations, check-in/out, folios, night audit |
| 6 | Sales & P&L | **Full P&L**: ADR, RevPAR, GOP, labor %, channel mix, upselling |
| 7 | Supervisor → Asst. Manager | Rosters, escalation, complaint handling (LEARN) |
| 8 | Run the Hotel | Final exam: keep Guest, Team, and Budget healthy through a crisis |
| 9 | Safety: Bring Everyone Home | Capstone: evacuation, welfare checks, emergency response, incident reports |

Three meters govern everything: **Guest satisfaction**, **Team morale**, **Budget**. You cannot win by sacrificing one for the others — that's the whole philosophy of the game.

## Repository layout

```
index.html                  ← built game (single file — distribute this)
build.js                    ← inlines src/ into index.html
src/
  index.template.html       ← layout + styles
  engine.js                 ← game engine
  content/glossary.json     ← all glossary terms
  brand-pack.json           ← YOUR hotel's brand standards
  chapters/
    ch1-porter.json         ← one file per chapter (add/edit text here)
    ...
README.md
```

## Editing the game

**No build knowledge needed:**

1. Edit any file under `src/`.
2. Run `node build.js` (Node.js only; no packages to install).
3. Commit the regenerated `index.html`.

If you only change text, the game still works when opened without rebuilding — but rebuilding keeps `index.html` in sync for distribution.

### Chapter file format

```jsonc
{
  "id": "ch1-porter",
  "title": "Porter / Houseman",
  "department": "Public Areas & Bell Stand",
  "completion": "Trainer sign-off text…",
  "scenes": [
    {
      "type": "narrative",          // narrative | pms | quiz | timer | checklist | folio | end
      "eyebrow": "Day 1 · 06:45",
      "title": "Your first morning",
      "text": ["Paragraph one…", "Paragraph two with [[folio]] inside."],
      "choices": [
        { "label": "What the player taps", "k": "Recommended",
          "correct": true, "tone": "good",
          "feedback": "Shown after tapping. HTML allowed.",
          "effects": { "xp": 30, "guest": 3, "team": 0, "budget": 0 } }
      ]
    },
    { "type": "pms",                // renders a fake PMS window above the scene
      "screen": {
        "app": "HorizonPMS", "crumb": "Reservations › Search",
        "tabs": ["Reservations", "Arrivals", "In-House", "Folio", "Night Audit"],
        "active": "Arrivals",
        "fields": [{ "l": "Arrivals", "v": "41 of 63" }],
        "table": { "cols": ["ETA", "Guest"], "rows": [["12:00", "Alvarez"]] },
        "note": "Optional hint line, HTML allowed."
      },
      "prompt": "What do you do?", "options": [ /* same as choices */ ] },
    { "type": "quiz", "prompt": "Question?",
      "options": [{ "label": "A" }, { "label": "B" }],
      "answer": 0, "explain": "Why A is right.",
      "effects": { "xp": 25 }, "wrongEffects": { "xp": 5 } },
    { "type": "timer", "seconds": 35, "timerLabel": "Guest waiting",
      "prompt": "Situation…", "options": [ /* same as choices */ ],
      "timeout": { "feedback": "What happened when time ran out.", "effects": {} } },
    { "type": "checklist", "prompt": "Tick all that apply:",
      "items": ["Item 1", "Item 2"], "required": [0, 1],
      "passFeedback": "…", "failFeedback": "…",
      "passEffects": {}, "failEffects": {} },
    { "type": "folio",               // checklist with money: shows amounts + running balance
      "items": [{ "label": "Room charge $189.00", "amount": 189 },
                { "label": "Comp breakfast", "amount": 0 }],
      "required": [0, 1], "totalLabel": "Folio balance" },
    { "type": "checklist", "ordered": true,   // steps must be chosen in sequence
      "items": ["Step C", "Step A", "Step B"], "required": [1, 2, 0] },
    { "type": "end", "title": "Debrief", "text": ["Closing text…"] }
  ]
}
```

- **`[[term]]`** anywhere in text makes the word tappable and opens its glossary entry (add terms to `src/content/glossary.json`).
- **HTML is allowed** in `text`, `prompt`, `feedback`, `explain`, `pass/failFeedback`, and `screen.note` (`<b>`, `<i>`, `<br>`). Plain fields (labels, items) are shown literally.
- **Effects** adjust `guest`, `team`, `budget` (0–100) and `xp`. Timers are *light* — running out costs points, it never ends the game.
- Chapters unlock in order; each completed chapter grants +200 XP.

## Adding your brand's documents

Most hotel brands have standards manuals: greeting scripts, inspection checklists, escalation matrices, amenity lists. Map them into **`src/brand-pack.json`**:

```jsonc
{
  "brandName": "Seaside Grand Hotels",
  "standards": {
    "greeting": "Good morning, and welcome to the Seaside Grand.",
    "inspectionChecklist": ["Bed made hospital-corner…", "Bath amenities aligned…"],
    "escalationMatrix": { "complaint": "Agent → Supervisor → Manager on Duty → GM" },
    "amenities": ["Bottled water ×2", "Welcome card"]
  }
}
```

Currently `brandName` appears on the home screen and certificate. The schema is open — as chapters are added, standards can be referenced by chapters so your hotel's exact wording appears in scenes. Keep your manual nearby: the chapter format above is designed so a training manager can paste standards straight in without touching code.

## Design principles

- **Genuine hospitality** — choices reward honesty, anticipation, and care over speed alone.
- **True team** — teamwork points for cross-department help; solo shortcuts cost morale.
- **Realistic** — every term, procedure, and number follows how hotels actually operate.
- **Training-friendly** — failure gives a coaching message, not a game over.

## License

MIT — see `LICENSE`. Use it, fork it, brand it for your property.
