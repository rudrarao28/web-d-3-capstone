const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Garage = require('../models/Garage');

const refreshSecret = () => process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh';
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const signAccess = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '15m' });
const signRefresh = (id) => jwt.sign({ id, jti: crypto.randomUUID() }, refreshSecret(), { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role });

// Issues a new access + refresh pair; only a hash of the refresh token is stored (rotation: old one removed)
const issue = async (user, res, status = 200, oldHash) => {
  const refreshToken = signRefresh(user._id);
  user.refreshTokens = [...(user.refreshTokens || []).filter((h) => h !== oldHash), hash(refreshToken)].slice(-5);
  await user.save({ validateBeforeSave: false });
  res.status(status).json({ token: signAccess(user._id), refreshToken, user: publicUser(user) });
};

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone, role, garageName } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required' });
    if (!['owner', 'manager'].includes(role || 'owner'))
      return res.status(400).json({ message: 'Role must be owner or manager' }); // admins are seeded only
    const user = await User.create({ name, email, password, phone, role: role || 'owner' });
    if (user.role === 'manager') await Garage.create({ manager: user._id, name: garageName || `${name}'s Garage` });
    await issue(user, res, 201);
  } catch (e) { next(e); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password +refreshTokens');
    if (!user || !(await user.matchPassword(password))) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.isActive) return res.status(403).json({ message: 'Account deactivated' });
    await issue(user, res);
  } catch (e) { next(e); }
};

exports.refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'refreshToken is required' });
    let decoded;
    try { decoded = jwt.verify(refreshToken, refreshSecret()); } catch { return res.status(401).json({ message: 'Invalid or expired refresh token' }); }
    const user = await User.findById(decoded.id).select('+refreshTokens');
    const h = hash(refreshToken);
    if (!user || !user.isActive || !user.refreshTokens.includes(h)) return res.status(401).json({ message: 'Refresh token revoked' });
    await issue(user, res, 200, h);
  } catch (e) { next(e); }
};

exports.logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    const d = refreshToken && jwt.decode(refreshToken);
    if (d?.id) await User.updateOne({ _id: d.id }, { $pull: { refreshTokens: hash(refreshToken) } });
    res.json({ message: 'Logged out' });
  } catch (e) { next(e); }
};

exports.me = (req, res) => res.json({ user: publicUser(req.user) });
