const mongoose = require('mongoose');
const vehicleSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  regNumber: { type: String, required: true, uppercase: true, trim: true, unique: true },
  brand: { type: String, required: true, trim: true },
  model: { type: String, required: true, trim: true },
  type: { type: String, enum: ['Car', 'Bike', 'Scooter', 'Truck', 'Other'], required: true },
  year: { type: Number, min: 1980, max: new Date().getFullYear() + 1 },
  fuelType: { type: String, enum: ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'], required: true },
}, { timestamps: true });
module.exports = mongoose.model('Vehicle', vehicleSchema);
