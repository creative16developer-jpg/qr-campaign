const express    = require('express');
const router     = express.Router();
const geoip      = require('geoip-lite');
const UAParser   = require('ua-parser-js');
const QRCode     = require('../models/QRCode');
const ScanEvent  = require('../models/ScanEvent');

// GET /r/:qrId — redirect and silently log the scan
router.get('/:qrId', async (req, res) => {
  try {
    const qr = await QRCode.findById(req.params.qrId);

    if (!qr) {
      return res.status(404).send(`
        <html><body style="font-family:sans-serif;text-align:center;padding:60px">
          <h2>QR code not found</h2><p>This code may have been deactivated.</p>
        </body></html>
      `);
    }

    if (qr.status === 'paused') {
      return res.send(`
        <html><body style="font-family:sans-serif;text-align:center;padding:60px">
          <h2>Campaign paused</h2><p>This QR code is temporarily inactive.</p>
        </body></html>
      `);
    }

    // Get IP — handle proxies (Railway/Render pass real IP in x-forwarded-for)
    const rawIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const ip    = rawIp === '::1' ? '8.8.8.8' : rawIp; // fallback for localhost dev

    // City from IP
    const geo    = geoip.lookup(ip);
    const city   = geo ? (geo.city || geo.region || geo.country || 'Unknown') : 'Unknown';
    const country = geo ? (geo.country || 'Unknown') : 'Unknown';

    // Device from user-agent
    const ua     = new UAParser(req.headers['user-agent']);
    const device = ua.getDevice().type === 'mobile'  ? 'mobile'
                 : ua.getDevice().type === 'tablet'  ? 'tablet'
                 : ua.getEngine().name               ? 'desktop'
                 : 'unknown';

    // Save scan asynchronously — don't block the redirect
    setImmediate(async () => {
      try {
        await ScanEvent.create({
          qrId:     qr._id,
          qrLabel:  qr.label,
          ip, city, country, device,
          userAgent: req.headers['user-agent'] || ''
        });
        await QRCode.findByIdAndUpdate(qr._id, { $inc: { scanCount: 1 } });
      } catch (e) {
        console.error('Scan log error:', e.message);
      }
    });

    // Build landing URL with tracking params
    const landingUrl = `${process.env.BASE_URL}/?qrId=${qr._id}&ref=${encodeURIComponent(qr.label)}`;
    res.redirect(302, landingUrl);

  } catch (err) {
    console.error('Track error:', err.message);
    res.status(500).send('Error processing QR code');
  }
});

module.exports = router;
