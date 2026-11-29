import { Routes, Route, Navigate, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import * as P from './pages/pages';
const NAV = {
  owner: [['/dashboard', 'Overview'], ['/vehicles', 'My Vehicles'], ['/garages', 'Browse Garages'], ['/book', 'Book Service'], ['/bookings', 'My Bookings'], ['/notifications', 'Notifications'], ['/profile', 'Profile']],
  manager: [['/dashboard', 'Overview'], ['/garage', 'Garage Profile'], ['/services', 'Manage Services'], ['/bookings', 'Bookings & Job Cards'], ['/revenue', 'Revenue Reports'], ['/notifications', 'Notifications'], ['/profile', 'Profile']],
  admin: [['/dashboard', 'Platform Stats'], ['/users', 'Manage Users'], ['/admin-garages', 'Manage Garages'], ['/bookings', 'All Bookings']],
};
function Shell({ children }) {
  const { user, logout, notes, toast } = useAuth(); const nav = useNavigate();
  return (<div className="shell">
    <aside><h2>🚗 GarageGo</h2><small>{user.role.toUpperCase()}</small>
      {NAV[user.role].map(([to, label]) => <NavLink key={to} to={to}>{label}{label === 'Notifications' && notes.some((n) => !n.read) ? ' 🔴' : ''}</NavLink>)}
      <button className="ghost" onClick={() => { logout(); nav('/'); }}>Logout</button></aside>
    <main>{children}</main>{toast && <div className="toast">{toast}</div>}</div>);
}
const Guard = ({ children }) => { const { user } = useAuth(); return user ? <Shell>{children}</Shell> : <Navigate to="/login" />; };
function Public({ children }) {
  const { user } = useAuth();
  return (<div><nav className="top"><Link to="/"><b>🚗 GarageGo</b></Link><span><Link to="/garages">Garages</Link><Link to="/about">About</Link>
    {user ? <Link to="/dashboard">Dashboard</Link> : <><Link to="/login">Login</Link><Link to="/register">Register</Link></>}</span></nav><div className="pub">{children}</div></div>);
}
export default function App() {
  const { user } = useAuth(); const g = (el) => <Guard>{el}</Guard>;
  return (<Routes>
    <Route path="/" element={<Public><P.Home /></Public>} />
    <Route path="/about" element={<Public><P.About /></Public>} />
    <Route path="/garages" element={user ? g(<P.Garages />) : <Public><P.Garages /></Public>} />
    <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Public><P.Login /></Public>} />
    <Route path="/register" element={user ? <Navigate to="/dashboard" /> : <Public><P.Register /></Public>} />
    <Route path="/dashboard" element={g(<P.Dashboard />)} />
    <Route path="/vehicles" element={g(<P.Vehicles />)} />
    <Route path="/book" element={g(<P.Book />)} />
    <Route path="/bookings" element={g(<P.Bookings />)} />
    <Route path="/notifications" element={g(<P.Notifications />)} />
    <Route path="/profile" element={g(<P.Profile />)} />
    <Route path="/garage" element={g(<P.GarageProfile />)} />
    <Route path="/services" element={g(<P.Services />)} />
    <Route path="/revenue" element={g(<P.Revenue />)} />
    <Route path="/users" element={g(<P.Users />)} />
    <Route path="/admin-garages" element={g(<P.AdminGarages />)} />
    <Route path="*" element={<Navigate to="/" />} />
  </Routes>);
}
