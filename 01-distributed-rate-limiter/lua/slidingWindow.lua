-- KEYS[1] = current window key, KEYS[2] = previous window key
-- ARGV[1] = limit, ARGV[2] = elapsed fraction (0..1), ARGV[3] = ttl seconds
local limit   = tonumber(ARGV[1])
local elapsed = tonumber(ARGV[2])
local ttl     = tonumber(ARGV[3])

local curr = tonumber(redis.call('GET', KEYS[1]) or '0')
local prev = tonumber(redis.call('GET', KEYS[2]) or '0')

local estimated = curr + prev * (1 - elapsed)

if estimated >= limit then
  return {0, math.floor(estimated)}   -- blocked
end

redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ttl)
return {1, math.floor(estimated) + 1} -- allowed