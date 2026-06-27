const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  if (res.status === 204) return null;
  return res.json();
}

export { checkLimitRaw } from "../utils/loadSimulator";

export const api = {
  listKeys:   ()           => req("GET",    "/keys"),
  createKey:  (data)       => req("POST",   "/keys", data),
  deleteKey:  (key)        => req("DELETE", `/keys/${key}`),
  updateKey:  (key, data)  => req("PUT",    `/keys/${key}`, data),
  checkLimit: (data)       => req("POST",   "/check", data),
  resetMetrics: ()         => req("DELETE", "/metrics/reset"),
};
