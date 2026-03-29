const mongoose = require('mongoose');

const formSubmissionSchema = new mongoose.Schema({
  qrId:      { type: mongoose.Schema.Types.ObjectId, ref: 'QRCode' },
  qrLabel:   { type: String },
  scanId:    { type: mongoose.Schema.Types.ObjectId, ref: 'ScanEvent' },
  name:      { type: String, required: true, trim: true },
  phone:     { type: String, required: true, trim: true },
  location:  { type: String, required: true, trim: true },
  ipCity:    { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('FormSubmission', formSubmissionSchema);
