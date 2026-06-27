import { useState, useEffect } from "react";
import { Plus, Trash2, Copy, CheckCheck, Key, ShieldCheck } from "lucide-react";
import { api } from "../hooks/useApi";

const ALGORITHMS = ["sliding_window", "token_bucket", "fixed_window"];

const PRESETS = [
  { label: "Free · 10/min", limit: 10, window: 60, algorithm: "sliding_window" },
  { label: "Pro · 100/min", limit: 100, window: 60, algorithm: "token_bucket" },
  { label: "Enterprise · 1000/min", limit: 1000, window: 60, algorithm: "fixed_window" },
];

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button onClick={copy} className="text-zinc-500 hover:text-zinc-300 transition-colors duration-150">
      {copied ? <CheckCheck size={11} className="text-emerald-400" /> : <Copy size={11} />}
    </button>
  );
}

export function KeysPanel() {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "", algorithm: "sliding_window", limit: 100, window: 60,
  });

  const load = async () => {
    try {
      const data = await api.listKeys();
      setKeys(data);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.createKey({ ...form, limit: +form.limit, window: +form.window });
      setForm({ name: "", algorithm: "sliding_window", limit: 100, window: 60 });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (p) => {
    setForm((f) => ({
      ...f,
      name: p.label.split(" · ")[0],
      limit: p.limit,
      window: p.window,
      algorithm: p.algorithm
    }));
  };

  const remove = async (key) => {
    if (!confirm("Delete this key?")) return;
    await api.deleteKey(key);
    await load();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* API Keys Table (Left 2 Columns) */}
      <div className="panel lg:col-span-2">
        <div className="panel-header">
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} className="text-zinc-400" />
            <p className="section-label">Active API keys ({keys.length})</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          {keys.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 font-mono text-xs">
              NO ACTIVE API KEYS FOUND
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 text-zinc-500 text-[10px] font-mono">
                  <th className="py-2.5 px-4 font-medium uppercase">Name</th>
                  <th className="py-2.5 px-4 font-medium uppercase">API Key Token</th>
                  <th className="py-2.5 px-4 font-medium uppercase">Algorithm</th>
                  <th className="py-2.5 px-4 font-medium uppercase text-right">Limit & Window</th>
                  <th className="py-2.5 px-4 font-medium uppercase text-center w-12">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900/60 text-xs">
                {keys.map((k) => (
                  <tr key={k.api_key} className="hover:bg-zinc-900/10">
                    <td className="py-3 px-4 font-medium text-zinc-300">{k.name}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-zinc-500 font-mono select-all">
                          {k.api_key.slice(0, 8)}...{k.api_key.slice(-4)}
                        </span>
                        <CopyButton text={k.api_key} />
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-400 capitalize">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-850 text-[10px] text-zinc-400">
                        {k.algorithm?.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-zinc-300">
                      {k.limit} req / {k.window}s
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => remove(k.api_key)}
                        className="text-zinc-650 hover:text-red-400 transition-colors duration-150"
                        title="Delete key"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Creation Form (Right 1 Column) */}
      <div className="panel lg:col-span-1">
        <div className="panel-header">
          <div className="flex items-center gap-2">
            <Key size={14} className="text-zinc-400" />
            <p className="section-label">Create API key</p>
          </div>
        </div>

        <div className="p-4 space-y-4">
          <div>
            <p className="text-[10px] font-mono text-zinc-500 uppercase mb-2">Tier Presets</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="text-[10px] font-mono px-2 py-0.5 rounded border border-zinc-800/80 bg-[#09090b] text-zinc-450 hover:text-zinc-200 hover:border-zinc-700 transition-colors duration-150"
                >
                  {p.label.split(" · ")[0]}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={create} className="space-y-3">
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase text-zinc-550">Name</label>
              <input
                className="input"
                placeholder="e.g. telemetry-consumer"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase text-zinc-550">Rate Limiter Algorithm</label>
              <select
                className="input cursor-pointer"
                value={form.algorithm}
                onChange={(e) => setForm({ ...form, algorithm: e.target.value })}
              >
                {ALGORITHMS.map((a) => (
                  <option key={a} value={a}>
                    {a.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-zinc-550">Max Requests</label>
                <input
                  type="number" min={1} max={100000}
                  className="input font-mono"
                  placeholder="100"
                  value={form.limit}
                  onChange={(e) => setForm({ ...form, limit: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-zinc-550">Window (seconds)</label>
                <input
                  type="number" min={1} max={86400}
                  className="input font-mono"
                  placeholder="60"
                  value={form.window}
                  onChange={(e) => setForm({ ...form, window: e.target.value })}
                  required
                />
              </div>
            </div>

            {error && <p className="text-red-400 font-mono text-[11px] mt-1">{error}</p>}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-2 font-mono uppercase py-2">
              <Plus size={13} /> {loading ? "Creating…" : "Generate key"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
