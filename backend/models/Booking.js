const mongoose = require('mongoose');
const bookingSchema = new mongoose.Schema({
  bookingId: { type: String, unique: true, required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', required: true, index: true },
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  date: { type: String, required: true },           // YYYY-MM-DD
  slot: { type: String, required: true },           // HH:mm
  status: { type: String, enum: ['Pending', 'Confirmed', 'Rejected', 'Cancelled'], default: 'Pending' },
  serviceStatus: { type: String, enum: ['Not Started', 'Received', 'In Service', 'Ready', 'Delivered'], default: 'Not Started' },
  paymentStatus: { type: String, enum: ['Unpaid', 'Paid'], default: 'Unpaid' },
  amount: { type: Number, required: true, min: 0 },
  notes: { type: String, default: '' },
  jobCard: {
    notes: { type: String, default: '' },
    estimatedCost: Number,
    history: [{ status: String, at: { type: Date, default: Date.now }, note: String }],
  },
  completedAt: Date,
  // true while the booking holds the slot; set false on reject/cancel to free it
  active: { type: Boolean, default: true },
}, { timestamps: true });

// Prevents double booking at the database level
bookingSchema.index({ garage: 1, date: 1, slot: 1 },
  { unique: true, partialFilterExpression: { active: true } });

module.exports = mongoose.model('Booking', bookingSchema);
