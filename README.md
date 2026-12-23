# Family School Organizer

School notices sorted by child, action needed and deadline. Week view with
deadline dots, smart buckets, and a printable checklist for the fridge.
Built so no parent has to dig through a backpack at 9pm.

**Live demo:** https://monitacodes.github.io/family-school-organizer/

![Demo: checking off a notice and watching the week progress move](screenshots/demo.gif)

| Desktop | Mobile |
| --- | --- |
| ![Desktop view](screenshots/desktop.png) | ![Mobile view](screenshots/mobile.png) |

## Features

- Four sample children, each with grade, teacher, colour tag and a tiny
  original character face (inline SVG: varied skin tones, hair styles,
  rosy cheeks) that follows them on chips, cards, the week legend and print.
- Notices with title, child, category (homework, event, form, payment,
  dress code, volunteer, donations, lunch bunch, ECA), deadline, detail
  line (slot, amount/item, lunch note) and the action needed.
- Ways to help & join in: Volunteer options (library reader, field trip
  chaperone, classroom helper), Donations and Lunch Bunch sections with
  one-tap Sign up / Donate / Join buttons.
- ECA checklist: extracurricular activities per child with days and gear,
  ticked off when packed, saved on device or via the API.
- Smart buckets: Due today (with overdue), This week, Needs action, Done.
- One-tap done, snooze to tomorrow, star as important, delete.
- Week calendar strip with deadline dots in each child's colour.
- Search and filter by child, category and status.
- Gentle overdue highlighting, never alarming.
- Sample family built in, so the standalone demo works instantly and saves
  on the device with localStorage.
- Print a designed weekly checklist, grouped by child, for the fridge.
- Accounts with hashed passwords and JWT login; per-user data syncs with
  the server when the backend runs.

### CSS craft

- Smooth staggered card entrance animations and hover lift on notice cards.
- Per-child colour theming driven by a CSS variable (`--child`) for accent
  borders, tags, chips, dots and print sections.
- Animated week-completion progress ring and gradient progress bar.
- Satisfying check-off: strike-through sweep, check pop and a pure-CSS
  confetti burst.
- Deadline urgency colour states (overdue, today, this week) via classes.
- Sticky bucket headers while scrolling long lists.
- Pure-CSS calendar and backpack illustrations, including empty states.
- Visible focus rings for keyboard users and a `prefers-reduced-motion`
  media query that calms every animation.
- A print stylesheet that turns the week into a designed fridge checklist.

## Two modes

1. **Standalone demo** (GitHub Pages): fictional sample family, everything
   in the browser, saved with localStorage. No account needed.
2. **Full-stack mode**: run the Express API and log in; children and
   notices are stored per user in MongoDB (or a local JSON store when
   `MONGO_URI` is unset).

## Tech stack

- React + Vite frontend, shared bucket/filter logic in `shared/`
- Node + Express API, bcrypt password hashing, JWT auth
- MongoDB with Mongoose: User, Child, Notice and EcaItem models with references,
  `populate()`, and indexes on `(user, deadline)` and `(child, deadline)`
- Tests with the built-in Node test runner

## Architecture

```
client/   React app (demo mode + API mode)
server/   Express API, auth, Mongoose models, JSON fallback store
shared/   Bucket, filter, week-strip and validation logic used by both
docs/     Built site served by GitHub Pages from main /docs
```

## Run locally

```bash
npm install
npm run dev        # API on :4000, web on :5173
npm test           # logic + API tests
```

Optional MongoDB: copy `.env.example` to `.env` and set `MONGO_URI` to a
MongoDB Atlas connection string. Without it, the server uses a local JSON
store so everything still runs.

## Learning MongoDB

`LEARN.md` maps each MongoDB concept in this repo (references vs
embedding, `populate()`, indexes, range queries) to the exact file where
it lives, with try-it exercises for VS Code.

Honest note: the Mongoose code mirrors the tested JSON store interface but
has not yet been run against a real Atlas cluster. Connecting one is
exercise zero in `LEARN.md`.

## License

MIT, Monita Sharma.
