const cron = require('node-cron');
const { readJSON, writeJSON } = require('./jsonStore');
const { publishReel } = require('./instagram');

let task = null;

const PUBLISH_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

function startScheduler() {
  // On startup, recover any stuck "publishing" reels immediately
  try {
    const store = readJSON('reels.json');
    if (store && store.reels) {
      let changed = false;
      store.reels.forEach((r) => {
        if (r.status === 'publishing') {
          r.status = 'failed';
          r.failReason = 'Server restarted during publishing';
          r.updatedAt = new Date().toISOString();
          changed = true;
          console.log(`Recovered stuck reel ${r.id} on startup`);
        }
      });
      if (changed) writeJSON('reels.json', store);
    }
  } catch (err) {
    console.error('Scheduler startup recovery error:', err.message);
  }

  task = cron.schedule('* * * * *', async () => {
    try {
      const store = readJSON('reels.json');
      if (!store || !store.reels) return;

      const now = new Date();
      let changed = false;

      // Recover stuck "publishing" reels (older than 10 min)
      store.reels.forEach((r) => {
        if (r.status === 'publishing') {
          const updatedAt = new Date(r.updatedAt || r.createdAt);
          if (now - updatedAt > PUBLISH_TIMEOUT_MS) {
            console.log(`Recovering stuck reel ${r.id} - publishing for >10 min`);
            r.status = 'failed';
            r.failReason = 'Publishing timed out';
            r.updatedAt = now.toISOString();
            changed = true;
          }
        }
      });

      // Find due reels
      const dueReels = store.reels.filter(
        (r) => r.status === 'scheduled' && new Date(r.schedule?.scheduledTime) <= now
      );

      if (dueReels.length === 0) {
        if (changed) writeJSON('reels.json', store);
        return;
      }

      for (const reel of dueReels) {
        try {
          console.log(`Publishing reel ${reel.id} (${reel.originalFileName})...`);
          reel.status = 'publishing';
          reel.updatedAt = new Date().toISOString();
          writeJSON('reels.json', store);

          const mediaId = await publishReel(reel);
          reel.status = 'posted';
          reel.instagramMediaId = mediaId;
          reel.postedAt = new Date().toISOString();
          console.log(`Reel ${reel.id} posted successfully (mediaId: ${mediaId})`);
        } catch (err) {
          const errMsg = err?.response?.data?.error?.message || err?.message || String(err);
          console.error(`Failed to publish reel ${reel.id}:`, errMsg);
          reel.status = 'failed';
          reel.failReason = errMsg;
        }
        reel.updatedAt = new Date().toISOString();
        writeJSON('reels.json', store);
      }
    } catch (err) {
      console.error('Scheduler tick error:', err.message || err);
    }
  });

  console.log('Scheduler started - checking for due reels every minute');
}

function stopScheduler() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startScheduler, stopScheduler };
