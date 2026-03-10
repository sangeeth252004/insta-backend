const express = require('express');
const router = express.Router();
const { readJSON, writeJSON } = require('../services/jsonStore');

router.get('/', (req, res) => {
  const settings = readJSON('settings.json');
  // Redact sensitive values
  const safe = {
    instagram: {
      connected: !!(settings.instagram?.accessToken),
      igUserId: settings.instagram?.igUserId || '',
      tokenExpiresAt: settings.instagram?.tokenExpiresAt || '',
    },
    cloudinary: {
      cloudName: settings.cloudinary?.cloudName || '',
      configured: !!(settings.cloudinary?.apiKey),
    },
  };
  res.json(safe);
});

router.put('/', (req, res) => {
  const settings = readJSON('settings.json');

  if (req.body.cloudinary) {
    settings.cloudinary = {
      cloudName: req.body.cloudinary.cloudName || '',
      apiKey: req.body.cloudinary.apiKey || '',
      apiSecret: req.body.cloudinary.apiSecret || '',
    };
  }

  writeJSON('settings.json', settings);
  res.json({ message: 'Settings updated' });
});

module.exports = router;
