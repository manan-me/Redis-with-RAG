# Distributed Rate Limiter (Node.js + Redis Lua + Nginx)

A fault-tolerant, distributed API rate limiter built with **Node.js**, **Express**, **Redis**, and **Nginx**. It uses atomic **Lua scripts** inside Redis to prevent race conditions under high concurrency and enforces a shared global request limit across multiple load-balanced server instances.

---

## Architecture

```text
                        +---> Node Instance 1 (Port 3001) ---+
                        |                                    |
Client ---> Nginx (:8080) ---> Node Instance 2 (Port 3002) ---> Redis (:6379)
                        |                                    |  (Atomic Lua)
                        +---> Node Instance 3 (Port 3003) ---+