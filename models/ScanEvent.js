const mongoose = require('mongoose');

const scanEventSchema = new mongoose.Schema({
  qrId:        { type: mongoose.Schema.Types.ObjectId, ref: 'QRCode', required: true },
  qrLabel:     { type: String },
  ip:          { type: String },
  city:        { type: String, default: 'Unknown' },
  country:     { type: String, default: 'Unknown' },
  device:      { type: String, enum: ['mobile', 'desktop', 'tablet', 'unknown'], default: 'unknown' },
  userAgent:   { type: String },
  formSubmitted: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('ScanEvent', scanEventSchema);
