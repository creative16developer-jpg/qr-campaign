const express        = require('express');
const router         = express.Router();
const geoip          = require('geoip-lite');
const FormSubmission = require('../models/FormSubmission');
const ScanEvent      = require('../models/ScanEvent');
const QRCode         = require('../models/QRCode');
const auth           = require('../middleware/auth');

// POST /api/form — submit registration form
router.post('/', async (req, res) => {
  try {
    const { name, phone, location, qrId, scanId } = req.body;

    if (!name || !phone || !location) {
      return res.status(400).json({ error: 'name, phone and location are required' });
    }

    // Basic phone validation
    const phoneClean = phone.replace(/\s/g, '');
    if (phoneClean.length < 7) {
      return res.status(400).json({ error: 'Please enter a valid phone number' });
    }

    // Get IP city as backup
    const rawIp  = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const ip     = rawIp === '::1' ? '8.8.8.8' : rawIp;
    const geo    = geoip.lookup(ip);
    const ipCity = geo ? (geo.city || geo.region || 'Unknown') : 'Unknown';

    // Get QR label if qrId provided
    let qrLabel = '';
    if (qrId) {
      const qr = await QRCode.findById(qrId).catch(() => null);
      if (qr) qrLabel = qr.label;
    }

    const submission = await FormSubmission.create({
      qrId:     qrId || null,
      qrLabel,
      scanId:   scanId || null,
      name:     name.trim(),
      phone:    phoneClean,
      location: location.trim(),
      ipCity
    });

    // Mark the linked scan as submitted
    if (scanId) {
      await ScanEvent.findByIdAndUpdate(scanId, { formSubmitted: true }).catch(() => {});
    }

    res.json({
      success: true,
      message: 'Registration successful!',
      data: {
        id:   submission._id,
        name: submission.name,
        city: submission.location,
        date: submission.createdAt
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/form — list all submissions (admin)
router.get('/', auth, async (req, res) => {
  try {
    const { qrId, city, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (qrId) filter.qrId = qrId;
    if (city) filter.location = new RegExp(city, 'i');

    const total = await FormSubmission.countDocuments(filter);
    const submissions = await FormSubmission.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ success: true, total, page: Number(page), data: submissions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
