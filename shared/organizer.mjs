// Shared organizer logic: used by the browser (standalone demo) and the API,
// so buckets and filters behave exactly the same in both modes.

export const CATEGORIES = ['homework', 'event', 'form', 'payment', 'dress code', 'volunteer', 'donations', 'lunch bunch', 'eca'];
// Categories that get their own first-class section + call-to-action button.
export const HELP_CATEGORIES = ['volunteer', 'donations', 'lunch bunch'];
export const CATEGORY_CTA = {
  volunteer: { label: 'Sign up', doneLabel: 'Signed up' },
  donations: { label: 'Donate', doneLabel: 'Donated' },
  'lunch bunch': { label: 'Join lunch bunch', doneLabel: 'Joined' }
};
export const CHILD_COLORS = ['#ff7a59', '#4ecdc4', '#ffd166', '#9b7ede', '#6bcb77', '#f473b9'];

export function dateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// Monday of the week containing `date`.
export function startOfWeek(date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isOverdue(notice, today = new Date()) {
  return !notice.done && notice.deadline < dateKey(today);
}

export function isSnoozed(notice, today = new Date()) {
  return Boolean(notice.snoozedUntil) && notice.snoozedUntil > dateKey(today);
}

// The four smart buckets. A notice can be in Due today and Needs action at
// the same time; Done is exclusive. Snoozed notices leave Due today until
// their snooze date arrives.
export function buckets(notices, today = new Date()) {
  const todayKey = dateKey(today);
  const weekEnd = dateKey(addDays(startOfWeek(today), 6));
  const open = notices.filter((n) => !n.done);
  const byDeadline = (a, b) =>
    Number(b.starred) - Number(a.starred) || a.deadline.localeCompare(b.deadline);
  return {
    dueToday: open.filter((n) => n.deadline <= todayKey && !isSnoozed(n, today)).sort(byDeadline),
    thisWeek: open.filter((n) => n.deadline > todayKey && n.deadline <= weekEnd).sort(byDeadline),
    needsAction: open.filter((n) => n.action && n.action.trim()).sort(byDeadline),
    done: notices.filter((n) => n.done).sort(byDeadline)
  };
}

export function filterNotices(notices, { search = '', childId = 'all', category = 'all', status = 'all' } = {}) {
  const q = search.trim().toLowerCase();
  return notices.filter((n) => {
    if (childId !== 'all' && n.childId !== childId) return false;
    if (category !== 'all' && n.category !== category) return false;
    if (status === 'open' && n.done) return false;
    if (status === 'done' && !n.done) return false;
    if (status === 'starred' && !n.starred) return false;
    if (q && !`${n.title} ${n.action || ''} ${n.category}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

// Seven days (Mon-Sun) with the notices due on each, for the week strip.
export function weekStrip(notices, today = new Date()) {
  const monday = startOfWeek(today);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const key = dateKey(day);
    return {
      key,
      label: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
      dayNumber: day.getDate(),
      isToday: key === dateKey(today),
      notices: notices.filter((n) => n.deadline === key && !n.done)
    };
  });
}

export function validateNotice(input) {
  const errors = [];
  if (!input.title || !input.title.trim()) errors.push('Give the notice a title.');
  if (!input.childId) errors.push('Pick which child this is for.');
  if (!CATEGORIES.includes(input.category)) errors.push('Pick a category.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.deadline || '')) errors.push('Pick a deadline date.');
  return errors;
}

export function validateEcaItem(input) {
  const errors = [];
  if (!input.activity || !input.activity.trim()) errors.push('Name the activity.');
  if (!input.childId) errors.push('Pick which child this is for.');
  return errors;
}

export function validateChild(input) {
  const errors = [];
  if (!input.name || !input.name.trim()) errors.push('Give the child a name.');
  return errors;
}

// Fictional sample family so the standalone demo works instantly.
// Deadlines are relative to today, so the buckets always look alive.
export function sampleData(today = new Date()) {
  const d = (offset) => dateKey(addDays(today, offset));
  const children = [
    { id: 'child-maya', name: 'Maya', grade: 'Grade 4', teacher: 'Ms. Lopez', color: '#ff7a59', avatar: 0 },
    { id: 'child-leo', name: 'Leo', grade: 'Grade 1', teacher: 'Mr. Chen', color: '#2aa79f', avatar: 1 },
    { id: 'child-zara', name: 'Zara', grade: 'Grade 2', teacher: 'Mrs. Patel', color: '#9b7ede', avatar: 2 },
    { id: 'child-noah', name: 'Noah', grade: 'Kindergarten', teacher: 'Ms. Brooks', color: '#e9a13b', avatar: 3 }
  ];
  const notices = [
    { id: 'n1', childId: 'child-maya', title: 'Math worksheet, pages 12-13', category: 'homework', deadline: d(0), action: 'Check answers together', done: false, starred: true, snoozedUntil: null },
    { id: 'n2', childId: 'child-leo', title: 'Library book return', category: 'form', deadline: d(0), action: 'Put book in backpack', done: false, starred: false, snoozedUntil: null },
    { id: 'n3', childId: 'child-maya', title: 'Science fair poster board', category: 'event', deadline: d(2), action: 'Buy poster board', done: false, starred: true, snoozedUntil: null },
    { id: 'n4', childId: 'child-leo', title: 'Field trip permission slip', category: 'form', deadline: d(1), action: 'Sign and return', done: false, starred: false, snoozedUntil: null },
    { id: 'n5', childId: 'child-zara', title: 'Spelling words practice', category: 'homework', deadline: d(1), action: 'Practice 10 words aloud', done: false, starred: false, snoozedUntil: null },
    { id: 'n6', childId: 'child-noah', title: 'Pajama day', category: 'dress code', deadline: d(3), action: 'Pick pajamas together', done: false, starred: false, snoozedUntil: null },
    { id: 'n7', childId: 'child-maya', title: 'Reading log, 20 minutes', category: 'homework', deadline: d(-1), action: 'Sign reading log', done: false, starred: false, snoozedUntil: null },
    { id: 'n8', childId: 'child-leo', title: 'Show and tell object', category: 'event', deadline: d(-2), action: '', done: true, starred: false, snoozedUntil: null },
    { id: 'n9', childId: 'child-maya', title: 'Library reader volunteer', category: 'volunteer', deadline: d(2), action: 'Read a picture book to the class', detail: 'Friday 9:00 AM slot', signedUp: false, done: false, starred: true, snoozedUntil: null },
    { id: 'n10', childId: 'child-leo', title: 'Field trip chaperone', category: 'volunteer', deadline: d(3), action: 'Help supervise the zoo trip group', detail: '2 chaperones needed', signedUp: false, done: false, starred: false, snoozedUntil: null },
    { id: 'n11', childId: 'child-zara', title: 'Classroom helper: art day', category: 'volunteer', deadline: d(4), action: 'Help with paint and clean-up', detail: 'Thursday afternoon', signedUp: false, done: false, starred: false, snoozedUntil: null },
    { id: 'n12', childId: 'child-noah', title: 'Food drive donation', category: 'donations', deadline: d(2), action: 'Send items in backpack', detail: '2 canned goods', signedUp: false, done: false, starred: false, snoozedUntil: null },
    { id: 'n13', childId: 'child-zara', title: 'Book fair donation', category: 'donations', deadline: d(3), action: 'Donate online or send envelope', detail: '$10 suggested', signedUp: false, done: false, starred: false, snoozedUntil: null },
    { id: 'n14', childId: 'child-maya', title: 'Lunch Bunch with Ms. Lopez', category: 'lunch bunch', deadline: d(1), action: 'Bring a packed lunch', detail: 'Small group lunch in classroom', signedUp: false, done: false, starred: false, snoozedUntil: null },
    { id: 'n15', childId: 'child-noah', title: 'Lunch Bunch: new friends', category: 'lunch bunch', deadline: d(4), action: 'Bring a packed lunch and a smile', detail: 'Kindergarten table', signedUp: false, done: false, starred: false, snoozedUntil: null },
    { id: 'n16', childId: 'child-zara', title: 'Soccer ECA gear check', category: 'eca', deadline: d(0), action: 'Pack shin guards and water bottle', detail: 'After-school soccer', signedUp: false, done: false, starred: false, snoozedUntil: null }
  ];
  const ecaItems = [
    { id: 'eca1', childId: 'child-maya', activity: 'Chess club', days: 'Tue', gear: 'Notebook', checked: true },
    { id: 'eca2', childId: 'child-maya', activity: 'Art club', days: 'Thu', gear: 'Apron', checked: false },
    { id: 'eca3', childId: 'child-leo', activity: 'Soccer', days: 'Mon & Wed', gear: 'Shin guards, water bottle', checked: false },
    { id: 'eca4', childId: 'child-leo', activity: 'Story time club', days: 'Fri', gear: 'Library book', checked: false },
    { id: 'eca5', childId: 'child-zara', activity: 'Soccer', days: 'Tue & Thu', gear: 'Cleats, shin guards', checked: true },
    { id: 'eca6', childId: 'child-zara', activity: 'Dance', days: 'Wed', gear: 'Dance shoes', checked: false },
    { id: 'eca7', childId: 'child-noah', activity: 'Music makers', days: 'Mon', gear: 'None', checked: false },
    { id: 'eca8', childId: 'child-noah', activity: 'Little gardeners', days: 'Fri', gear: 'Sun hat', checked: false }
  ];
  return { children, notices, ecaItems };
}
