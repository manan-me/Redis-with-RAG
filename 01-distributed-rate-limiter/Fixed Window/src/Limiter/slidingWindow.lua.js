const fs = require('fs');
const path = require('path');
const Redis = require('ioredis');
const redis = new Redis();

// ioredis loads the script once and calls it with EVALSHA after that
redis.defineCommand('slidingWindow', {
  numberOfKeys: 2,
  lua: fs.readFileSync(path.join(__dirname, '../../../lua/slidingWindow.lua'), 'utf8'),
});

function slidingWindowLua({ limit, windowSec }) {
  return async (req, res, next) => {
    try {
      const nowMs = Date.now();
      const windowMs = windowSec * 1000;
      const currWindow = Math.floor(nowMs / windowMs);
      const elapsed = (nowMs % windowMs) / windowMs;

      const currKey = `rl:lua:${req.ip}:${currWindow}`;
      const prevKey = `rl:lua:${req.ip}:${currWindow - 1}`;

      const [allowed, count] = await redis.slidingWindow(
        currKey, prevKey, limit, elapsed, windowSec * 2
      );

      res.set('X-Ratelimit-Limit', String(limit));
      res.set('X-Ratelimit-Remaining', String(Math.max(0, limit - count)));

      if (allowed === 0) {
        res.set('Retry-After', String(windowSec));
        return res.status(429).json({ error: 'Too Many Requests' });
      }
      next();
    } catch (err) {
      next(); // fail open
    }
  };
}

module.exports = slidingWindowLua;