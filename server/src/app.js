const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('./store');

const SECRET = () => process.env.JWT_SECRET || 'dev-only-secret-change-me';
const CATEGORIES = ['homework', 'event', 'form', 'payment', 'dress code', 'volunteer', 'donations', 'lunch bunch', 'eca'];

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in first.' });
  try {
    req.user = jwt.verify(token, SECRET());
    next();
  } catch {
    res.status(401).json({ error: 'Your session expired. Please log in again.' });
  }
}

function validateNotice(body) {
  const errors = [];
  if (!body.title || !String(body.title).trim()) errors.push('Give the notice a title.');
  if (!body.childId) errors.push('Pick which child this is for.');
  if (!CATEGORIES.includes(body.category)) errors.push('Pick a category.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.deadline || '')) errors.push('Pick a deadline date.');
  return errors;
}

function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, service: 'family-school-organizer' }));

  app.post('/api/auth/register', async (req, res) => {
    try {
      const { name, email, password } = req.body || {};
      if (!name || !email || !password || password.length < 6) {
        return res.status(400).json({ error: 'Name, email and a password of 6+ characters are required.' });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await store.createUser({ name: name.trim(), email: email.trim().toLowerCase(), passwordHash });
      const token = jwt.sign({ sub: user.id, name: user.name }, SECRET(), { expiresIn: '30d' });
      res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email } });
    } catch (err) {
      res.status(err.status || 500).json({ error: err.status ? err.message : 'Could not register.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body || {};
    const user = email ? await store.findUserByEmail(email.trim().toLowerCase()) : null;
    if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
      return res.status(401).json({ error: 'Email or password is not correct.' });
    }
    const token = jwt.sign({ sub: user.id, name: user.name }, SECRET(), { expiresIn: '30d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  });

  app.get('/api/children', auth, async (req, res) => {
    res.json({ children: await store.listChildren(req.user.sub) });
  });
  app.post('/api/children', auth, async (req, res) => {
    const { name, grade, teacher, color, avatar } = req.body || {};
    if (!name || !name.trim()) return res.status(400).json({ error: 'Give the child a name.' });
    const child = await store.createChild(req.user.sub, {
      name: name.trim(), grade: (grade || '').trim(), teacher: (teacher || '').trim(), color: color || '#ff7a59',
      avatar: [0, 1, 2, 3].includes(avatar) ? avatar : 0
    });
    res.status(201).json({ child });
  });
  app.delete('/api/children/:id', auth, async (req, res) => {
    const ok = await store.deleteChild(req.user.sub, req.params.id);
    res.status(ok ? 200 : 404).json(ok ? { ok: true } : { error: 'Child not found.' });
  });

  app.get('/api/notices', auth, async (req, res) => {
    res.json({ notices: await store.listNotices(req.user.sub) });
  });
  app.get('/api/notices/due-this-week', auth, async (req, res) => {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    res.json({ notices: await store.dueThisWeek(req.user.sub, dateKey(monday), dateKey(sunday)) });
  });
  app.post('/api/notices', auth, async (req, res) => {
    const errors = validateNotice(req.body || {});
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });
    const { title, childId, category, deadline, action, detail } = req.body;
    const notice = await store.createNotice(req.user.sub, {
      title: title.trim(), childId, category, deadline, action: (action || '').trim(), detail: (detail || '').trim()
    });
    res.status(201).json({ notice });
  });
  app.patch('/api/notices/:id', auth, async (req, res) => {
    const allowed = ['title', 'childId', 'category', 'deadline', 'action', 'done', 'starred', 'snoozedUntil', 'detail', 'signedUp'];
    const patch = {};
    for (const key of allowed) if (key in (req.body || {})) patch[key] = req.body[key];
    const notice = await store.updateNotice(req.user.sub, req.params.id, patch);
    res.status(notice ? 200 : 404).json(notice ? { notice } : { error: 'Notice not found.' });
  });
  app.delete('/api/notices/:id', auth, async (req, res) => {
    const ok = await store.deleteNotice(req.user.sub, req.params.id);
    res.status(ok ? 200 : 404).json(ok ? { ok: true } : { error: 'Notice not found.' });
  });

  // ECA checklist: activities per child, ticked when gear is packed.
  app.get('/api/eca', auth, async (req, res) => {
    res.json({ ecaItems: await store.listEcaItems(req.user.sub) });
  });
  app.post('/api/eca', auth, async (req, res) => {
    const { activity, childId, days, gear } = req.body || {};
    if (!activity || !String(activity).trim()) return res.status(400).json({ error: 'Name the activity.' });
    if (!childId) return res.status(400).json({ error: 'Pick which child this is for.' });
    const item = await store.createEcaItem(req.user.sub, {
      activity: activity.trim(), childId, days: (days || '').trim(), gear: (gear || '').trim()
    });
    res.status(201).json({ item });
  });
  app.patch('/api/eca/:id', auth, async (req, res) => {
    const allowed = ['activity', 'childId', 'days', 'gear', 'checked'];
    const patch = {};
    for (const key of allowed) if (key in (req.body || {})) patch[key] = req.body[key];
    const item = await store.updateEcaItem(req.user.sub, req.params.id, patch);
    res.status(item ? 200 : 404).json(item ? { item } : { error: 'Activity not found.' });
  });
  app.delete('/api/eca/:id', auth, async (req, res) => {
    const ok = await store.deleteEcaItem(req.user.sub, req.params.id);
    res.status(ok ? 200 : 404).json(ok ? { ok: true } : { error: 'Activity not found.' });
  });

  return app;
}

module.exports = { createApp };
