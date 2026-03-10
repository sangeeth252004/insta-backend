const axios = require('axios');

const GRAPH_API = 'https://graph.facebook.com/v21.0';

function getCredentials() {
  const accessToken = process.env.IG_ACCESS_TOKEN;
  const igUserId = process.env.IG_USER_ID;
  if (!accessToken || !igUserId) {
    throw new Error('Instagram credentials not configured. Set IG_ACCESS_TOKEN and IG_USER_ID in .env');
  }
  return { accessToken, igUserId };
}

function extractError(err) {
  // Facebook API returns errors in err.response.data.error.message
  if (err?.response?.data?.error?.message) {
    return err.response.data.error.message;
  }
  return err?.message || String(err);
}

async function createMediaContainer(videoUrl, caption) {
  const { igUserId, accessToken } = getCredentials();

  try {
    console.log(`Creating media container for video: ${videoUrl.substring(0, 80)}...`);
    const res = await axios.post(`${GRAPH_API}/${igUserId}/media`, {
      media_type: 'REELS',
      video_url: videoUrl,
      caption,
      access_token: accessToken,
    });
    console.log(`Container created: ${res.data.id}`);
    return res.data.id;
  } catch (err) {
    throw new Error(`Failed to create media container: ${extractError(err)}`);
  }
}

async function waitForContainerReady(containerId) {
  const { accessToken } = getCredentials();
  const maxAttempts = 30; // 30 * 10s = 5 min max

  console.log(`Waiting for container ${containerId} to be ready...`);

  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await axios.get(`${GRAPH_API}/${containerId}`, {
        params: { fields: 'status_code,status', access_token: accessToken },
      });
      const statusCode = res.data.status_code;
      console.log(`  Attempt ${i + 1}/${maxAttempts}: status=${statusCode}`);

      if (statusCode === 'FINISHED') return true;
      if (statusCode === 'ERROR' || statusCode === 'EXPIRED') {
        const detail = res.data.status || statusCode;
        throw new Error(`Instagram rejected the video: ${detail}`);
      }
    } catch (err) {
      if (err.message.startsWith('Instagram rejected')) throw err;
      console.error(`  Polling error: ${extractError(err)}`);
    }
    await new Promise((r) => setTimeout(r, 10000));
  }
  throw new Error('Instagram video processing timed out after 5 minutes');
}

async function publishMedia(containerId) {
  const { igUserId, accessToken } = getCredentials();

  try {
    console.log(`Publishing container ${containerId}...`);
    const res = await axios.post(`${GRAPH_API}/${igUserId}/media_publish`, {
      creation_id: containerId,
      access_token: accessToken,
    });
    console.log(`Published! Media ID: ${res.data.id}`);
    return res.data.id;
  } catch (err) {
    throw new Error(`Failed to publish: ${extractError(err)}`);
  }
}

async function publishReel(reel) {
  const videoUrl = reel.editedCloudinaryUrl || reel.cloudinaryUrl;
  console.log(`\n=== Publishing reel: ${reel.originalFileName} ===`);
  const containerId = await createMediaContainer(videoUrl, reel.caption || '');
  await waitForContainerReady(containerId);
  const mediaId = await publishMedia(containerId);
  console.log(`=== Reel published successfully ===\n`);
  return mediaId;
}

function isConnected() {
  return !!(process.env.IG_ACCESS_TOKEN && process.env.IG_USER_ID);
}

module.exports = {
  publishReel,
  isConnected,
  getCredentials,
};
