const mongoose = require('mongoose');
const serviceSchema = new mongoose.Schema({
  garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  price: { type: Number, required: true, min: 0 },
  durationMinutes: { type: Number, required: true, min: 15 },
  available: { type: Boolean, default: true },
}, { timestamps: true });
serviceSchema.index({ garage: 1, name: 1 }, { unique: true });
module.exports = mongoose.model('Service', serviceSchema);
