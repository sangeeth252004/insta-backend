const express = require('express');
const router = express.Router();
const cloudinary = require('../services/cloudinary');
const { readJSON, writeJSON } = require('../services/jsonStore');

router.post('/', async (req, res, next) => {
  try {
    const { reelId, scale = 2 } = req.body;

    if (!reelId) {
      return res.status(400).json({ error: 'reelId is required' });
    }

    if (![2, 3, 4].includes(Number(scale))) {
      return res.status(400).json({ error: 'scale must be 2, 3, or 4' });
    }

    const store = readJSON('reels.json') || { reels: [] };
    const reel = store.reels.find((r) => r.id === reelId);

    if (!reel) {
      return res.status(404).json({ error: 'Reel not found' });
    }

    // Use edited version if available, otherwise original
    const publicId = reel.editedCloudinaryPublicId || reel.cloudinaryPublicId;

    if (!publicId) {
      return res.status(400).json({ error: 'Reel has no Cloudinary public ID' });
    }

    console.log(`[upscale] Starting upscale for reel ${reelId} — scale: ${scale}x`);

    // Get original video info from Cloudinary
    const info = await cloudinary.api.resource(publicId, {
      resource_type: 'video',
      image_metadata: true,
    });

    const origWidth = info.width;
    const origHeight = info.height;
    const newWidth = origWidth * Number(scale);
    const newHeight = origHeight * Number(scale);

    console.log(`[upscale] Original: ${origWidth}x${origHeight} → Target: ${newWidth}x${newHeight}`);

    // Trigger Cloudinary eager transformation to upscale the video
    const result = await cloudinary.uploader.explicit(publicId, {
      type: 'upload',
      resource_type: 'video',
      eager: [
        {
          width: newWidth,
          height: newHeight,
          crop: 'scale',
          quality: 'auto:best',
        },
      ],
      eager_async: false,
    });

    const upscaled = result.eager[0];
    const upscaledUrl = upscaled.secure_url;

    // Update reel record
    const reelIndex = store.reels.findIndex((r) => r.id === reelId);
    store.reels[reelIndex].upscaledCloudinaryUrl = upscaledUrl;
    store.reels[reelIndex].upscaleSettings = {
      scale: Number(scale),
      originalResolution: `${origWidth}x${origHeight}`,
      upscaledResolution: `${newWidth}x${newHeight}`,
    };
    writeJSON('reels.json', store);

    console.log(`[upscale] Done! ${origWidth}x${origHeight} → ${newWidth}x${newHeight}`);

    res.json({
      success: true,
      cloudinaryUrl: upscaledUrl,
      originalResolution: `${origWidth}x${origHeight}`,
      upscaledResolution: `${newWidth}x${newHeight}`,
      width: newWidth,
      height: newHeight,
    });
  } catch (err) {
    console.error('[upscale] Error:', err.message || err);
    next(err);
  }
});

module.exports = router;
