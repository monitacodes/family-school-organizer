// Data store with two backends behind one interface:
//  - MONGO_URI set  -> MongoDB via Mongoose (references + populate)
//  - MONGO_URI unset -> local JSON file, so the app runs anywhere
// Routes never care which backend is active.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let mongoose = null;
let models = null;
let memory = null;

function id() { return crypto.randomUUID(); }

function jsonFile() {
  return process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'store.json');
}

function loadJson() {
  if (memory) return memory;
  const file = jsonFile();
  if (file === ':memory:') {
    memory = { users: [], children: [], notices: [], ecaItems: [] };
    return memory;
  }
  try {
    memory = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    memory = { users: [], children: [], notices: [], ecaItems: [] };
  }
  return memory;
}

function saveJson() {
  const file = jsonFile();
  if (file === ':memory:') return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(memory, null, 2));
}

async function init() {
  if (process.env.MONGO_URI) {
    mongoose = require('mongoose');
    await mongoose.connect(process.env.MONGO_URI);
    models = require('./models');
    return 'mongodb';
  }
  loadJson();
  return 'json';
}

function publicChild(c) {
  return { id: String(c._id || c.id), name: c.name, grade: c.grade || '', teacher: c.teacher || '', color: c.color || '#ff7a59', avatar: c.avatar || 0 };
}
function publicNotice(n) {
  const childId = n.child && n.child._id ? String(n.child._id) : String(n.child || n.childId);
  return {
    id: String(n._id || n.id), childId, title: n.title, category: n.category,
    deadline: n.deadline, action: n.action || '', done: Boolean(n.done),
    starred: Boolean(n.starred), snoozedUntil: n.snoozedUntil || null,
    detail: n.detail || '', signedUp: Boolean(n.signedUp)
  };
}

function publicEca(e) {
  const childId = e.child && e.child._id ? String(e.child._id) : String(e.child || e.childId);
  return {
    id: String(e._id || e.id), childId, activity: e.activity,
    days: e.days || '', gear: e.gear || '', checked: Boolean(e.checked)
  };
}

module.exports = {
  init,
  async createUser({ name, email, passwordHash }) {
    if (models) {
      const u = await models.User.create({ name, email, passwordHash });
      return { id: String(u._id), name: u.name, email: u.email, passwordHash: u.passwordHash };
    }
    const db = loadJson();
    if (db.users.some((u) => u.email === email)) throw Object.assign(new Error('Email already registered'), { status: 409 });
    const user = { id: id(), name, email, passwordHash };
    db.users.push(user); saveJson();
    return user;
  },
  async findUserByEmail(email) {
    if (models) {
      const u = await models.User.findOne({ email }).lean();
      return u ? { id: String(u._id), name: u.name, email: u.email, passwordHash: u.passwordHash } : null;
    }
    return loadJson().users.find((u) => u.email === email) || null;
  },
  async listChildren(userId) {
    if (models) return (await models.Child.find({ user: userId }).sort({ createdAt: 1 }).lean()).map(publicChild);
    return loadJson().children.filter((c) => c.userId === userId).map(publicChild);
  },
  async createChild(userId, data) {
    if (models) return publicChild(await models.Child.create({ user: userId, ...data }));
    const db = loadJson();
    const child = { id: id(), userId, ...data };
    db.children.push(child); saveJson();
    return publicChild(child);
  },
  async deleteChild(userId, childId) {
    if (models) {
      await models.Notice.deleteMany({ user: userId, child: childId });
      await models.EcaItem.deleteMany({ user: userId, child: childId });
      const r = await models.Child.deleteOne({ _id: childId, user: userId });
      return r.deletedCount > 0;
    }
    const db = loadJson();
    const before = db.children.length;
    db.children = db.children.filter((c) => !(c.id === childId && c.userId === userId));
    db.notices = db.notices.filter((n) => n.childId !== childId);
    db.ecaItems = (db.ecaItems || []).filter((e) => e.childId !== childId);
    saveJson();
    return db.children.length < before;
  },
  async listNotices(userId) {
    if (models) {
      // populate('child') replaces each notice's child id with the child
      // document. The (user, deadline) index serves the sort.
      const rows = await models.Notice.find({ user: userId }).sort({ deadline: 1 }).populate('child').lean();
      return rows.map(publicNotice);
    }
    return loadJson().notices.filter((n) => n.userId === userId)
      .sort((a, b) => a.deadline.localeCompare(b.deadline)).map(publicNotice);
  },
  // Due-this-week query: a deadline range the (user, deadline) index serves.
  async dueThisWeek(userId, fromKey, toKey) {
    if (models) {
      const rows = await models.Notice.find({
        user: userId, done: false, deadline: { $gte: fromKey, $lte: toKey }
      }).sort({ deadline: 1 }).populate('child').lean();
      return rows.map(publicNotice);
    }
    return loadJson().notices.filter((n) =>
      n.userId === userId && !n.done && n.deadline >= fromKey && n.deadline <= toKey)
      .sort((a, b) => a.deadline.localeCompare(b.deadline)).map(publicNotice);
  },
  async createNotice(userId, data) {
    if (models) {
      const { childId, ...rest } = data;
      return publicNotice(await models.Notice.create({ user: userId, child: childId, ...rest }));
    }
    const db = loadJson();
    const notice = { id: id(), userId, done: false, starred: false, snoozedUntil: null, action: '', ...data };
    db.notices.push(notice); saveJson();
    return publicNotice(notice);
  },
  async updateNotice(userId, noticeId, patch) {
    if (models) {
      const { childId, ...rest } = patch;
      if (childId) rest.child = childId;
      const n = await models.Notice.findOneAndUpdate(
        { _id: noticeId, user: userId }, rest, { new: true }).populate('child').lean();
      return n ? publicNotice(n) : null;
    }
    const db = loadJson();
    const n = db.notices.find((x) => x.id === noticeId && x.userId === userId);
    if (!n) return null;
    Object.assign(n, patch); saveJson();
    return publicNotice(n);
  },
  async listEcaItems(userId) {
    if (models) {
      const rows = await models.EcaItem.find({ user: userId }).sort({ createdAt: 1 }).populate('child').lean();
      return rows.map(publicEca);
    }
    const db = loadJson(); db.ecaItems = db.ecaItems || [];
    return db.ecaItems.filter((e) => e.userId === userId).map(publicEca);
  },
  async createEcaItem(userId, data) {
    if (models) {
      const { childId, ...rest } = data;
      return publicEca(await models.EcaItem.create({ user: userId, child: childId, ...rest }));
    }
    const db = loadJson(); db.ecaItems = db.ecaItems || [];
    const item = { id: id(), userId, days: '', gear: '', checked: false, ...data };
    db.ecaItems.push(item); saveJson();
    return publicEca(item);
  },
  async updateEcaItem(userId, itemId, patch) {
    if (models) {
      const { childId, ...rest } = patch;
      if (childId) rest.child = childId;
      const e = await models.EcaItem.findOneAndUpdate(
        { _id: itemId, user: userId }, rest, { new: true }).populate('child').lean();
      return e ? publicEca(e) : null;
    }
    const db = loadJson(); db.ecaItems = db.ecaItems || [];
    const e = db.ecaItems.find((x) => x.id === itemId && x.userId === userId);
    if (!e) return null;
    Object.assign(e, patch); saveJson();
    return publicEca(e);
  },
  async deleteEcaItem(userId, itemId) {
    if (models) {
      const r = await models.EcaItem.deleteOne({ _id: itemId, user: userId });
      return r.deletedCount > 0;
    }
    const db = loadJson(); db.ecaItems = db.ecaItems || [];
    const before = db.ecaItems.length;
    db.ecaItems = db.ecaItems.filter((e) => !(e.id === itemId && e.userId === userId));
    saveJson();
    return db.ecaItems.length < before;
  },
  async deleteNotice(userId, noticeId) {
    if (models) {
      const r = await models.Notice.deleteOne({ _id: noticeId, user: userId });
      return r.deletedCount > 0;
    }
    const db = loadJson();
    const before = db.notices.length;
    db.notices = db.notices.filter((n) => !(n.id === noticeId && n.userId === userId));
    saveJson();
    return db.notices.length < before;
  }
};
