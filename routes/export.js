const express        = require('express');
const router         = express.Router();
const { format }     = require('@fast-csv/format');
const ExcelJS        = require('exceljs');
const ScanEvent      = require('../models/ScanEvent');
const FormSubmission = require('../models/FormSubmission');
const auth           = require('../middleware/auth');

// GET /api/export/scans.csv
router.get('/scans.csv', auth, async (req, res) => {
  try {
    const { qrId, from, to } = req.query;
    const filter = {};
    if (qrId) filter.qrId = qrId;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to)   filter.createdAt.$lte = new Date(to);
    }

    const scans = await ScanEvent.find(filter).sort({ createdAt: -1 });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=scan-events.csv');

    const stream = format({ headers: true });
    stream.pipe(res);

    scans.forEach(s => {
      stream.write({
        'Scan ID':      s._id.toString(),
        'QR Label':     s.qrLabel || '',
        'City':         s.city,
        'Country':      s.country,
        'Device':       s.device,
        'Form Submitted': s.formSubmitted ? 'Yes' : 'No',
        'Date':         s.createdAt.toLocaleDateString('en-IN'),
        'Time':         s.createdAt.toLocaleTimeString('en-IN'),
      });
    });

    stream.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/export/submissions.csv
router.get('/submissions.csv', auth, async (req, res) => {
  try {
    const subs = await FormSubmission.find().sort({ createdAt: -1 });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=submissions.csv');

    const stream = format({ headers: true });
    stream.pipe(res);

    subs.forEach(s => {
      stream.write({
        'ID':           s._id.toString(),
        'Name':         s.name,
        'Phone':        s.phone,
        'City':         s.location,
        'IP City':      s.ipCity || '',
        'QR Code':      s.qrLabel || '',
        'Date':         s.createdAt.toLocaleDateString('en-IN'),
        'Time':         s.createdAt.toLocaleTimeString('en-IN'),
      });
    });

    stream.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/export/all.xlsx — multi-sheet Excel
router.get('/all.xlsx', auth, async (req, res) => {
  try {
    const [scans, subs] = await Promise.all([
      ScanEvent.find().sort({ createdAt: -1 }),
      FormSubmission.find().sort({ createdAt: -1 })
    ]);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'QR Campaign System';

    // ── Sheet 1: Submissions ──
    const ws1 = wb.addWorksheet('Submissions');
    ws1.columns = [
      { header: 'Name',     key: 'name',     width: 22 },
      { header: 'Phone',    key: 'phone',     width: 18 },
      { header: 'City',     key: 'location',  width: 16 },
      { header: 'IP City',  key: 'ipCity',    width: 16 },
      { header: 'QR Code',  key: 'qrLabel',   width: 20 },
      { header: 'Date',     key: 'date',      width: 14 },
      { header: 'Time',     key: 'time',      width: 12 },
    ];
    ws1.getRow(1).font = { bold: true };
    ws1.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F0FE' } };
    subs.forEach(s => ws1.addRow({
      name:     s.name,
      phone:    s.phone,
      location: s.location,
      ipCity:   s.ipCity || '',
      qrLabel:  s.qrLabel || '',
      date:     s.createdAt.toLocaleDateString('en-IN'),
      time:     s.createdAt.toLocaleTimeString('en-IN'),
    }));

    // ── Sheet 2: Scan Events ──
    const ws2 = wb.addWorksheet('Scan Events');
    ws2.columns = [
      { header: 'QR Code',  key: 'qrLabel',       width: 22 },
      { header: 'City',     key: 'city',           width: 16 },
      { header: 'Country',  key: 'country',        width: 12 },
      { header: 'Device',   key: 'device',         width: 10 },
      { header: 'Submitted',key: 'formSubmitted',  width: 12 },
      { header: 'Date',     key: 'date',           width: 14 },
      { header: 'Time',     key: 'time',           width: 12 },
    ];
    ws2.getRow(1).font = { bold: true };
    ws2.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F6F0' } };
    scans.forEach(s => ws2.addRow({
      qrLabel:       s.qrLabel || '',
      city:          s.city,
      country:       s.country,
      device:        s.device,
      formSubmitted: s.formSubmitted ? 'Yes' : 'No',
      date:          s.createdAt.toLocaleDateString('en-IN'),
      time:          s.createdAt.toLocaleTimeString('en-IN'),
    }));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=qr-campaign-data.xlsx');
    await wb.xlsx.write(res);
    res.end();

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/export/stats — overview stats for dashboard
router.get('/stats', auth, async (req, res) => {
  try {
    const [
      totalScans,
      totalSubmissions,
      byCity,
      byDevice,
      byDay,
      recentScans,
      recentSubmissions
    ] = await Promise.all([
      ScanEvent.countDocuments(),
      FormSubmission.countDocuments(),
      ScanEvent.aggregate([
        { $group: { _id: '$city', count: { $sum: 1 } } },
        { $sort: { count: -1 } }, { $limit: 8 }
      ]),
      ScanEvent.aggregate([
        { $group: { _id: '$device', count: { $sum: 1 } } }
      ]),
      ScanEvent.aggregate([
        { $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }},
        { $sort: { _id: 1 } }, { $limit: 14 }
      ]),
      ScanEvent.find().sort({ createdAt: -1 }).limit(8),
      FormSubmission.find().sort({ createdAt: -1 }).limit(8)
    ]);

    const conversionRate = totalScans > 0
      ? ((totalSubmissions / totalScans) * 100).toFixed(1)
      : 0;

    res.json({
      success: true,
      data: {
        totalScans,
        totalSubmissions,
        conversionRate,
        byCity,
        byDevice,
        byDay,
        recentScans,
        recentSubmissions
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
