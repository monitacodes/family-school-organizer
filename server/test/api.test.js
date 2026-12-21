process.env.DATA_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');
const store = require('../src/store');

let server;
let base;
let token;
let childId;
let noticeId;

before(async () => {
  await store.init();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

test('health endpoint', async () => {
  const r = await call('GET', '/api/health');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.data.ok, true);
});

test('register, add child and notice, buckets data flows', async () => {
  const reg = await call('POST', '/api/auth/register', { name: 'Test Parent', email: 'parent@example.com', password: 'secret1' });
  assert.strictEqual(reg.status, 201);
  token = reg.data.token;

  const child = await call('POST', '/api/children', { name: 'Maya', grade: 'Grade 4', teacher: 'Ms. Lopez', color: '#ff7a59' });
  assert.strictEqual(child.status, 201);
  childId = child.data.child.id;

  const today = new Date();
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const notice = await call('POST', '/api/notices', { title: 'Sign form', childId, category: 'form', deadline: key, action: 'Sign it' });
  assert.strictEqual(notice.status, 201);
  noticeId = notice.data.notice.id;

  const week = await call('GET', '/api/notices/due-this-week');
  assert.ok(week.data.notices.some((n) => n.id === noticeId));
});

test('patch done/star/snooze and delete', async () => {
  const patched = await call('PATCH', `/api/notices/${noticeId}`, { done: true, starred: true });
  assert.strictEqual(patched.data.notice.done, true);
  const del = await call('DELETE', `/api/notices/${noticeId}`);
  assert.strictEqual(del.status, 200);
  const list = await call('GET', '/api/notices');
  assert.ok(!list.data.notices.some((n) => n.id === noticeId));
});

test('auth required and validation errors', async () => {
  const saved = token;
  token = null;
  assert.strictEqual((await call('GET', '/api/notices')).status, 401);
  token = saved;
  assert.strictEqual((await call('POST', '/api/notices', { title: '' })).status, 400);
});

test('volunteer/donation/lunch notices and ECA checklist CRUD', async () => {
  const today = new Date();
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  for (const category of ['volunteer', 'donations', 'lunch bunch', 'eca']) {
    const r = await call('POST', '/api/notices', {
      title: `${category} sample`, childId, category, deadline: key,
      action: 'Sign up', detail: 'Friday 9:00 AM slot'
    });
    assert.strictEqual(r.status, 201, category);
    assert.strictEqual(r.data.notice.detail, 'Friday 9:00 AM slot');
    const signed = await call('PATCH', `/api/notices/${r.data.notice.id}`, { signedUp: true });
    assert.strictEqual(signed.data.notice.signedUp, true);
  }
  const eca = await call('POST', '/api/eca', { activity: 'Chess club', childId, days: 'Tue', gear: 'Notebook' });
  assert.strictEqual(eca.status, 201);
  const list = await call('GET', '/api/eca');
  assert.ok(list.data.ecaItems.some((e) => e.id === eca.data.item.id));
  const ticked = await call('PATCH', `/api/eca/${eca.data.item.id}`, { checked: true });
  assert.strictEqual(ticked.data.item.checked, true);
  assert.strictEqual((await call('DELETE', `/api/eca/${eca.data.item.id}`)).status, 200);
  assert.strictEqual((await call('POST', '/api/eca', { activity: '' })).status, 400);
});
