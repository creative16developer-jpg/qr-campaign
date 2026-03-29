const express = require('express');
const router  = express.Router();
const qrcode  = require('qrcode');
const path    = require('path');
const fs      = require('fs');
const QRCode  = require('../models/QRCode');
const ScanEvent = require('../models/ScanEvent');
const FormSubmission = require('../models/FormSubmission');
const auth    = require('../middleware/auth');

// GET /api/qr — list all QR codes with stats
router.get('/', auth, async (req, res) => {
  try {
    const codes = await QRCode.find().sort({ createdAt: -1 });
    const results = await Promise.all(codes.map(async (qr) => {
      const submissionCount = await FormSubmission.countDocuments({ qrId: qr._id });
      return {
        ...qr.toObject(),
        submissionCount,
        conversionRate: qr.scanCount > 0
          ? ((submissionCount / qr.scanCount) * 100).toFixed(1) + '%'
          : '0%'
      };
    }));
    res.json({ success: true, data: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/qr/generate — create a new QR code
router.post('/generate', auth, async (req, res) => {
  try {
    const { label, campaign, location, targetUrl } = req.body;
    if (!label || !targetUrl) {
      return res.status(400).json({ error: 'label and targetUrl are required' });
    }

    const qr = await QRCode.create({ label, campaign, location, targetUrl });

    const redirectUrl = `${process.env.BASE_URL}/r/${qr._id}`;
    const fileName    = `qr-${qr._id}.png`;
    const filePath    = path.join(__dirname, '..', 'public', 'qrcodes', fileName);

    await qrcode.toFile(filePath, redirectUrl, {
      width: 400,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' }
    });

    qr.imageUrl = `/qrcodes/${fileName}`;
    await qr.save();

    res.json({
      success: true,
      data: {
        id:          qr._id,
        label:       qr.label,
        redirectUrl,
        imageUrl:    `${process.env.BASE_URL}${qr.imageUrl}`,
        downloadUrl: `${process.env.BASE_URL}${qr.imageUrl}`
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/qr/:id — get single QR details
router.get('/:id', auth, async (req, res) => {
  try {
    const qr = await QRCode.findById(req.params.id);
    if (!qr) return res.status(404).json({ error: 'QR code not found' });

    const submissions = await FormSubmission.countDocuments({ qrId: qr._id });
    const recentScans = await ScanEvent.find({ qrId: qr._id })
      .sort({ createdAt: -1 }).limit(10);

    res.json({
      success: true,
      data: {
        ...qr.toObject(),
        submissionCount: submissions,
        recentScans
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/qr/:id/stats — analytics for one QR
router.get('/:id/stats', auth, async (req, res) => {
  try {
    const qr = await QRCode.findById(req.params.id);
    if (!qr) return res.status(404).json({ error: 'QR code not found' });

    const [byCity, byDevice, byDay, submissions] = await Promise.all([
      ScanEvent.aggregate([
        { $match: { qrId: qr._id } },
        { $group: { _id: '$city', count: { $sum: 1 } } },
        { $sort: { count: -1 } }, { $limit: 10 }
      ]),
      ScanEvent.aggregate([
        { $match: { qrId: qr._id } },
        { $group: { _id: '$device', count: { $sum: 1 } } }
      ]),
      ScanEvent.aggregate([
        { $match: { qrId: qr._id } },
        { $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }},
        { $sort: { _id: 1 } }, { $limit: 30 }
      ]),
      FormSubmission.countDocuments({ qrId: qr._id })
    ]);

    res.json({
      success: true,
      data: { qr, totalScans: qr.scanCount, submissions, byCity, byDevice, byDay }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/qr/:id/status — pause or activate
router.patch('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'paused'].includes(status)) {
      return res.status(400).json({ error: 'status must be active or paused' });
    }
    const qr = await QRCode.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!qr) return res.status(404).json({ error: 'QR code not found' });
    res.json({ success: true, data: qr });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/qr/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    const qr = await QRCode.findByIdAndDelete(req.params.id);
    if (!qr) return res.status(404).json({ error: 'QR code not found' });
    const filePath = path.join(__dirname, '..', 'public', 'qrcodes', `qr-${qr._id}.png`);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.json({ success: true, message: 'QR code deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
