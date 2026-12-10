const Redis = require("ioredis");
const redisClient = new Redis();

function slidingWindow({ limit, windowSec }) {
  return async (req, res, next) => {
    try {
      const currTimeMil = Date.now();
      const WindowSecMil = windowSec * 1000;
      const currentWindowId = Math.floor(currTimeMil / WindowSecMil);
      const elpsed = (currTimeMil % WindowSecMil) / WindowSecMil;

      const currentKey = `sw:rl:${req.ip}:${currentWindowId}`;
      const previousKey = `sw:rl:${req.ip}:${currentWindowId - 1}`;

      const [currC, preC] = await Promise.all([
        redisClient.get(currentKey),
        redisClient.get(previousKey),
      ]);

      const currCount = parseInt(currC || "0", 10);
      const preCount = parseInt(preC || "0", 10);

      const estimated = currCount + preCount * (1 - elpsed);

      if (estimated >= limit) {
        return res.status(429).json({ error: "Too Many Requests" });
      }

      await redisClient.incr(currentKey);
      await redisClient.expire(currentKey, windowSec * 2);
      next();
    } catch (error) {
      console.error("Rate limiter error:", error); // Debugging ke liye
      next();
    }
  };
}

module.exports = slidingWindow;