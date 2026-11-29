const mongoose = require('mongoose');
const garageSchema = new mongoose.Schema({
  manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  name: { type: String, required: true, trim: true },
  location: { type: String, trim: true, default: '' },
  contact: { type: String, trim: true, default: '' },
  openTime: { type: String, default: '09:00' },
  closeTime: { type: String, default: '18:00' },
  slotMinutes: { type: Number, default: 60, min: 15 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
module.exports = mongoose.model('Garage', garageSchema);
