const Redis = require("ioredis");
const redisClient = new Redis();

function fixedWindow({ limit, windowSec }) {
  return async (req, res, next) => {
    try {
      const windowId = Math.floor(Date.now() / 1000 / windowSec);
      const key = `rl:fw:${req.ip}:${windowId}`;

      const count = await redisClient.incr(key);
      if (count === 1) {
        await redisClient.expire(key, windowSec);
      }

      res.set("X-Ratelimit-Limit", String(limit));
      res.set("X-Ratelimit-Remaining", String(Math.max(0, limit - count)));

      if (count > limit) {
        res.set("Retry-After", String(secondsLeft));
        return res.status(429).send("Too Many Requests");
      }

      next();
    } catch (error) {
      next();
    }
  };
}

module.exports = fixedWindow;
