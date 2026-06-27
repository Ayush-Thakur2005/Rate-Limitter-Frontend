<div align="center">

<h1>Distributed Rate Limiter as a Service</h1>

<p>A production-grade rate limiting service built to understand what actually happens under the hood — not just copy a Redis snippet and move on.</p>

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?style=for-the-badge&logo=vercel)](https://rate-limitter-frontend-five.vercel.app)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?style=for-the-badge&logo=render)](https://render.com)
[![Redis](https://img.shields.io/badge/Redis-Upstash-00C896?style=for-the-badge&logo=redis)](https://upstash.com)
[![GitHub](https://img.shields.io/badge/GitHub-Repo-181717?style=for-the-badge&logo=github)](https://github.com/Ayush-Thakur2005/Rate-Limitter-Frontend)

<img src="https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white"/>
<img src="https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB"/>
<img src="https://img.shields.io/badge/Redis-DC382D?style=flat&logo=redis&logoColor=white"/>
<img src="https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white"/>
<img src="https://img.shields.io/badge/nginx-009639?style=flat&logo=nginx&logoColor=white"/>
<img src="https://img.shields.io/badge/Python-3776AB?style=flat&logo=python&logoColor=white"/>

</div>

---

## What this is

A standalone rate limiting service with three algorithms, a real-time React dashboard, multi-tenant API key management, and a load simulation engine. Three stateless FastAPI instances sit behind nginx and share all state through Redis — which is what distributed actually means in practice.

Built in one week during vacation to go deep on distributed systems concepts rather than just reading about them.

**Live at:** [rate-limitter-frontend-five.vercel.app](https://rate-limitter-frontend-five.vercel.app)

---

## The hard engineering problem

Sliding window rate limiting has a race condition that most tutorials skip.

Two instances read the same counter simultaneously. Both see capacity available. Both allow the request. The limit is breached without either instance knowing. This is a TOCTOU (Time Of Check To Time Of Use) race condition.

The fix is an atomic Lua script that executes entirely on the Redis server side:

```lua
local key          = KEYS[1]
local now          = tonumber(ARGV[1])
local window       = tonumber(ARGV[2])
local limit        = tonumber(ARGV[3])
local window_start = now - window

redis.call('ZREMRANGEBYSCORE', key, 0, window_start)
local count = redis.call('ZCARD', key)

if count < limit then
    redis.call('ZADD', key, now, now)
    redis.call('EXPIRE', key, window + 1)
    return 1
end
return 0
```

Redis executes Lua scripts atomically. The entire read-check-write happens as one indivisible operation. No gap. No race.

---

## Algorithms

| Algorithm | Memory | Accuracy | How it works |
|-----------|--------|----------|--------------|
| Fixed Window | O(1) | Moderate | Counts requests per time bucket. Simple but has a boundary burst problem — a user can double the limit by firing requests at the end and start of two adjacent windows. |
| Token Bucket | O(1) | High | Bucket refills at a fixed rate. Handles burst traffic smoothly because unused capacity accumulates as tokens. |
| Sliding Window | O(n) | Highest | Stores every request timestamp in a Redis sorted set. Removes expired entries on each check. No boundary problem, higher memory cost. |

---

## Architecture

```
Client apps
      │
      ▼
nginx  (port 8000)           load balancer, round-robin
      │
      ├── FastAPI instance 1
      ├── FastAPI instance 2  stateless, zero shared local state
      └── FastAPI instance 3
                │
                ▼
          Redis (Upstash)     single source of truth for all state
                │
                ▼
      Metrics collector       aggregates counters into dashboard feed
                │
                ▼
      React dashboard         WebSocket stream, updates every 500ms
```

All three FastAPI instances are completely stateless. Adding a fourth instance requires zero application code changes — you update the nginx upstream config and that is it. This is what horizontal scaling looks like in practice.

---

## Features

**Rate limiting engine**
- Three algorithms selectable per API key
- Atomic Lua scripts for race-condition-free enforcement
- Standard response headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`
- Webhook alerts on threshold breach

**Multi-tenant key management**
- Create, update, and revoke API keys
- Per-key algorithm, limit, and window configuration
- Tier presets: Free, Pro, Enterprise

**Real-time dashboard**
- Live RPS chart over last 60 seconds via WebSocket
- Block rate, allowed vs denied counters
- Algorithm distribution across active keys
- Top API keys by request volume

**Load simulation engine**
- Light, Medium, Heavy, Burst traffic profiles
- Shootout mode: runs all three algorithms in parallel to compare behavior
- Multi-tier mode: simulates multiple keys at different limit tiers simultaneously

---

## Quick start

**One command with Docker:**

```bash
git clone https://github.com/Ayush-Thakur2005/Rate-Limitter-Frontend
cd Rate-Limitter-Frontend
docker compose up --build
```

API runs at `http://localhost:8000` — dashboard at `http://localhost:3000`

**Local dev:**

```bash
# Terminal 1
redis-server

# Terminal 2
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

# Terminal 3
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

---

## API reference

**Create an API key**
```bash
curl -X POST http://localhost:8000/keys \
  -H "Content-Type: application/json" \
  -d '{"name": "my-service", "algorithm": "sliding_window", "limit": 100, "window": 60}'
```

**Check rate limit**
```bash
curl -X POST http://localhost:8000/check \
  -H "Content-Type: application/json" \
  -d '{"api_key": "<your-key>", "resource": "search"}'
```

Response:
```json
{
  "allowed": true,
  "limit": 100,
  "remaining": 99,
  "reset_after": 60.0,
  "retry_after": 0.0,
  "algorithm": "sliding_window"
}
```

---

## Benchmarks

Run with k6 against the local Docker stack:

```bash
# 1k RPS
k6 run -e API_KEY=<your-key> backend/k6/benchmark.js

# 5k RPS
k6 run -e API_KEY=<your-key> -e TARGET_RPS=5000 backend/k6/benchmark.js

# 10k RPS
k6 run -e API_KEY=<your-key> -e TARGET_RPS=10000 backend/k6/benchmark.js
```

---

## Project structure

```
├── backend/
│   ├── app/
│   │   ├── main.py                  FastAPI app factory and lifespan
│   │   ├── config.py                Settings via pydantic-settings
│   │   ├── api/routes/
│   │   │   ├── health.py            GET /health, GET /health/redis
│   │   │   ├── keys.py              CRUD /keys
│   │   │   ├── rate_limit.py        POST /check
│   │   │   └── metrics_ws.py        WS /ws/metrics
│   │   └── core/
│   │       ├── algorithms.py        Fixed Window, Token Bucket, Sliding Window + Lua
│   │       ├── key_store.py         API key persistence in Redis
│   │       ├── metrics.py           Metrics aggregation
│   │       └── redis_client.py      Connection pool
│   ├── tests/
│   ├── k6/benchmark.js              Load testing scripts
│   └── Dockerfile
├── frontend/
│   └── src/
│       ├── App.jsx                  Dashboard shell and routing
│       ├── components/              StatCard, RpsChart, TopKeysChart, AlgoChart
│       └── hooks/                   useMetrics (WebSocket), useApi
├── docker/nginx.conf                Load balancer config
├── docker-compose.yml               Full stack, one command
└── FAILURE_MODES.md                 Production failure analysis
```

---

## Failure modes

See [FAILURE_MODES.md](./FAILURE_MODES.md) for a full breakdown of what breaks, why, and how the system responds — covering Redis downtime, Lua timeouts, clock skew between instances, memory exhaustion, and more.

---

## Deploy your own

**Backend on Render:**
1. Connect GitHub repo, set root to `backend/`
2. Add environment variables: `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` from Upstash
3. Set region to match your Redis region to minimize latency

**Frontend on Vercel:**
1. Connect GitHub repo, set root to `frontend/`
2. Build command: `npm run build`, output: `dist`
3. Set `VITE_API_URL` and `VITE_WS_URL` to your Render backend URL

---

<div align="center">
Built by <a href="https://github.com/Ayush-Thakur2005">Ayush Thakur</a> · NMIMS Mumbai · 2026
</div>
