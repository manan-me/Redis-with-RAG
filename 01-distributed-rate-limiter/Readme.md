# Distributed Rate Limiter

A rate limiter for Express APIs, built on Redis. It uses a sliding window counter and a Lua script so the limit check and the counter update happen atomically, even when several servers share the same limiter.

Built to understand what actually breaks when a "simple counter" runs on multiple servers under concurrent load.

## Architecture

```mermaid
flowchart LR
  C[Client] --> N[nginx]
  N --> A1[Node :3001]
  N --> A2[Node :3002]
  N --> A3[Node :3003]
  A1 --> R[(Redis)]
  A2 --> R
  A3 --> R
```

- Every request passes through rate limiter middleware before reaching the route.
- All Node instances share one Redis, so they share one counter per client.
- If a client goes over the limit, the middleware returns `429 Too Many Requests` with `X-Ratelimit-Limit`, `X-Ratelimit-Remaining` and `Retry-After` headers.
- If Redis is unreachable, the limiter fails open (requests are allowed) so a limiter outage doesn't take down the API.

## Algorithm: sliding window counter

Estimated requests in the rolling window:

```
estimated = current_window_count + previous_window_count * (1 - elapsed_fraction)
```

Request is blocked when `estimated >= limit`.

Why this one:
- Fixed window lets up to 2x the limit through at window boundaries.
- Sliding window log is accurate but stores a timestamp per request (high memory).
- Sliding window counter keeps just two counters per client. It is an approximation, but a cheap and close one.

## Why Lua

A plain version does `GET`, compares, then `INCR` as separate calls. Under concurrency, many requests read the same count before any of them increments it, so more than the limit gets through (a race condition).

`lua/slidingWindow.lua` does the read, the check and the increment in one script. Redis runs a script without interleaving other commands, so the check and update are atomic. The script is loaded once and called by hash (`EVALSHA`) via ioredis `defineCommand`.

## Benchmarks

Setup: limit = 5 requests per 10 seconds, 100 concurrent requests sent at once, Redis flushed between runs.
Test: `node tests/race-test.js <url>`

| Version | Servers | Sent | Allowed | Over the limit |
|---|---|---|---|---|
| Fixed window | 1 | 100 | TODO | TODO |
| Sliding window, naive (GET then INCR) | 1 | 100 | TODO | TODO |
| Sliding window, Lua | 1 | 100 | TODO | TODO |
| Sliding window, Lua | 3 (behind nginx) | 100 | TODO | TODO |
| Per-server in-memory counter (for comparison) | 3 (behind nginx) | 100 | TODO | TODO |

Results are from my machine; see `docs/benchmarks.md` for raw runs.

What the numbers show:
- TODO: how far the naive version leaked past the limit of 5.
- TODO: the Lua version allows exactly 5, every run.
- TODO: the 3-server run still allows 5, because state lives in one Redis.

## Project structure

```
src/
  server.js
  limiter/
    fixedWindow.js
    slidingWindowNaive.js
    slidingWindowLua.js
lua/
  slidingWindow.lua
tests/
  race-test.js
docs/
  benchmarks.md
docker-compose.yml
```

## Run it

Requirements: Node 18+, Docker.

```bash
# start Redis (and nginx, if configured)
docker compose up -d

# install and run one instance
npm install
npm start

# run several instances for the distributed test
PORT=3001 node src/server.js
PORT=3002 node src/server.js
PORT=3003 node src/server.js
```

Routes:
- `/fixed` fixed window limiter
- `/naive` sliding window, non-atomic (shows the race)
- `/lua` sliding window, atomic via Lua

Run the concurrency test:

```bash
node tests/race-test.js http://localhost:3000/naive
node tests/race-test.js http://localhost:3000/lua
```

## Known limitations and next steps

- The window position is computed from each Node server's own clock. With clock drift between servers, results can differ slightly. Fix: use Redis `TIME` inside the Lua script.
- Rate-limit key is the client IP. Behind a proxy this needs `X-Forwarded-For` handling (or an API key / user id).
- In Redis Cluster, both window keys must land in the same slot (use a hash tag in the key).
- Limits are hard-coded per route; per-endpoint rules from a config file are not implemented yet.