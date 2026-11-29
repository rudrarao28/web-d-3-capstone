import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, API } from '../services/api';
const Ctx = createContext();
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [notes, setNotes] = useState([]);
  const [tick, setTick] = useState(0); // bumps on live booking updates
  const [toast, setToast] = useState('');
  const login = (d) => { localStorage.setItem('token', d.token); if (d.refreshToken) localStorage.setItem('refreshToken', d.refreshToken); localStorage.setItem('user', JSON.stringify(d.user)); setUser(d.user); };
  const logout = () => {
    const rt = localStorage.getItem('refreshToken');
    if (rt) fetch(API + '/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) }).catch(() => {});
    localStorage.clear(); setUser(null); setNotes([]); };
  useEffect(() => {
    if (!user) return;
    api('/notifications').then((d) => setNotes(d.notifications)).catch(() => logout());
    const s = io(API, { auth: (cb) => cb({ token: localStorage.getItem('token') }) });
    s.on('notification', (n) => { setNotes((p) => [n, ...p]); setToast(n.message); setTimeout(() => setToast(''), 4000); });
    s.on('booking:update', () => setTick((t) => t + 1));
    return () => s.disconnect();
  }, [user?.id]);
  return <Ctx.Provider value={{ user, login, logout, notes, setNotes, tick, toast }}>{children}</Ctx.Provider>;
}
export function useLoad(path) {
  const { tick } = useAuth(); const [data, setData] = useState(null); const [err, setErr] = useState(''); const [n, setN] = useState(0);
  useEffect(() => { api(path).then(setData).catch((e) => setErr(e.message)); }, [path, tick, n]);
  return { data, err, reload: () => setN((x) => x + 1) };
}
