require('dotenv').config();
const mongoose = require('mongoose');
const { User, Garage, Vehicle, Service, Booking, Notification } = ['User', 'Garage', 'Vehicle', 'Service', 'Booking', 'Notification']
  .reduce((o, n) => ({ ...o, [n]: require('../models/' + n) }), {});
const day = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User, Garage, Vehicle, Service, Booking, Notification].map((m) => m.deleteMany({})));
  await User.create({ name: 'Admin', email: 'admin@garagego.com', password: 'Admin@123', role: 'admin' });
  const owner = await User.create({ name: 'Riya Owner', email: 'owner@garagego.com', password: 'Owner@123', role: 'owner', phone: '9000000001' });
  const m1 = await User.create({ name: 'Arjun Manager', email: 'manager@garagego.com', password: 'Manager@123', role: 'manager', phone: '9000000002' });
  const m2 = await User.create({ name: 'Sam Manager', email: 'manager2@garagego.com', password: 'Manager@123', role: 'manager', phone: '9000000003' });
  const g1 = await Garage.create({ manager: m1._id, name: 'Speedway Auto Care', location: 'MG Road, Bengaluru', contact: '080-1111111' });
  const g2 = await Garage.create({ manager: m2._id, name: 'Torque Motors', location: 'Andheri, Mumbai', contact: '022-2222222', openTime: '08:00', closeTime: '20:00' });
  const defs = [['General Servicing', 1500, 120], ['Oil Change', 600, 30], ['Brake Repair', 2200, 90], ['Battery Replacement', 3500, 60], ['Washing and Cleaning', 400, 45]];
  const s1 = await Service.insertMany(defs.map(([name, price, durationMinutes]) => ({ garage: g1._id, name, price, durationMinutes, description: name + ' by certified mechanics' })));
  await Service.insertMany(defs.slice(0, 3).map(([name, price, durationMinutes]) => ({ garage: g2._id, name, price: price + 200, durationMinutes })));
  const v = await Vehicle.create({ owner: owner._id, regNumber: 'KA01AB1234', brand: 'Hyundai', model: 'i20', type: 'Car', year: 2021, fuelType: 'Petrol' });
  const mk = (i, s, date, slot, extra) => Booking.create({ bookingId: 'GG-SEED' + i, owner: owner._id, vehicle: v._id, garage: g1._id, service: s._id, date, slot, amount: s.price, ...extra });
  await mk(1, s1[0], day(-40), '10:00', { status: 'Confirmed', serviceStatus: 'Delivered', paymentStatus: 'Paid', completedAt: new Date(Date.now() - 40 * 864e5), active: false });
  await mk(2, s1[1], day(-10), '11:00', { status: 'Confirmed', serviceStatus: 'Delivered', paymentStatus: 'Paid', completedAt: new Date(Date.now() - 10 * 864e5), active: false });
  await mk(3, s1[2], day(-3), '12:00', { status: 'Confirmed', serviceStatus: 'Delivered', paymentStatus: 'Paid', completedAt: new Date(Date.now() - 3 * 864e5), active: false });
  await mk(4, s1[0], day(1), '10:00', { status: 'Confirmed', serviceStatus: 'Received' });
  await mk(5, s1[4], day(2), '14:00', {});
  console.log('Seeded.\nadmin@garagego.com / Admin@123\nowner@garagego.com / Owner@123\nmanager@garagego.com / Manager@123 (Speedway, has data)\nmanager2@garagego.com / Manager@123');
  process.exit(0);
})();
