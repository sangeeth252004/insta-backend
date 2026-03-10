const express = require('express');
const router = express.Router();
const multer = require('multer');
const axios = require('axios');
const cloudinary = require('../services/cloudinary');
const { Readable } = require('stream');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

router.post('/cloudinary', upload.single('video'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file provided' });
    }

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'video',
          folder: 'reels',
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );

      const readable = new Readable();
      readable.push(req.file.buffer);
      readable.push(null);
      readable.pipe(uploadStream);
    });

    res.json({
      cloudinaryUrl: result.secure_url,
      publicId: result.public_id,
      thumbnailUrl: result.secure_url.replace(/\.[^.]+$/, '.jpg'),
      duration: result.duration,
      width: result.width,
      height: result.height,
    });
  } catch (err) {
    next(err);
  }
});

// Proxy fetch for cross-origin videos (used by FFmpeg.wasm and video preview)
router.get('/proxy', async (req, res, next) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'No url provided' });

    // Forward range headers for video seeking support
    const headers = {};
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      headers,
      validateStatus: (s) => s < 400,
    });

    // Forward relevant headers from upstream
    const fwd = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
    fwd.forEach((h) => {
      if (response.headers[h]) res.set(h, response.headers[h]);
    });

    res.status(response.status).send(Buffer.from(response.data));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
