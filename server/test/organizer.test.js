const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { pathToFileURL } = require('url');

async function shared() {
  return import(pathToFileURL(path.join(__dirname, '..', '..', 'shared', 'organizer.mjs')).href);
}

test('sample data buckets: due today, this week, needs action, done', async () => {
  const { sampleData, buckets } = await shared();
  const { notices } = sampleData(new Date(2026, 11, 16)); // Wed Dec 16, 2026
  const b = buckets(notices, new Date(2026, 11, 16));
  assert.strictEqual(b.dueToday.length, 4); // 3 today + 1 overdue
  assert.ok(b.thisWeek.length >= 2);
  assert.ok(b.needsAction.length >= 4);
  assert.strictEqual(b.done.length, 1);
});

test('snoozed notice leaves due today', async () => {
  const { buckets, dateKey, addDays } = await shared();
  const today = new Date(2026, 11, 16);
  const notices = [{ id: 'x', childId: 'c', title: 'T', category: 'form', deadline: dateKey(today), action: '', done: false, starred: false, snoozedUntil: dateKey(addDays(today, 1)) }];
  assert.strictEqual(buckets(notices, today).dueToday.length, 0);
});

test('filters by child, category, status and search', async () => {
  const { sampleData, filterNotices } = await shared();
  const { notices } = sampleData(new Date(2026, 11, 16));
  assert.ok(filterNotices(notices, { childId: 'child-leo' }).every((n) => n.childId === 'child-leo'));
  assert.ok(filterNotices(notices, { category: 'form' }).every((n) => n.category === 'form'));
  assert.strictEqual(filterNotices(notices, { status: 'done' }).length, 1);
  assert.ok(filterNotices(notices, { search: 'library' }).length >= 1);
});

test('week strip is Monday to Sunday with today marked', async () => {
  const { sampleData, weekStrip } = await shared();
  const today = new Date(2026, 11, 16);
  const strip = weekStrip(sampleData(today).notices, today);
  assert.strictEqual(strip.length, 7);
  assert.strictEqual(strip[0].label, 'Mon');
  assert.strictEqual(strip.filter((d) => d.isToday).length, 1);
});

test('validation rejects bad notices with friendly errors', async () => {
  const { validateNotice } = await shared();
  assert.ok(validateNotice({}).length >= 3);
  assert.strictEqual(validateNotice({ title: 'T', childId: 'c', category: 'form', deadline: '2026-12-20' }).length, 0);
});

test('sample family has four kids with faces and help categories', async () => {
  const { sampleData, CATEGORIES, HELP_CATEGORIES } = await shared();
  const { children, notices, ecaItems } = sampleData(new Date(2026, 11, 16));
  assert.strictEqual(children.length, 4);
  assert.deepStrictEqual(children.map((c) => c.avatar), [0, 1, 2, 3]);
  assert.strictEqual(new Set(children.map((c) => c.color)).size, 4);
  for (const cat of ['volunteer', 'donations', 'lunch bunch', 'eca']) {
    assert.ok(CATEGORIES.includes(cat), cat);
    assert.ok(notices.some((n) => n.category === cat), `sample has ${cat}`);
  }
  assert.ok(notices.some((n) => n.category === 'volunteer' && /library reader/i.test(n.title)));
  assert.deepStrictEqual(HELP_CATEGORIES, ['volunteer', 'donations', 'lunch bunch']);
  // Every child appears in notices and in the ECA checklist.
  for (const child of children) {
    assert.ok(notices.some((n) => n.childId === child.id), child.name);
    assert.ok(ecaItems.some((e) => e.childId === child.id), child.name);
  }
});

test('eca validation', async () => {
  const { validateEcaItem } = await shared();
  assert.ok(validateEcaItem({}).length >= 2);
  assert.strictEqual(validateEcaItem({ activity: 'Chess', childId: 'c' }).length, 0);
});
