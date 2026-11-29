export const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';
let refreshing = null; // single shared refresh call if many requests fail at once

const send = (path, { method = 'GET', body } = {}) => {
  const token = localStorage.getItem('token');
  return fetch(API + '/api' + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: body && JSON.stringify(body),
  });
};
async function doRefresh() {
  const r = await fetch(API + '/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: localStorage.getItem('refreshToken') }) });
  if (!r.ok) throw new Error('Session expired');
  const d = await r.json();
  localStorage.setItem('token', d.token); localStorage.setItem('refreshToken', d.refreshToken);
}
export async function api(path, opts = {}) {
  let r = await send(path, opts);
  if (r.status === 401 && localStorage.getItem('refreshToken') && !path.startsWith('/auth/')) {
    try { refreshing = refreshing || doRefresh().finally(() => (refreshing = null)); await refreshing; r = await send(path, opts); }
    catch { localStorage.clear(); location.href = '/login'; throw new Error('Session expired'); }
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || 'Request failed');
  return d;
}
