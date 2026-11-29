const Garage = require('../models/Garage'), Vehicle = require('../models/Vehicle'), Service = require('../models/Service');
const Booking = require('../models/Booking'), Notification = require('../models/Notification'), User = require('../models/User');
const notify = require('../utils/notify');
const w = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => Object.assign(new Error(message), { status });
const myGarage = async (u) => (await Garage.findOne({ manager: u._id })) || Promise.reject(fail(404, 'Garage not found'));
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const ORDER = ['Not Started', 'Received', 'In Service', 'Ready', 'Delivered'];
const MSG = {
  Confirmed: 'has been confirmed', Rejected: 'was rejected by the garage', Cancelled: 'was cancelled',
  Received: 'vehicle has been received', 'In Service': 'vehicle is currently in service',
  Ready: 'vehicle is ready for pickup', Delivered: 'vehicle has been delivered',
};
const push = async (req, b, userId, text) => {
  await notify(req.app.get('io'), userId, `Booking ${b.bookingId}: ${text}`, b._id);
  req.app.get('io').to(`user:${b.owner}`).emit('booking:update', b._id);
  const g = await Garage.findById(b.garage);
  if (g) req.app.get('io').to(`user:${g.manager}`).emit('booking:update', b._id);
};
const populate = (q) => q.populate('vehicle', 'regNumber brand model').populate('service', 'name price')
  .populate('garage', 'name location').populate('owner', 'name phone');

// ---- profile
exports.updateMe = w(async (req, res) => {
  const { name, phone } = req.body; Object.assign(req.user, { ...(name && { name }), ...(phone !== undefined && { phone }) });
  await req.user.save(); res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, phone: req.user.phone, role: req.user.role } });
});

// ---- vehicles (owner)
exports.vehicles = w(async (req, res) => res.json({ vehicles: await Vehicle.find({ owner: req.user._id }).sort('-createdAt') }));
exports.addVehicle = w(async (req, res) => {
  const { regNumber, brand, model, type, year, fuelType } = req.body;
  res.status(201).json({ vehicle: await Vehicle.create({ owner: req.user._id, regNumber, brand, model, type, year, fuelType }) });
});
exports.deleteVehicle = w(async (req, res) => {
  if (await Booking.exists({ vehicle: req.params.id, active: true })) throw fail(409, 'Vehicle has active bookings');
  const v = await Vehicle.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!v) throw fail(404, 'Vehicle not found'); res.json({ message: 'Deleted' });
});

// ---- garages
exports.garages = w(async (req, res) => {
  const garages = await Garage.find({ isActive: true }).populate('manager', 'name phone').lean();
  const services = await Service.find({ garage: { $in: garages.map((g) => g._id) }, available: true }).lean();
  res.json({ garages: garages.map((g) => ({ ...g, services: services.filter((s) => String(s.garage) === String(g._id)) })) });
});
exports.myGarage = w(async (req, res) => res.json({ garage: await myGarage(req.user) }));
exports.updateGarage = w(async (req, res) => {
  const g = await myGarage(req.user); const { name, location, contact, openTime, closeTime, slotMinutes } = req.body;
  Object.assign(g, { name, location, contact, openTime, closeTime, slotMinutes }); await g.save(); res.json({ garage: g });
});
exports.slots = w(async (req, res) => {
  const g = await Garage.findById(req.params.id); if (!g) throw fail(404, 'Garage not found');
  const { date } = req.query; if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw fail(400, 'date=YYYY-MM-DD required');
  const taken = (await Booking.find({ garage: g._id, date, active: true }, 'slot')).map((b) => b.slot);
  const all = []; for (let t = toMin(g.openTime); t + g.slotMinutes <= toMin(g.closeTime); t += g.slotMinutes) all.push(fmt(t));
  res.json({ slots: all.map((s) => ({ time: s, available: !taken.includes(s) })) });
});

// ---- services (manager)
exports.myServices = w(async (req, res) => res.json({ services: await Service.find({ garage: (await myGarage(req.user))._id }) }));
exports.addService = w(async (req, res) => {
  const { name, description, price, durationMinutes, available } = req.body;
  res.status(201).json({ service: await Service.create({ garage: (await myGarage(req.user))._id, name, description, price, durationMinutes, available }) });
});
exports.updateService = w(async (req, res) => {
  const g = await myGarage(req.user); const { name, description, price, durationMinutes, available } = req.body;
  const s = await Service.findOneAndUpdate({ _id: req.params.id, garage: g._id }, { name, description, price, durationMinutes, available }, { new: true, runValidators: true });
  if (!s) throw fail(404, 'Service not found'); res.json({ service: s });
});
exports.deleteService = w(async (req, res) => {
  const g = await myGarage(req.user);
  if (await Booking.exists({ service: req.params.id, active: true })) throw fail(409, 'Service has active bookings');
  if (!(await Service.findOneAndDelete({ _id: req.params.id, garage: g._id }))) throw fail(404, 'Service not found'); res.json({ message: 'Deleted' });
});

// ---- bookings
exports.createBooking = w(async (req, res) => {
  const { vehicle, service, date, slot, notes } = req.body;
  const v = await Vehicle.findOne({ _id: vehicle, owner: req.user._id }); if (!v) throw fail(404, 'Vehicle not found');
  const s = await Service.findById(service); if (!s || !s.available) throw fail(400, 'Service unavailable');
  const g = await Garage.findById(s.garage); if (!g || !g.isActive) throw fail(400, 'Garage unavailable');
  if (date < new Date().toISOString().slice(0, 10)) throw fail(400, 'Date is in the past');
  const t = toMin(slot || '99:99');
  if (!(t >= toMin(g.openTime) && t + g.slotMinutes <= toMin(g.closeTime) && (t - toMin(g.openTime)) % g.slotMinutes === 0)) throw fail(400, 'Invalid slot');
  const bookingId = 'GG-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
  let b;
  try { b = await Booking.create({ bookingId, owner: req.user._id, vehicle: v._id, garage: g._id, service: s._id, date, slot, amount: s.price, notes }); }
  catch (e) { if (e.code === 11000) throw fail(409, 'That slot was just taken. Pick another.'); throw e; }
  await notify(req.app.get('io'), g.manager, `New booking ${bookingId} for ${s.name} on ${date} ${slot}`, b._id);
  req.app.get('io').to(`user:${g.manager}`).emit('booking:update', b._id);
  res.status(201).json({ booking: b });
});
exports.bookings = w(async (req, res) => {
  const q = req.user.role === 'owner' ? { owner: req.user._id } : req.user.role === 'manager' ? { garage: (await myGarage(req.user))._id } : {};
  res.json({ bookings: await populate(Booking.find(q).sort('-createdAt')) });
});
exports.setStatus = w(async (req, res) => {
  const { status } = req.body; const b = await Booking.findById(req.params.id); if (!b) throw fail(404, 'Booking not found');
  if (req.user.role === 'owner') {
    if (String(b.owner) !== String(req.user._id)) throw fail(403, 'Not your booking');
    if (status !== 'Cancelled' || b.serviceStatus !== 'Not Started' || !['Pending', 'Confirmed'].includes(b.status)) throw fail(400, 'Cannot cancel this booking');
  } else {
    const g = await myGarage(req.user); if (String(b.garage) !== String(g._id)) throw fail(403, 'Not your garage booking');
    if (b.status !== 'Pending' || !['Confirmed', 'Rejected'].includes(status)) throw fail(400, 'Only pending bookings can be accepted or rejected');
  }
  b.status = status; if (status !== 'Confirmed') b.active = false; await b.save();
  await push(req, b, req.user.role === 'owner' ? (await Garage.findById(b.garage)).manager : b.owner, MSG[status]);
  res.json({ booking: b });
});
exports.setServiceStatus = w(async (req, res) => {
  const { serviceStatus, note } = req.body; const g = await myGarage(req.user);
  const b = await Booking.findOne({ _id: req.params.id, garage: g._id }); if (!b) throw fail(404, 'Booking not found');
  if (b.status !== 'Confirmed') throw fail(400, 'Confirm the booking first');
  if (ORDER.indexOf(serviceStatus) !== ORDER.indexOf(b.serviceStatus) + 1) throw fail(400, `Next status must be ${ORDER[ORDER.indexOf(b.serviceStatus) + 1] || 'none'}`);
  b.serviceStatus = serviceStatus; b.jobCard.history.push({ status: serviceStatus, note });
  if (serviceStatus === 'Delivered') { b.paymentStatus = 'Paid'; b.completedAt = new Date(); b.active = false; }
  await b.save(); await push(req, b, b.owner, MSG[serviceStatus]); res.json({ booking: b });
});
exports.jobCard = w(async (req, res) => {
  const g = await myGarage(req.user); const { notes, estimatedCost } = req.body;
  const b = await Booking.findOneAndUpdate({ _id: req.params.id, garage: g._id }, { 'jobCard.notes': notes, 'jobCard.estimatedCost': estimatedCost }, { new: true });
  if (!b) throw fail(404, 'Booking not found'); res.json({ booking: b });
});

// ---- notifications
exports.notifications = w(async (req, res) => res.json({ notifications: await Notification.find({ user: req.user._id }).sort('-createdAt').limit(50) }));
exports.readAll = w(async (req, res) => { await Notification.updateMany({ user: req.user._id, read: false }, { read: true }); res.json({ message: 'ok' }); });

// ---- reports (aggregation)
exports.revenue = w(async (req, res) => {
  const g = await myGarage(req.user); const paid = { garage: g._id, serviceStatus: 'Delivered', paymentStatus: 'Paid' };
  const [tot, byService, monthly, totalBookings] = await Promise.all([
    Booking.aggregate([{ $match: paid }, { $group: { _id: null, revenue: { $sum: '$amount' }, completed: { $sum: 1 } } }]),
    Booking.aggregate([{ $match: paid }, { $group: { _id: '$service', revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $lookup: { from: 'services', localField: '_id', foreignField: '_id', as: 's' } },
      { $project: { name: { $arrayElemAt: ['$s.name', 0] }, revenue: 1, count: 1 } }, { $sort: { revenue: -1 } }]),
    Booking.aggregate([{ $match: paid }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$completedAt' } }, revenue: { $sum: '$amount' } } }, { $sort: { _id: 1 } }]),
    Booking.countDocuments({ garage: g._id }),
  ]);
  res.json({ totalRevenue: tot[0]?.revenue || 0, completedServices: tot[0]?.completed || 0, totalBookings,
    serviceWise: byService, popular: [...byService].sort((a, b) => b.count - a.count).slice(0, 5), monthly });
});

// ---- admin
exports.users = w(async (req, res) => res.json({ users: await User.find().sort('-createdAt') }));
exports.toggleUser = w(async (req, res) => {
  const u = await User.findById(req.params.id); if (!u) throw fail(404, 'User not found');
  if (u.role === 'admin') throw fail(400, 'Cannot deactivate an admin'); u.isActive = !u.isActive; await u.save(); res.json({ user: u });
});
exports.adminGarages = w(async (req, res) => res.json({ garages: await Garage.find().populate('manager', 'name email isActive') }));
exports.toggleGarage = w(async (req, res) => { const g = await Garage.findById(req.params.id); if (!g) throw fail(404, 'Garage not found'); g.isActive = !g.isActive; await g.save(); res.json({ garage: g }); });
exports.stats = w(async (req, res) => {
  const [roles, bookings, revenue, byStatus] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
    Booking.countDocuments(),
    Booking.aggregate([{ $match: { paymentStatus: 'Paid', serviceStatus: 'Delivered' } }, { $group: { _id: null, t: { $sum: '$amount' } } }]),
    Booking.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  res.json({ users: Object.fromEntries(roles.map((r) => [r._id, r.n])), garages: await Garage.countDocuments(), bookings,
    revenue: revenue[0]?.t || 0, byStatus: Object.fromEntries(byStatus.map((r) => [r._id, r.n])) });
});
