const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { readJSON, writeJSON } = require('../services/jsonStore');
const cloudinary = require('../services/cloudinary');

// List all reels
router.get('/', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  let reels = store.reels;

  if (req.query.status) {
    reels = reels.filter((r) => r.status === req.query.status);
  }

  res.json(reels);
});

// Get single reel
router.get('/:id', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  const reel = store.reels.find((r) => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });
  res.json(reel);
});

// Create reel
router.post('/', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  const now = new Date().toISOString();

  const reel = {
    id: uuidv4(),
    originalFileName: req.body.originalFileName,
    cloudinaryUrl: req.body.cloudinaryUrl,
    cloudinaryPublicId: req.body.publicId,
    thumbnailUrl: req.body.thumbnailUrl,
    duration: req.body.duration || 0,
    width: req.body.width || 0,
    height: req.body.height || 0,
    editedCloudinaryUrl: null,
    editedCloudinaryPublicId: null,
    status: 'uploaded',
    caption: '',
    overlays: { texts: [], logos: [] },
    schedule: null,
    instagramMediaId: null,
    postedAt: null,
    failReason: null,
    createdAt: now,
    updatedAt: now,
  };

  store.reels.push(reel);
  writeJSON('reels.json', store);
  res.status(201).json(reel);
});

// Update reel
router.put('/:id', (req, res) => {
  const store = readJSON('reels.json') || { reels: [] };
  const idx = store.reels.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Reel not found' });

  const allowed = [
    'caption', 'overlays', 'status', 'editedCloudinaryUrl',
    'editedCloudinaryPublicId', 'schedule',
  ];

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      store.reels[idx][key] = req.body[key];
    }
  }

  store.reels[idx].updatedAt = new Date().toISOString();
  writeJSON('reels.json', store);
  res.json(store.reels[idx]);
});

// Delete reel
router.delete('/:id', async (req, res, next) => {
  try {
    const store = readJSON('reels.json') || { reels: [] };
    const idx = store.reels.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Reel not found' });

    const reel = store.reels[idx];

    // Delete from Cloudinary
    try {
      if (reel.cloudinaryPublicId) {
        await cloudinary.uploader.destroy(reel.cloudinaryPublicId, { resource_type: 'video' });
      }
      if (reel.editedCloudinaryPublicId) {
        await cloudinary.uploader.destroy(reel.editedCloudinaryPublicId, { resource_type: 'video' });
      }
    } catch (err) {
      console.error('Cloudinary delete error:', err.message);
    }

    store.reels.splice(idx, 1);
    writeJSON('reels.json', store);
    res.json({ message: 'Reel deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
