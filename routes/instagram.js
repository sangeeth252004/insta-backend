const express = require('express');
const router = express.Router();
const instagram = require('../services/instagram');
const { readJSON, writeJSON } = require('../services/jsonStore');

// Check connection status (reads from .env)
router.get('/status', (req, res) => {
  const connected = instagram.isConnected();
  res.json({
    connected,
    igUserId: connected ? process.env.IG_USER_ID : null,
  });
});

// Publish a reel now
router.post('/publish/:id', async (req, res, next) => {
  try {
    if (!instagram.isConnected()) {
      return res.status(400).json({ error: 'Instagram not configured. Set IG_ACCESS_TOKEN and IG_USER_ID in .env' });
    }

    const store = readJSON('reels.json') || { reels: [] };
    const reel = store.reels.find((r) => r.id === req.params.id);
    if (!reel) return res.status(404).json({ error: 'Reel not found' });

    if (reel.status === 'publishing') {
      return res.status(409).json({ error: 'Reel is already being published' });
    }

    reel.status = 'publishing';
    reel.failReason = null;
    reel.updatedAt = new Date().toISOString();
    writeJSON('reels.json', store);

    const mediaId = await instagram.publishReel(reel);

    reel.status = 'posted';
    reel.instagramMediaId = mediaId;
    reel.postedAt = new Date().toISOString();
    reel.updatedAt = new Date().toISOString();
    writeJSON('reels.json', store);

    res.json({ message: 'Reel published', mediaId });
  } catch (err) {
    // Mark as failed
    try {
      const store = readJSON('reels.json') || { reels: [] };
      const reel = store.reels.find((r) => r.id === req.params.id);
      if (reel) {
        reel.status = 'failed';
        reel.failReason = err.message || String(err);
        reel.updatedAt = new Date().toISOString();
        writeJSON('reels.json', store);
      }
    } catch (writeErr) {
      console.error('Failed to update reel status:', writeErr);
    }
    res.status(500).json({ error: err.message || 'Publishing failed' });
  }
});

// Reset a stuck/failed reel back to edited status
router.post('/reset/:id', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  const reel = store.reels.find((r) => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  reel.status = reel.editedCloudinaryUrl ? 'edited' : 'uploaded';
  reel.failReason = null;
  reel.schedule = null;
  reel.updatedAt = new Date().toISOString();
  writeJSON('reels.json', store);

  res.json({ message: 'Reel reset', status: reel.status });
});

module.exports = router;
