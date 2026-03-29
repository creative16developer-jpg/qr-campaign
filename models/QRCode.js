const mongoose = require('mongoose');

const qrCodeSchema = new mongoose.Schema({
  label:      { type: String, required: true, trim: true },
  campaign:   { type: String, default: 'Pre-Launch 2026', trim: true },
  location:   { type: String, default: '', trim: true },
  targetUrl:  { type: String, required: true },
  imageUrl:   { type: String },
  scanCount:  { type: Number, default: 0 },
  status:     { type: String, enum: ['active', 'paused'], default: 'active' },
}, { timestamps: true });

module.exports = mongoose.model('QRCode', qrCodeSchema);
