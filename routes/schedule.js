const express = require('express');
const router = express.Router();
const { readJSON, writeJSON } = require('../services/jsonStore');

// List scheduled reels
router.get('/', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  const scheduled = store.reels.filter((r) => r.status === 'scheduled');
  res.json(scheduled);
});

// Schedule a reel
router.post('/', (req, res) => {
  const { reelId, scheduledTime, caption } = req.body;
  if (!reelId || !scheduledTime) {
    return res.status(400).json({ error: 'reelId and scheduledTime required' });
  }

  const store = readJSON('reels.json') || { reels: [] };
  const reel = store.reels.find((r) => r.id === reelId);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  reel.schedule = { scheduledTime };
  reel.status = 'scheduled';
  if (caption !== undefined) reel.caption = caption;
  reel.updatedAt = new Date().toISOString();

  writeJSON('reels.json', store);
  res.json(reel);
});

// Update schedule
router.put('/:id', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  const reel = store.reels.find((r) => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  if (req.body.scheduledTime) {
    reel.schedule = { scheduledTime: req.body.scheduledTime };
  }
  if (req.body.caption !== undefined) reel.caption = req.body.caption;
  reel.updatedAt = new Date().toISOString();

  writeJSON('reels.json', store);
  res.json(reel);
});

// Cancel schedule
router.delete('/:id', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  const reel = store.reels.find((r) => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  reel.schedule = null;
  reel.status = 'edited';
  reel.updatedAt = new Date().toISOString();

  writeJSON('reels.json', store);
  res.json(reel);
});

module.exports = router;
