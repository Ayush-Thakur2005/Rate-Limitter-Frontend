const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const LOAD_PRESETS = [
  { id: "light",  label: "Light",  hits: 10,  durationSec: 10, mode: "steady", description: "10 req over 10s · 1 RPS" },
  { id: "medium", label: "Medium", hits: 30,  durationSec: 10, mode: "steady", description: "30 req over 10s · 3 RPS" },
  { id: "heavy",  label: "Heavy",  hits: 100, durationSec: 10, mode: "steady", description: "100 req over 10s · 10 RPS" },
  { id: "burst",  label: "Burst",  hits: 50,  durationSec: 0,  mode: "burst",  description: "50 parallel requests · instant spike" },
];

export const TENANT_PROFILES = [
  { id: "free",       label: "Free tier",       hits: 80,  weight: 3, color: "#f87171" },
  { id: "pro",        label: "Pro tier",        hits: 40,  weight: 2, color: "#fbbf24" },
  { id: "enterprise", label: "Enterprise tier", hits: 20,  weight: 1, color: "#34d399" },
];

export async function checkLimitRaw(data) {
  const start = Date.now();
  const res = await fetch(`${BASE}/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await res.json().catch(() => ({}));
  return {
    status: res.status,
    body,
    latency: Date.now() - start,
    instanceId: res.headers.get("X-Instance-Id") || "unknown",
    ts: new Date().toLocaleTimeString(),
  };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

export function summarizeResults(results) {
  if (!results.length) {
    return { total: 0, allowed: 0, blocked: 0, blockRate: "0.0", latency: {}, instances: {} };
  }

  const latencies = results.map((r) => r.latency).sort((a, b) => a - b);
  const allowed = results.filter((r) => r.body?.allowed).length;
  const instances = {};
  results.forEach((r) => {
    instances[r.instanceId] = (instances[r.instanceId] || 0) + 1;
  });

  return {
    total: results.length,
    allowed,
    blocked: results.length - allowed,
    blockRate: ((results.length - allowed) / results.length * 100).toFixed(1),
    latency: {
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
      avg: Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length),
      min: latencies[0],
      max: latencies[latencies.length - 1],
    },
    instances,
    results,
  };
}

export async function runSteadySimulation({ apiKey, resource, hits, durationSec, onProgress, signal }) {
  const results = [];
  const intervalMs = hits > 1 ? (durationSec * 1000) / (hits - 1) : 0;

  for (let i = 0; i < hits; i++) {
    if (signal?.aborted) break;
    const r = await checkLimitRaw({ api_key: apiKey, resource });
    results.push(r);
    onProgress?.({ completed: i + 1, total: hits, latest: r, results: [...results] });
    if (intervalMs > 0 && i < hits - 1) await sleep(intervalMs);
  }
  return summarizeResults(results);
}

export async function runBurstSimulation({ apiKey, resource, hits, concurrency = 10, onProgress, signal }) {
  const results = [];
  let completed = 0;

  const fireOne = async () => {
    if (signal?.aborted) return;
    const r = await checkLimitRaw({ api_key: apiKey, resource });
    results.push(r);
    completed++;
    onProgress?.({ completed, total: hits, latest: r, results: [...results] });
  };

  const batches = Math.ceil(hits / concurrency);
  for (let b = 0; b < batches; b++) {
    if (signal?.aborted) break;
    const batchSize = Math.min(concurrency, hits - b * concurrency);
    await Promise.all(Array.from({ length: batchSize }, fireOne));
  }
  return summarizeResults(results);
}

export async function runLoadSimulation({ apiKey, resource, hits, durationSec, mode, onProgress, signal }) {
  if (mode === "burst") {
    return runBurstSimulation({ apiKey, resource, hits, onProgress, signal });
  }
  return runSteadySimulation({ apiKey, resource, hits, durationSec, onProgress, signal });
}

export async function runAlgoComparison({ keys, resource, preset, onProgress, signal }) {
  const comparisons = [];
  for (const key of keys) {
    if (signal?.aborted) break;
    onProgress?.({ phase: "running", algorithm: key.algorithm });
    const summary = await runLoadSimulation({
      apiKey: key.api_key,
      resource: `${resource}-${key.algorithm}`,
      hits: preset.hits,
      durationSec: preset.durationSec,
      mode: preset.mode,
      signal,
    });
    comparisons.push({ ...key, summary });
  }
  return comparisons;
}

export async function runTenantStress({ tenants, durationSec = 10, onProgress, signal }) {
  const allResults = [];
  const perTenant = {};

  const tasks = tenants.flatMap((t) =>
    Array.from({ length: t.hits }, () => async () => {
      if (signal?.aborted) return;
      const r = await checkLimitRaw({ api_key: t.api_key, resource: `tenant-${t.tier}` });
      allResults.push({ ...r, tier: t.tier, tierLabel: t.label });
      if (!perTenant[t.tier]) perTenant[t.tier] = [];
      perTenant[t.tier].push(r);
      onProgress?.({
        completed: allResults.length,
        total: tenants.reduce((s, x) => s + x.hits, 0),
        perTenant: Object.fromEntries(
          Object.entries(perTenant).map(([k, v]) => [k, summarizeResults(v)])
        ),
      });
    })
  );

  const intervalMs = tasks.length > 1 ? (durationSec * 1000) / (tasks.length - 1) : 0;
  for (let i = 0; i < tasks.length; i++) {
    if (signal?.aborted) break;
    await tasks[i]();
    if (intervalMs > 0 && i < tasks.length - 1) await sleep(intervalMs);
  }

  return {
    overall: summarizeResults(allResults),
    perTenant: Object.fromEntries(
      Object.entries(perTenant).map(([k, v]) => [k, summarizeResults(v)])
    ),
    results: allResults,
  };
}
