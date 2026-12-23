# Learn MongoDB with the Family School Organizer

This repo is a learning project. Each concept below names the file where
it lives, why it was chosen, and a small exercise to try in VS Code.

## Exercise zero: connect a real cluster

The Mongoose code has not yet been run against a real Atlas cluster.
Create a free MongoDB Atlas cluster, copy `.env.example` to `.env`, set
`MONGO_URI`, run `npm run dev`, register, and add a child and a notice.
Then open Atlas > Browse Collections and find your three collections:
`users`, `children`, `notices`. Notice how a notice document stores only
the child's ObjectId, not the child's name.

## 1. References vs embedding

Where: `server/src/models.js`

A notice references its child (`child: { type: ObjectId, ref: 'Child' }`)
instead of embedding a copy of the child. References win when the related
data changes (rename a child, fix a teacher) or is shared by many
documents. Embedding wins when data is always read together and rarely
changes, like check results inside an audit.

Try it: rename a child in Atlas, reload the app, and see every notice
show the new name with zero notice updates.

## 2. populate(): joining by reference

Where: `server/src/store.js`, in `listNotices` and `dueThisWeek`

`.populate('child')` tells Mongoose: after fetching notices, look up each
child id and swap in the child document. It is MongoDB's answer to a SQL
JOIN, done as a second query under the hood.

Try it: in a scratch script, fetch notices with and without populate and
log both. Count the queries with `mongoose.set('debug', true)`.

## 3. Indexes for the questions you actually ask

Where: `server/src/models.js`, the two `noticeSchema.index(...)` lines

The app asks two questions constantly: "due soon for this user?" and
"what does this child have coming up?" The compound indexes
`(user, deadline)` and `(child, deadline)` let MongoDB jump straight to
the matching slice instead of scanning every notice.

Try it: seed a few thousand notices, then run
`Notice.find({ user, deadline: { $lte: '2027-01-31' } }).explain('executionStats')`
with and without the index. Compare `totalDocsExamined`.

## 4. Range queries with string dates

Where: `server/src/store.js` `dueThisWeek`, route in `server/src/app.js`

Deadlines are stored as `YYYY-MM-DD` strings. Because the format sorts
lexicographically, `$gte` / `$lte` range queries work exactly like date
ranges, with no timezone surprises for a school deadline.

Try it: query notices due in the next 3 days for one child only, sorted
by deadline, and print title + child name using populate.

## 5. One interface, two backends

Where: `server/src/store.js`

Every route calls the same store functions whether MongoDB or the JSON
fallback is active. That separation is why the tests can run with no
database at all, and why swapping storage later touches one file.

Try it: add a `countOpenNotices(userId)` store function both ways, expose
`GET /api/notices/open-count`, and write a test for it.

## Update: ECA checklist model

`EcaItem` (server/src/models.js) reuses the same reference pattern: each
activity points at a child and a user, with an index on `(child, checked)`
for "what still needs packing for this child?" Try it: tick an activity in
the UI, then find the document and watch `checked` flip. The new notice
categories (volunteer, donations, lunch bunch, eca) are just enum values
plus `detail` and `signedUp` fields, a good example of extending a schema
without breaking old documents.
