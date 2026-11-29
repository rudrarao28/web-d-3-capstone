import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth, useLoad } from '../context/AuthContext';

const Msg = ({ e }) => (e ? <p className="err">{e}</p> : null);
const Empty = ({ t }) => <div className="empty">{t}</div>;
const Load = ({ d, e }) => (e ? <p className="err">{e}</p> : !d ? <p className="muted">Loading…</p> : null);
const Badge = ({ t }) => <span className={'badge ' + String(t).replace(/\s/g, '')}>{t}</span>;
const STEPS = ['Received', 'In Service', 'Ready', 'Delivered'];
const ORDER = ['Not Started', ...STEPS];
const Progress = ({ s }) => (<div className="steps">{STEPS.map((x) => <div key={x} className={ORDER.indexOf(x) <= ORDER.indexOf(s) ? 'on' : ''}>{x}</div>)}</div>);
const field = (o, set) => (k, type = 'text', props = {}) => <input key={k} placeholder={k} type={type} value={o[k] ?? ''} onChange={(e) => set({ ...o, [k]: e.target.value })} {...props} />;

// ---------- public
export const Home = () => (<div className="hero"><h1>Book your vehicle service in minutes</h1><p>Find garages, pick a slot, and track your service live.</p>
  <Link className="btn" to="/garages">Find a garage</Link> <Link className="btn ghost" to="/register">Get started</Link></div>);
export const About = () => (<div className="card"><h2>About GarageGo</h2><p>GarageGo connects vehicle owners with garages: book slots, follow each stage of the service, and get live notifications. Garage managers handle bookings, job cards and revenue reports.</p></div>);
export function Garages() {
  const { data, err } = useLoad('/garages'); const { user } = useAuth();
  if (!data) return <Load d={data} e={err} />;
  return (<div><h2>Garages & Services</h2>{!data.garages.length && <Empty t="No garages yet." />}
    <div className="grid">{data.garages.map((g) => (<div className="card" key={g._id}><h3>{g.name}</h3>
      <p className="muted">📍 {g.location || '—'} · ☎ {g.contact || '—'}<br />🕒 {g.openTime}–{g.closeTime} · Manager: {g.manager?.name}</p>
      {g.services.map((s) => <div key={s._id} className="row"><span>{s.name}</span><b>₹{s.price}</b></div>)}
      {user?.role === 'owner' && <Link className="btn" to={'/book?garage=' + g._id}>Book</Link>}</div>))}</div></div>);
}
export function Login() {
  const [f, setF] = useState({ email: '', password: '' }); const [e, setE] = useState(''); const { login } = useAuth(); const nav = useNavigate();
  const input = field(f, setF);
  const submit = async (ev) => { ev.preventDefault(); try { login(await api('/auth/login', { method: 'POST', body: f })); nav('/dashboard'); } catch (x) { setE(x.message); } };
  return (<form className="card narrow" onSubmit={submit}><h2>Login</h2>{input('email', 'email', { required: true })}{input('password', 'password', { required: true })}<Msg e={e} /><button className="btn">Login</button></form>);
}
export function Register() {
  const [f, setF] = useState({ role: 'owner' }); const [e, setE] = useState(''); const { login } = useAuth(); const nav = useNavigate(); const input = field(f, setF);
  const submit = async (ev) => { ev.preventDefault(); try { login(await api('/auth/register', { method: 'POST', body: f })); nav('/dashboard'); } catch (x) { setE(x.message); } };
  return (<form className="card narrow" onSubmit={submit}><h2>Create account</h2>
    <select value={f.role} onChange={(x) => setF({ ...f, role: x.target.value })}><option value="owner">Vehicle Owner</option><option value="manager">Garage Manager</option></select>
    {input('name', 'text', { required: true })}{input('email', 'email', { required: true })}{input('password', 'password', { required: true, minLength: 6 })}{input('phone')}
    {f.role === 'manager' && input('garageName')}<Msg e={e} /><button className="btn">Register</button></form>);
}

// ---------- shared dashboard
export function Dashboard() {
  const { user } = useAuth(); const isA = user.role === 'admin', isM = user.role === 'manager';
  const { data, err } = useLoad(isA ? '/admin/stats' : isM ? '/reports/revenue' : '/bookings');
  if (!data) return <Load d={data} e={err} />;
  const cards = isA ? [['Users', Object.values(data.users).reduce((a, b) => a + b, 0)], ['Garages', data.garages], ['Bookings', data.bookings], ['Revenue', '₹' + data.revenue]]
    : isM ? [['Revenue', '₹' + data.totalRevenue], ['Completed', data.completedServices], ['Bookings', data.totalBookings]]
      : [['Bookings', data.bookings.length], ['Active', data.bookings.filter((b) => ['Pending', 'Confirmed'].includes(b.status)).length], ['Completed', data.bookings.filter((b) => b.serviceStatus === 'Delivered').length]];
  return (<div><h2>Welcome, {user.name}</h2><div className="grid">{cards.map(([k, v]) => <div className="card stat" key={k}><small>{k}</small><h1>{v}</h1></div>)}</div></div>);
}
export function Notifications() {
  const { notes, setNotes } = useAuth();
  return (<div><h2>Notifications</h2><button className="ghost" onClick={async () => { await api('/notifications/read-all', { method: 'PATCH' }); setNotes(notes.map((n) => ({ ...n, read: true }))); }}>Mark all read</button>
    {!notes.length && <Empty t="No notifications yet." />}{notes.map((n) => <div key={n._id} className={'card ' + (n.read ? '' : 'unread')}>{n.message}<br /><small className="muted">{new Date(n.createdAt).toLocaleString()}</small></div>)}</div>);
}
export function Profile() {
  const { user, login } = useAuth(); const [f, setF] = useState({ name: user.name, phone: user.phone || '' }); const [m, setM] = useState(''); const input = field(f, setF);
  return (<form className="card narrow" onSubmit={async (e) => { e.preventDefault(); try { const d = await api('/users/me', { method: 'PUT', body: f }); login({ token: localStorage.getItem('token'), user: d.user }); setM('Saved ✔'); } catch (x) { setM(x.message); } }}>
    <h2>Profile</h2><p className="muted">{user.email}</p>{input('name')}{input('phone')}<p>{m}</p><button className="btn">Save</button></form>);
}

// ---------- owner
export function Vehicles() {
  const { data, err, reload } = useLoad('/vehicles'); const [f, setF] = useState({ type: 'Car', fuelType: 'Petrol' }); const [e, setE] = useState(''); const input = field(f, setF);
  const sel = (k, opts) => <select value={f[k]} onChange={(x) => setF({ ...f, [k]: x.target.value })}>{opts.map((o) => <option key={o}>{o}</option>)}</select>;
  return (<div><h2>My Vehicles</h2>
    <form className="card" onSubmit={async (ev) => { ev.preventDefault(); try { await api('/vehicles', { method: 'POST', body: f }); setF({ type: 'Car', fuelType: 'Petrol' }); setE(''); reload(); } catch (x) { setE(x.message); } }}>
      <h3>Register vehicle</h3><div className="formgrid">{input('regNumber', 'text', { required: true })}{input('brand', 'text', { required: true })}{input('model', 'text', { required: true })}{input('year', 'number', { required: true })}
        {sel('type', ['Car', 'Bike', 'Scooter', 'Truck', 'Other'])}{sel('fuelType', ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'])}</div><Msg e={e} /><button className="btn">Add</button></form>
    <Load d={data} e={err} />{data && !data.vehicles.length && <Empty t="No vehicles registered." />}
    {data?.vehicles.map((v) => <div className="card row" key={v._id}><span><b>{v.regNumber}</b> · {v.brand} {v.model} ({v.year}) · {v.type}/{v.fuelType}</span>
      <button className="danger" onClick={async () => { if (confirm('Delete this vehicle?')) { try { await api('/vehicles/' + v._id, { method: 'DELETE' }); reload(); } catch (x) { alert(x.message); } } }}>Delete</button></div>)}</div>);
}
export function Book() {
  const garages = useLoad('/garages'), vehicles = useLoad('/vehicles'); const nav = useNavigate();
  const [f, setF] = useState({ garage: new URLSearchParams(location.search).get('garage') || '', vehicle: '', service: '', date: '', slot: '' }); const [slots, setSlots] = useState([]); const [e, setE] = useState('');
  const g = garages.data?.garages.find((x) => x._id === f.garage);
  const loadSlots = async (garage, date) => { if (garage && date) setSlots((await api(`/garages/${garage}/slots?date=${date}`)).slots); };
  const set = (k, v) => { const n = { ...f, [k]: v, ...(k === 'garage' ? { service: '', slot: '' } : {}), ...(k === 'date' ? { slot: '' } : {}) }; setF(n); if (k === 'garage' || k === 'date') loadSlots(n.garage, n.date); };
  if (!garages.data || !vehicles.data) return <Load d={null} e={garages.err || vehicles.err} />;
  if (!vehicles.data.vehicles.length) return <Empty t="Register a vehicle first (My Vehicles)." />;
  return (<form className="card narrow" onSubmit={async (ev) => { ev.preventDefault(); try { await api('/bookings', { method: 'POST', body: f }); nav('/bookings'); } catch (x) { setE(x.message); loadSlots(f.garage, f.date); } }}>
    <h2>Book a service</h2>
    <select required value={f.garage} onChange={(x) => set('garage', x.target.value)}><option value="">Select garage</option>{garages.data.garages.map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}</select>
    <select required value={f.vehicle} onChange={(x) => set('vehicle', x.target.value)}><option value="">Select vehicle</option>{vehicles.data.vehicles.map((x) => <option key={x._id} value={x._id}>{x.regNumber} – {x.brand} {x.model}</option>)}</select>
    <select required value={f.service} onChange={(x) => set('service', x.target.value)}><option value="">Select service</option>{g?.services.map((s) => <option key={s._id} value={s._id}>{s.name} – ₹{s.price} ({s.durationMinutes} min)</option>)}</select>
    <input required type="date" min={new Date().toISOString().slice(0, 10)} value={f.date} onChange={(x) => set('date', x.target.value)} />
    <div className="slots">{slots.map((s) => <button type="button" key={s.time} disabled={!s.available} className={f.slot === s.time ? 'sel' : 'ghost'} onClick={() => setF({ ...f, slot: s.time })}>{s.time}</button>)}</div>
    <Msg e={e} /><button className="btn" disabled={!f.slot}>Confirm booking</button></form>);
}

// ---------- bookings (all roles; live updates via socket tick)
export function Bookings() {
  const { user } = useAuth(); const { data, err, reload } = useLoad('/bookings'); const [e, setE] = useState('');
  const call = async (path, body, method = 'PATCH') => { try { await api(path, { method, body }); setE(''); reload(); } catch (x) { setE(x.message); } };
  if (!data) return <Load d={data} e={err} />;
  return (<div><h2>{user.role === 'owner' ? 'My Bookings' : 'Bookings'}</h2><Msg e={e} />{!data.bookings.length && <Empty t="No bookings yet." />}
    {data.bookings.map((b) => { const next = ORDER[ORDER.indexOf(b.serviceStatus) + 1]; return (<div className="card" key={b._id}>
      <div className="row"><b>{b.bookingId}</b><span><Badge t={b.status} /> <Badge t={b.serviceStatus} /></span></div>
      <p>{b.service?.name} · {b.vehicle?.regNumber} ({b.vehicle?.brand} {b.vehicle?.model})<br />{b.garage?.name} · {b.date} {b.slot} · ₹{b.amount} · {b.paymentStatus}{user.role !== 'owner' && ` · Owner: ${b.owner?.name}`}</p>
      {b.status === 'Confirmed' && <Progress s={b.serviceStatus} />}
      {user.role === 'owner' && b.serviceStatus === 'Not Started' && ['Pending', 'Confirmed'].includes(b.status) && <button className="danger" onClick={() => confirm('Cancel booking?') && call(`/bookings/${b._id}/status`, { status: 'Cancelled' })}>Cancel</button>}
      {user.role === 'manager' && b.status === 'Pending' && <><button className="btn" onClick={() => call(`/bookings/${b._id}/status`, { status: 'Confirmed' })}>Accept</button> <button className="danger" onClick={() => call(`/bookings/${b._id}/status`, { status: 'Rejected' })}>Reject</button></>}
      {user.role === 'manager' && b.status === 'Confirmed' && next && <button className="btn" onClick={() => call(`/bookings/${b._id}/service-status`, { serviceStatus: next })}>Mark {next}</button>}
      {user.role === 'manager' && b.status === 'Confirmed' && <JobCard b={b} save={(body) => call(`/bookings/${b._id}/jobcard`, body, 'PUT')} />}
    </div>); })}</div>);
}
function JobCard({ b, save }) {
  const [n, setN] = useState(b.jobCard?.notes || ''); const [c, setC] = useState(b.jobCard?.estimatedCost ?? '');
  return (<div className="jobcard"><small className="muted">Job card</small><input placeholder="Notes" value={n} onChange={(x) => setN(x.target.value)} />
    <input placeholder="Estimated cost" type="number" value={c} onChange={(x) => setC(x.target.value)} /><button className="ghost" onClick={() => save({ notes: n, estimatedCost: c === '' ? undefined : +c })}>Save job card</button></div>);
}

// ---------- manager
export function GarageProfile() {
  const { data, err } = useLoad('/garage/mine'); const [f, setF] = useState(null); const [m, setM] = useState('');
  if (!data) return <Load d={data} e={err} />; const v = f || data.garage; const input = field(v, setF);
  return (<form className="card narrow" onSubmit={async (e) => { e.preventDefault(); try { await api('/garage/mine', { method: 'PUT', body: v }); setM('Saved ✔'); } catch (x) { setM(x.message); } }}>
    <h2>Garage Profile</h2>{input('name')}{input('location')}{input('contact')}{input('openTime', 'time')}{input('closeTime', 'time')}{input('slotMinutes', 'number', { min: 15 })}<p>{m}</p><button className="btn">Save</button></form>);
}
export function Services() {
  const { data, err, reload } = useLoad('/services/mine'); const [f, setF] = useState({}); const [e, setE] = useState(''); const input = field(f, setF);
  const call = async (p, method, body) => { try { await api(p, { method, body }); setE(''); reload(); } catch (x) { setE(x.message); } };
  return (<div><h2>Manage Services</h2><form className="card" onSubmit={(ev) => { ev.preventDefault(); call('/services', 'POST', f); setF({}); }}><h3>Add service</h3>
    <div className="formgrid">{input('name', 'text', { required: true })}{input('description')}{input('price', 'number', { required: true, min: 0 })}{input('durationMinutes', 'number', { required: true, min: 15 })}</div><Msg e={e} /><button className="btn">Add service</button></form>
    <Load d={data} e={err} />{data && !data.services.length && <Empty t="No services yet." />}
    {data?.services.map((s) => <div className="card row" key={s._id}><span><b>{s.name}</b> · ₹{s.price} · {s.durationMinutes} min · <Badge t={s.available ? 'Available' : 'Hidden'} /></span>
      <span><button className="ghost" onClick={() => call('/services/' + s._id, 'PUT', { ...s, available: !s.available })}>{s.available ? 'Hide' : 'Show'}</button> <button className="danger" onClick={() => confirm('Delete service?') && call('/services/' + s._id, 'DELETE')}>Delete</button></span></div>)}</div>);
}
const Bars = ({ rows, label, val }) => { const max = Math.max(1, ...rows.map(val)); return rows.map((r, i) => (<div className="bar" key={i}><span>{label(r)}</span><div><i style={{ width: (val(r) / max) * 100 + '%' }} /></div><b>{val(r)}</b></div>)); };
export function Revenue() {
  const { data, err } = useLoad('/reports/revenue'); if (!data) return <Load d={data} e={err} />;
  return (<div><h2>Revenue Reports</h2><div className="grid">{[['Total revenue', '₹' + data.totalRevenue], ['Completed services', data.completedServices], ['Total bookings', data.totalBookings]].map(([k, v]) => <div className="card stat" key={k}><small>{k}</small><h1>{v}</h1></div>)}</div>
    <div className="card"><h3>Service-wise revenue (₹)</h3>{data.serviceWise.length ? <Bars rows={data.serviceWise} label={(r) => r.name} val={(r) => r.revenue} /> : <Empty t="No paid services yet." />}</div>
    <div className="card"><h3>Most popular services (count)</h3>{data.popular.length ? <Bars rows={data.popular} label={(r) => r.name} val={(r) => r.count} /> : <Empty t="No data." />}</div>
    <div className="card"><h3>Monthly revenue (₹)</h3>{data.monthly.length ? <Bars rows={data.monthly} label={(r) => r._id} val={(r) => r.revenue} /> : <Empty t="No data." />}</div></div>);
}

// ---------- admin
export function Users() {
  const { data, err, reload } = useLoad('/admin/users'); if (!data) return <Load d={data} e={err} />;
  return (<div><h2>Users</h2>{data.users.map((u) => <div className="card row" key={u._id}><span><b>{u.name}</b> · {u.email} · <Badge t={u.role} /> <Badge t={u.isActive ? 'Active' : 'Inactive'} /></span>
    {u.role !== 'admin' && <button className="ghost" onClick={async () => { await api(`/admin/users/${u._id}/toggle`, { method: 'PATCH' }); reload(); }}>{u.isActive ? 'Deactivate' : 'Activate'}</button>}</div>)}</div>);
}
export function AdminGarages() {
  const { data, err, reload } = useLoad('/admin/garages'); if (!data) return <Load d={data} e={err} />;
  return (<div><h2>Garages</h2>{data.garages.map((g) => <div className="card row" key={g._id}><span><b>{g.name}</b> · {g.location} · Manager: {g.manager?.name} · <Badge t={g.isActive ? 'Active' : 'Inactive'} /></span>
    <button className="ghost" onClick={async () => { await api(`/admin/garages/${g._id}/toggle`, { method: 'PATCH' }); reload(); }}>{g.isActive ? 'Deactivate' : 'Activate'}</button></div>)}</div>);
}
