// Mongoose models. This is the MongoDB heart of the project.
//
// Why references here? A notice belongs to one child, and a child belongs
// to one user. Instead of copying the child's name into every notice
// (embedding), each notice stores the child's _id (a reference). When we
// read notices we use .populate('child') to swap that id for the real
// child document. Rename a child once and every notice is correct.
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true }
}, { timestamps: true });

const childSchema = new mongoose.Schema({
  // Reference: which user this child belongs to.
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  grade: { type: String, default: '', trim: true },
  teacher: { type: String, default: '', trim: true },
  color: { type: String, default: '#ff7a59' },
  // Which cute character face to draw (0-3), chosen when the child is added.
  avatar: { type: Number, default: 0, min: 0, max: 3 }
}, { timestamps: true });

const noticeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Reference: which child this notice is for. populate() resolves it.
  child: { type: mongoose.Schema.Types.ObjectId, ref: 'Child', required: true },
  title: { type: String, required: true, trim: true },
  category: { type: String, enum: ['homework', 'event', 'form', 'payment', 'dress code', 'volunteer', 'donations', 'lunch bunch', 'eca'], required: true },
  deadline: { type: String, required: true }, // YYYY-MM-DD, sorts as text
  action: { type: String, default: '', trim: true },
  done: { type: Boolean, default: false },
  starred: { type: Boolean, default: false },
  snoozedUntil: { type: String, default: null },
  // Extra line for help categories: slot, amount/item, lunch note.
  detail: { type: String, default: '', trim: true },
  signedUp: { type: Boolean, default: false }
}, { timestamps: true });

// Indexes: the two questions we ask most are "what is due soon for this
// user?" and "what does this child have coming up?" An index on
// (user, deadline) and (child, deadline) lets MongoDB answer both without
// scanning every notice. Try removing one in LEARN.md and watch explain().
noticeSchema.index({ user: 1, deadline: 1 });
noticeSchema.index({ child: 1, deadline: 1 });

// ECA (extracurricular activities) checklist item: one activity for one
// child, ticked off when the gear is packed. Same reference pattern.
const ecaItemSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  child: { type: mongoose.Schema.Types.ObjectId, ref: 'Child', required: true },
  activity: { type: String, required: true, trim: true },
  days: { type: String, default: '', trim: true },
  gear: { type: String, default: '', trim: true },
  checked: { type: Boolean, default: false }
}, { timestamps: true });
ecaItemSchema.index({ child: 1, checked: 1 });

module.exports = {
  User: mongoose.model('User', userSchema),
  Child: mongoose.model('Child', childSchema),
  Notice: mongoose.model('Notice', noticeSchema),
  EcaItem: mongoose.model('EcaItem', ecaItemSchema)
};
