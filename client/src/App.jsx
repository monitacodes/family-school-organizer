import { useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES, CHILD_COLORS, HELP_CATEGORIES, CATEGORY_CTA, buckets, filterNotices, weekStrip,
  isOverdue, sampleData, dateKey, addDays, validateNotice, validateEcaItem
} from '../../shared/organizer.mjs';

// Tiny original character faces, drawn as inline SVG: varied skin tones,
// hair styles and colours, big sparkly eyes and rosy cheeks. Each child
// picks a face (avatar 0-3); the shirt uses the child's colour tag.
const FACES = [
  { skin: '#f2c29b', hair: '#5b3a29', style: 'bun' },
  { skin: '#c68642', hair: '#2b2118', style: 'short' },
  { skin: '#8d5524', hair: '#23233a', style: 'puffs' },
  { skin: '#ffdbac', hair: '#d9a441', style: 'spiky' }
];

export function KidFace({ child, size = 44 }) {
  const face = FACES[(child?.avatar || 0) % FACES.length];
  const shirt = child?.color || '#ff7a59';
  return (
    <svg className="kid-face" width={size} height={size} viewBox="0 0 64 64"
      role="img" aria-label={`${child?.name || 'Child'} character face`}>
      <circle cx="32" cy="32" r="30" fill="#fff3e6" />
      <path d="M12 64c2-11 10-16 20-16s18 5 20 16z" fill={shirt} />
      <rect x="28" y="42" width="8" height="8" rx="3" fill={face.skin} />
      <circle cx="15" cy="32" r="4.5" fill={face.skin} />
      <circle cx="49" cy="32" r="4.5" fill={face.skin} />
      <ellipse cx="32" cy="31" rx="17" ry="16" fill={face.skin} />
      {face.style === 'bun' && (<>
        <circle cx="32" cy="11" r="7" fill={face.hair} />
        <path d="M15 30c0-10 7-16 17-16s17 6 17 16c-4-7-9-9-17-9s-13 2-17 9z" fill={face.hair} />
      </>)}
      {face.style === 'short' && (
        <path d="M15 29c1-9 8-14 17-14s16 5 17 14c-5-6-10-8-17-8s-12 2-17 8z" fill={face.hair} />
      )}
      {face.style === 'puffs' && (<>
        <circle cx="16" cy="17" r="8" fill={face.hair} />
        <circle cx="48" cy="17" r="8" fill={face.hair} />
        <path d="M16 27c2-8 8-12 16-12s14 4 16 12c-5-5-9-7-16-7s-11 2-16 7z" fill={face.hair} />
      </>)}
      {face.style === 'spiky' && (
        <path d="M16 28l3-10 5 6 4-9 5 7 5-7 4 9 5-5 2 9c-5-5-10-7-17-7s-12 2-16 7z" fill={face.hair} />
      )}
      <ellipse cx="25" cy="32" rx="3.4" ry="4.2" fill="#fff" />
      <ellipse cx="39" cy="32" rx="3.4" ry="4.2" fill="#fff" />
      <circle cx="25" cy="32.6" r="2.1" fill="#26324f" />
      <circle cx="39" cy="32.6" r="2.1" fill="#26324f" />
      <circle cx="25.8" cy="31.6" r="0.8" fill="#fff" />
      <circle cx="39.8" cy="31.6" r="0.8" fill="#fff" />
      <path d="M21 26.5c1.4-1.2 3.4-1.4 5-.6M38 25.9c1.6-.8 3.6-.6 5 .6" stroke={face.hair} strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <ellipse cx="20.5" cy="38" rx="3.6" ry="2.2" fill="#ff9d9d" opacity="0.75" />
      <ellipse cx="43.5" cy="38" rx="3.6" ry="2.2" fill="#ff9d9d" opacity="0.75" />
      <path d="M32 34.5c-.7 1.4-.5 2.4.6 3" stroke="#c97b5a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M26.5 40.5c1.8 2.6 9.2 2.6 11 0" stroke="#8a4b3a" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const STORE_KEY = 'family-school-organizer-v2';

function loadLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && saved.children && saved.notices && saved.ecaItems) return saved;
  } catch { /* first visit */ }
  return sampleData();
}

export default function App() {
  const [children, setChildren] = useState(() => loadLocal().children);
  const [notices, setNotices] = useState(() => loadLocal().notices);
  const [ecaItems, setEcaItems] = useState(() => loadLocal().ecaItems || []);
  const [search, setSearch] = useState('');
  const [childFilter, setChildFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [message, setMessage] = useState('');
  const [burstId, setBurstId] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('fso-token') || '');
  const [apiOnline, setApiOnline] = useState(false);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [childForm, setChildForm] = useState({ name: '', grade: '', teacher: '', color: CHILD_COLORS[0] });
  const [noticeForm, setNoticeForm] = useState({
    title: '', childId: '', category: 'homework', deadline: dateKey(new Date()), action: '', detail: ''
  });

  useEffect(() => {
    fetch('/api/health').then((r) => setApiOnline(r.ok)).catch(() => setApiOnline(false));
  }, []);

  useEffect(() => {
    if (!token) localStorage.setItem(STORE_KEY, JSON.stringify({ children, notices, ecaItems }));
  }, [children, notices, ecaItems, token]);

  useEffect(() => {
    if (!noticeForm.childId && children.length) {
      setNoticeForm((f) => ({ ...f, childId: children[0].id }));
    }
  }, [children, noticeForm.childId]);

  async function api(path, options = {}) {
    const res = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  }

  async function loadFromApi(tok) {
    const headers = { Authorization: `Bearer ${tok}` };
    const [c, n, e] = await Promise.all([
      fetch('/api/children', { headers }).then((r) => r.json()),
      fetch('/api/notices', { headers }).then((r) => r.json()),
      fetch('/api/eca', { headers }).then((r) => r.json())
    ]);
    setChildren(c.children || []);
    setNotices(n.notices || []);
    setEcaItems(e.ecaItems || []);
  }

  async function handleAuth(mode) {
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not log in.');
      setToken(data.token);
      localStorage.setItem('fso-token', data.token);
      await loadFromApi(data.token);
      setMessage(`Welcome, ${data.user.name}. Your family data now syncs with the server.`);
    } catch (err) {
      setMessage(err.message);
    }
  }

  function logout() {
    setToken('');
    localStorage.removeItem('fso-token');
    const local = loadLocal();
    setChildren(local.children);
    setNotices(local.notices);
    setEcaItems(local.ecaItems || []);
    setMessage('Logged out. Showing the sample family on this device.');
  }

  async function addChild(event) {
    event.preventDefault();
    if (!childForm.name.trim()) { setMessage('Give the child a name.'); return; }
    const withFace = { ...childForm, avatar: children.length % 4 };
    if (token) {
      const { child } = await api('/api/children', { method: 'POST', body: JSON.stringify(withFace) });
      setChildren((list) => [...list, child]);
    } else {
      setChildren((list) => [...list, { ...withFace, id: `child-${Date.now()}` }]);
    }
    setChildForm({ name: '', grade: '', teacher: '', color: CHILD_COLORS[children.length % CHILD_COLORS.length] });
    setMessage(`${childForm.name} added.`);
  }

  async function addNotice(event) {
    event.preventDefault();
    const errors = validateNotice(noticeForm);
    if (errors.length) { setMessage(errors.join(' ')); return; }
    if (token) {
      const { notice } = await api('/api/notices', { method: 'POST', body: JSON.stringify(noticeForm) });
      setNotices((list) => [...list, notice]);
    } else {
      setNotices((list) => [...list, {
        ...noticeForm, id: `notice-${Date.now()}`, done: false, starred: false, snoozedUntil: null
      }]);
    }
    setNoticeForm((f) => ({ ...f, title: '', action: '', detail: '' }));
    setMessage('Notice added to the board.');
  }

  async function patchNotice(notice, patch) {
    setNotices((list) => list.map((n) => (n.id === notice.id ? { ...n, ...patch } : n)));
    if (token) {
      try { await api(`/api/notices/${notice.id}`, { method: 'PATCH', body: JSON.stringify(patch) }); }
      catch { setMessage('Saved on screen, but the server did not answer.'); }
    }
  }

  function toggleDone(notice) {
    if (!notice.done) {
      setBurstId(notice.id);
      setTimeout(() => setBurstId(null), 900);
      setMessage(`Done: ${notice.title}. Nice one.`);
    }
    patchNotice(notice, { done: !notice.done });
  }

  async function deleteNotice(notice) {
    setNotices((list) => list.filter((n) => n.id !== notice.id));
    if (token) { try { await api(`/api/notices/${notice.id}`, { method: 'DELETE' }); } catch { /* screen already updated */ } }
  }

  const [ecaForm, setEcaForm] = useState({ activity: '', childId: '', days: '', gear: '' });
  useEffect(() => {
    if (!ecaForm.childId && children.length) setEcaForm((f) => ({ ...f, childId: children[0].id }));
  }, [children, ecaForm.childId]);

  async function addEca(event) {
    event.preventDefault();
    const errors = validateEcaItem(ecaForm);
    if (errors.length) { setMessage(errors.join(' ')); return; }
    if (token) {
      const { item } = await api('/api/eca', { method: 'POST', body: JSON.stringify(ecaForm) });
      setEcaItems((list) => [...list, item]);
    } else {
      setEcaItems((list) => [...list, { ...ecaForm, id: `eca-${Date.now()}`, checked: false }]);
    }
    setEcaForm((f) => ({ ...f, activity: '', days: '', gear: '' }));
    setMessage('Activity added to the ECA checklist.');
  }

  async function patchEca(item, patch) {
    setEcaItems((list) => list.map((e) => (e.id === item.id ? { ...e, ...patch } : e)));
    if (token) {
      try { await api(`/api/eca/${item.id}`, { method: 'PATCH', body: JSON.stringify(patch) }); }
      catch { setMessage('Saved on screen, but the server did not answer.'); }
    }
  }

  async function deleteEca(item) {
    setEcaItems((list) => list.filter((e) => e.id !== item.id));
    if (token) { try { await api(`/api/eca/${item.id}`, { method: 'DELETE' }); } catch { /* screen updated */ } }
  }

  const today = new Date();
  const visible = useMemo(
    () => filterNotices(notices, { search, childId: childFilter, category: categoryFilter, status: statusFilter }),
    [notices, search, childFilter, categoryFilter, statusFilter]
  );
  const grouped = useMemo(() => buckets(visible, today), [visible]);
  const strip = useMemo(() => weekStrip(notices, today), [notices]);
  const childById = useMemo(() => Object.fromEntries(children.map((c) => [c.id, c])), [children]);

  const weekNotices = notices.filter((n) => {
    const monday = strip[0].key;
    const sunday = strip[6].key;
    return n.deadline >= monday && n.deadline <= sunday;
  });
  const weekDone = weekNotices.filter((n) => n.done).length;
  const weekPct = weekNotices.length ? Math.round((weekDone / weekNotices.length) * 100) : 0;
  const ring = 2 * Math.PI * 34;

  function urgency(notice) {
    if (notice.done) return 'is-done';
    if (isOverdue(notice, today)) return 'is-overdue';
    if (notice.deadline === dateKey(today)) return 'is-today';
    return 'is-week';
  }

  function NoticeCard({ notice, index }) {
    const child = childById[notice.childId];
    return (
      <article
        className={`notice-card ${urgency(notice)}`}
        style={{ '--child': child?.color || '#ff7a59', animationDelay: `${index * 60}ms` }}
      >
        <div className="notice-main">
          <button
            className={`check ${notice.done ? 'checked' : ''}`}
            onClick={() => toggleDone(notice)}
            aria-label={notice.done ? `Mark ${notice.title} not done` : `Mark ${notice.title} done`}
          >
            {notice.done ? '✓' : ''}
            {burstId === notice.id && (
              <span className="burst" aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--a': `${i * 45}deg` }} />)}
              </span>
            )}
          </button>
          <div className="notice-text">
            <h4><span className="strike">{notice.title}</span></h4>
            <p className="notice-meta">
              <KidFace child={child} size={30} />
              <span className="child-tag">{child?.name || 'Child'}</span>
              <span className="cat-tag">{notice.category}</span>
              <span className="deadline">
                {isOverdue(notice, today) && !notice.done ? 'Overdue · ' : ''}
                {notice.deadline === dateKey(today) && !notice.done ? 'Today · ' : ''}
                {notice.deadline}
              </span>
            </p>
            {notice.detail && <p className="notice-detail">{notice.detail}</p>}
            {notice.action && <p className="notice-action">Action: {notice.action}</p>}
            {CATEGORY_CTA[notice.category] && (
              <button
                className={notice.signedUp ? 'cta-btn signed' : 'cta-btn'}
                aria-pressed={Boolean(notice.signedUp)}
                onClick={() => {
                  patchNotice(notice, { signedUp: !notice.signedUp });
                  setMessage(notice.signedUp
                    ? `Undone: ${notice.title}.`
                    : `${CATEGORY_CTA[notice.category].doneLabel}: ${notice.title}. Thank you!`);
                }}>
                {notice.signedUp ? `✓ ${CATEGORY_CTA[notice.category].doneLabel}` : CATEGORY_CTA[notice.category].label}
              </button>
            )}
          </div>
        </div>
        <div className="notice-actions">
          <button className={notice.starred ? 'icon-btn starred' : 'icon-btn'}
            onClick={() => patchNotice(notice, { starred: !notice.starred })}
            aria-label={notice.starred ? 'Unstar' : 'Star as important'}>★</button>
          {!notice.done && (
            <button className="icon-btn" title="Snooze to tomorrow"
              onClick={() => { patchNotice(notice, { snoozedUntil: dateKey(addDays(today, 1)) }); setMessage('Snoozed to tomorrow.'); }}
              aria-label="Snooze to tomorrow">💤</button>
          )}
          <button className="icon-btn" onClick={() => deleteNotice(notice)} aria-label={`Delete ${notice.title}`}>✕</button>
        </div>
      </article>
    );
  }

  function Bucket({ title, hint, items, empty }) {
    return (
      <section className="bucket">
        <header className="bucket-head">
          <h3>{title} <span className="count">{items.length}</span></h3>
          <p>{hint}</p>
        </header>
        {items.length === 0 ? (
          <div className="empty-state" role="status">
            <div className="css-backpack" aria-hidden="true"><i /><i /><i /></div>
            <p>{empty}</p>
          </div>
        ) : items.map((n, i) => <NoticeCard key={n.id} notice={n} index={i} />)}
      </section>
    );
  }

  return (
    <div className="page no-print-wrap">
      <header className="hero no-print">
        <div className="hero-art" aria-hidden="true">
          <div className="css-calendar"><span /><span /><span /><span /><span /><span /></div>
          <div className="css-backpack big"><i /><i /><i /></div>
        </div>
        <p className="eyebrow">School notices, sorted</p>
        <h1>Family School Organizer</h1>
        <p className="subtitle">
          Every notice by child, action needed and deadline. No more digging
          through the backpack at 9pm.
        </p>
        <p className="mode-note">
          {token
            ? 'Logged in: your data syncs with the server and MongoDB.'
            : apiOnline
              ? 'Demo mode with a sample family. Log in below to sync your own data.'
              : 'Standalone demo: sample family, saved on this device. Accounts need the backend running.'}
        </p>
      </header>

      {message && <p className="alert no-print" role="status">{message}</p>}

      <section className="panel week-panel no-print" aria-label="This week">
        <div className="progress-wrap">
          <svg className="progress-ring" viewBox="0 0 84 84" role="img"
            aria-label={`Week completion ${weekPct} percent`}>
            <circle className="ring-track" cx="42" cy="42" r="34" />
            <circle className="ring-value" cx="42" cy="42" r="34"
              strokeDasharray={ring} strokeDashoffset={ring - (ring * weekPct) / 100} />
            <text x="42" y="47" textAnchor="middle">{weekPct}%</text>
          </svg>
          <div>
            <h2>This week</h2>
            <p>{weekDone} of {weekNotices.length} notices done. Keep going.</p>
            <div className="progress-bar" aria-hidden="true">
              <span style={{ width: `${weekPct}%` }} />
            </div>
          </div>
        </div>
        <div className="week-strip">
          {strip.map((day) => (
            <div key={day.key} className={day.isToday ? 'day today' : 'day'}>
              <span className="day-label">{day.label}</span>
              <span className="day-number">{day.dayNumber}</span>
              <span className="dots">
                {day.notices.slice(0, 4).map((n) => (
                  <i key={n.id} style={{ background: childById[n.childId]?.color || '#ff7a59' }} />
                ))}
              </span>
            </div>
          ))}
        </div>
        <div className="children-row">
          {children.map((child) => (
            <span key={child.id} className="child-chip" style={{ '--child': child.color }}>
              <KidFace child={child} size={38} />
              {child.name}{child.grade ? ` · ${child.grade}` : ''}{child.teacher ? ` · ${child.teacher}` : ''}
            </span>
          ))}
        </div>
      </section>

      <section className="panel filters no-print" aria-label="Search and filter">
        <input type="search" placeholder="Search notices…" value={search}
          onChange={(e) => setSearch(e.target.value)} aria-label="Search notices" />
        <select value={childFilter} onChange={(e) => setChildFilter(e.target.value)} aria-label="Filter by child">
          <option value="all">All children</option>
          {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="done">Done</option>
          <option value="starred">Starred</option>
        </select>
        <button className="ghost-btn" onClick={() => window.print()}>Print week checklist</button>
      </section>


      <section className="panel help-panel no-print" aria-label="Volunteer, donations and lunch bunch">
        <h2>Ways to help &amp; join in</h2>
        <p className="panel-hint">Volunteer options, donation asks and Lunch Bunch sign-ups, with one-tap actions.</p>
        <div className="help-grid">
          {HELP_CATEGORIES.map((cat) => {
            const items = notices.filter((n) => n.category === cat && !n.done)
              .sort((a, b) => a.deadline.localeCompare(b.deadline));
            const titles = { volunteer: '🙋 Volunteer options', donations: '🎁 Donations', 'lunch bunch': '🥪 Lunch Bunch' };
            return (
              <div key={cat} className={`help-col help-${cat.replace(' ', '-')}`}>
                <h3>{titles[cat]} <span className="count">{items.length}</span></h3>
                {items.length === 0
                  ? <p className="help-empty">Nothing open right now.</p>
                  : items.map((n, i) => <NoticeCard key={n.id} notice={n} index={i} />)}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel eca-panel no-print" aria-label="ECA checklist">
        <h2>ECA checklist</h2>
        <p className="panel-hint">Extracurricular activities by child. Tick each one when the gear is packed.</p>
        <div className="eca-grid">
          {children.map((child) => {
            const items = ecaItems.filter((e) => e.childId === child.id);
            const packed = items.filter((e) => e.checked).length;
            return (
              <div key={child.id} className="eca-child" style={{ '--child': child.color }}>
                <header>
                  <KidFace child={child} size={46} />
                  <div>
                    <h3>{child.name}</h3>
                    <p>{packed} of {items.length} packed</p>
                  </div>
                </header>
                {items.length === 0
                  ? <p className="help-empty">No activities yet.</p>
                  : items.map((item) => (
                    <div key={item.id} className={item.checked ? 'eca-row checked' : 'eca-row'}>
                      <label className="eca-check">
                        <input type="checkbox" checked={Boolean(item.checked)}
                          onChange={() => patchEca(item, { checked: !item.checked })}
                          aria-label={`Mark ${item.activity} gear packed for ${child.name}`} />
                        <span>
                          <strong>{item.activity}</strong>
                          {item.days ? <small>{item.days}</small> : null}
                          {item.gear ? <small>Gear: {item.gear}</small> : null}
                        </span>
                      </label>
                      <button className="icon-btn" onClick={() => deleteEca(item)}
                        aria-label={`Remove ${item.activity}`}>✕</button>
                    </div>
                  ))}
              </div>
            );
          })}
        </div>
        <form className="eca-form" onSubmit={addEca}>
          <h3>Add an activity</h3>
          <div className="eca-form-row">
            <label>Activity<input value={ecaForm.activity} required
              onChange={(e) => setEcaForm({ ...ecaForm, activity: e.target.value })}
              placeholder="e.g. Robotics club" /></label>
            <label>Child
              <select value={ecaForm.childId}
                onChange={(e) => setEcaForm({ ...ecaForm, childId: e.target.value })}>
                {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label>Days<input value={ecaForm.days}
              onChange={(e) => setEcaForm({ ...ecaForm, days: e.target.value })} placeholder="Tue & Thu" /></label>
            <label>Gear needed<input value={ecaForm.gear}
              onChange={(e) => setEcaForm({ ...ecaForm, gear: e.target.value })} placeholder="Water bottle" /></label>
            <button className="primary" type="submit">Add activity</button>
          </div>
        </form>
      </section>

      <main className="buckets no-print">
        <Bucket title="Due today" hint="Today and anything overdue, starred first."
          items={grouped.dueToday} empty="Nothing due today. Backpack is calm." />
        <Bucket title="This week" hint="Coming up before Sunday."
          items={grouped.thisWeek} empty="Nothing else this week." />
        <Bucket title="Needs action" hint="Sign, pay, pack, buy. Your move, parent."
          items={grouped.needsAction} empty="No actions waiting on you." />
        <Bucket title="Done" hint="Checked off. Well done."
          items={grouped.done} empty="Nothing checked off yet." />
      </main>

      <section className="panel forms no-print">
        <form onSubmit={addNotice}>
          <h2>Add a notice</h2>
          <label>Title<input value={noticeForm.title} required
            onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
            placeholder="e.g. Book fair money" /></label>
          <label>Child
            <select value={noticeForm.childId}
              onChange={(e) => setNoticeForm({ ...noticeForm, childId: e.target.value })}>
              {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Category
            <select value={noticeForm.category}
              onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Deadline<input type="date" value={noticeForm.deadline} required
            onChange={(e) => setNoticeForm({ ...noticeForm, deadline: e.target.value })} /></label>
          <label>Detail (slot, amount/item, lunch note)<input value={noticeForm.detail}
            onChange={(e) => setNoticeForm({ ...noticeForm, detail: e.target.value })}
            placeholder="e.g. Friday 9:00 AM slot, or 2 canned goods" /></label>
          <label>Action needed<input value={noticeForm.action}
            onChange={(e) => setNoticeForm({ ...noticeForm, action: e.target.value })}
            placeholder="e.g. Sign and return" /></label>
          <button className="primary" type="submit">Add notice</button>
        </form>

        <form onSubmit={addChild}>
          <h2>Add a child</h2>
          <label>Name<input value={childForm.name} required
            onChange={(e) => setChildForm({ ...childForm, name: e.target.value })} placeholder="e.g. Sam" /></label>
          <label>Grade<input value={childForm.grade}
            onChange={(e) => setChildForm({ ...childForm, grade: e.target.value })} placeholder="Grade 2" /></label>
          <label>Teacher<input value={childForm.teacher}
            onChange={(e) => setChildForm({ ...childForm, teacher: e.target.value })} placeholder="Ms. Rivera" /></label>
          <label>Colour tag
            <span className="swatches">
              {CHILD_COLORS.map((color) => (
                <button type="button" key={color} aria-label={`Colour ${color}`}
                  className={childForm.color === color ? 'swatch selected' : 'swatch'}
                  style={{ background: color }}
                  onClick={() => setChildForm({ ...childForm, color })} />
              ))}
            </span>
          </label>
          <button className="primary" type="submit">Add child</button>
        </form>

        <div className="account">
          <h2>Account</h2>
          {token ? (
            <>
              <p>Logged in. Children and notices sync with the server.</p>
              <button className="ghost-btn" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <p>{apiOnline
                ? 'Create an account to save your real family data in MongoDB.'
                : 'Accounts need the backend running (npm run dev). The demo above works without one.'}</p>
              <label>Name<input value={authForm.name}
                onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} /></label>
              <label>Email<input type="email" value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} /></label>
              <label>Password<input type="password" value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} /></label>
              <div className="row">
                <button className="primary" disabled={!apiOnline} onClick={() => handleAuth('register')}>Register</button>
                <button className="ghost-btn" disabled={!apiOnline} onClick={() => handleAuth('login')}>Log in</button>
              </div>
            </>
          )}
        </div>
      </section>

      <footer className="site-footer no-print">
        <p>Built with React, Node/Express and MongoDB. Sample family is fictional.</p>
      </footer>

      {/* Print-only weekly checklist for the fridge */}
      <section className="print-area" aria-hidden="true">
        <h1>School Week Checklist</h1>
        <p className="print-sub">{strip[0].key} to {strip[6].key} · {weekPct}% done</p>
        {children.map((child) => (
          <div key={child.id} className="print-child" style={{ '--child': child.color }}>
            <h2><KidFace child={child} size={40} /> {child.name}{child.grade ? ` · ${child.grade}` : ''}</h2>
            <ul>
              {weekNotices.filter((n) => n.childId === child.id).length === 0
                ? <li className="print-empty">Nothing due this week.</li>
                : weekNotices.filter((n) => n.childId === child.id)
                    .sort((a, b) => a.deadline.localeCompare(b.deadline))
                    .map((n) => (
                      <li key={n.id} className={n.done ? 'print-done' : ''}>
                        <span className="print-box">{n.done ? '✓' : ''}</span>
                        <strong>{n.title}</strong> · {n.category} · due {n.deadline}
                        {n.action ? ` · ${n.action}` : ''}
                      </li>
                    ))}
            </ul>
            {ecaItems.filter((e) => e.childId === child.id).length > 0 && (
              <>
                <h3 className="print-eca-title">ECA checklist</h3>
                <ul>
                  {ecaItems.filter((e) => e.childId === child.id).map((e) => (
                    <li key={e.id} className={e.checked ? 'print-done' : ''}>
                      <span className="print-box">{e.checked ? '✓' : ''}</span>
                      <strong>{e.activity}</strong>{e.days ? ` · ${e.days}` : ''}{e.gear ? ` · Gear: ${e.gear}` : ''}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
