import { useState, useRef, useEffect } from "react";
import {
  Play, Square, Gauge, GitCompare, Users, MousePointer, FlaskConical, Terminal
} from "lucide-react";
import { api } from "../hooks/useApi";
import { checkLimitRaw } from "../utils/loadSimulator";
import {
  LOAD_PRESETS, TENANT_PROFILES,
  runLoadSimulation, runAlgoComparison, runTenantStress,
} from "../utils/loadSimulator";
import { SimulationResults, ResponseLog, ProgressBar } from "./SimulationResults";

const LAB_MODES = [
  { id: "sim",    label: "Load Sim", icon: Gauge, desc: "Steady/Burst load simulation to evaluate SLOs." },
  { id: "manual", label: "Manual", icon: MousePointer, desc: "Fire manual requests to test rate limit boundaries." },
  { id: "algo",   label: "Shootout", icon: GitCompare, desc: "Compare multiple algorithms under the same load." },
  { id: "tenant", label: "Multi-Tier", icon: Users, desc: "Stress test noisy-neighbor multi-tenant scenarios." },
];

export function LoadLab() {
  const [mode, setMode] = useState("sim");
  const [keys, setKeys] = useState([]);
  const [apiKey, setApiKey] = useState("");
  const [resource, setResource] = useState("load-test");
  const [preset, setPreset] = useState(LOAD_PRESETS[1].id);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [summary, setSummary] = useState(null);
  const [log, setLog] = useState([]);
  const [algoResults, setAlgoResults] = useState(null);
  const [tenantResults, setTenantResults] = useState(null);
  const [manualCount, setManualCount] = useState(1);
  const abortRef = useRef(null);

  useEffect(() => {
    api.listKeys().then(setKeys).catch(() => {});
  }, []);

  // Update selected api key automatically when keys load if none is selected
  useEffect(() => {
    if (keys.length > 0 && !apiKey) {
      setApiKey(keys[0].api_key);
    }
  }, [keys, apiKey]);

  const selectedPreset = LOAD_PRESETS.find((p) => p.id === preset) || LOAD_PRESETS[1];

  const stop = () => {
    abortRef.current?.abort();
    setRunning(false);
  };

  const runSim = async () => {
    if (!apiKey.trim()) return;
    abortRef.current = new AbortController();
    setRunning(true);
    setSummary(null);
    setLog([]);
    setProgress({ completed: 0, total: selectedPreset.hits });

    try {
      const result = await runLoadSimulation({
        apiKey: apiKey.trim(),
        resource,
        hits: selectedPreset.hits,
        durationSec: selectedPreset.durationSec,
        mode: selectedPreset.mode,
        signal: abortRef.current.signal,
        onProgress: (p) => {
          setProgress(p);
          setLog(p.results.slice().reverse());
        },
      });
      setSummary(result);
    } catch (e) {
      if (e.name !== 'AbortError') {
        alert(e.message);
      }
    } finally {
      setRunning(false);
    }
  };

  const runManual = async () => {
    if (!apiKey.trim()) return;
    setRunning(true);
    const results = [];
    for (let i = 0; i < manualCount; i++) {
      try {
        const r = await checkLimitRaw({ api_key: apiKey.trim(), resource });
        results.push(r);
      } catch (e) {
        results.push({ error: e.message, ts: new Date().toLocaleTimeString() });
      }
    }
    setLog(results.reverse());
    setRunning(false);
  };

  const runAlgo = async () => {
    const algoKeys = keys.filter((k) =>
      ["fixed_window", "token_bucket", "sliding_window"].includes(k.algorithm)
    );
    if (algoKeys.length < 2) {
      alert("Please create at least 2 API keys with different algorithms first.");
      return;
    }
    const unique = [];
    const seen = new Set();
    for (const k of algoKeys) {
      if (!seen.has(k.algorithm)) { seen.add(k.algorithm); unique.push(k); }
    }

    abortRef.current = new AbortController();
    setRunning(true);
    setAlgoResults(null);

    try {
      const comparisons = await runAlgoComparison({
        keys: unique.slice(0, 3),
        resource: "algo-compare",
        preset: selectedPreset,
        signal: abortRef.current.signal,
        onProgress: () => {},
      });
      setAlgoResults(comparisons);
    } catch (e) {
      if (e.name !== 'AbortError') {
        alert(e.message);
      }
    } finally {
      setRunning(false);
    }
  };

  const runTenant = async () => {
    if (keys.length < 2) {
      alert("Please create at least 2 API keys with different limits (e.g. 10/min vs 100/min).");
      return;
    }
    const sorted = [...keys].sort((a, b) => a.limit - b.limit).slice(0, 3);
    const tenants = sorted.map((k, i) => ({
      api_key: k.api_key,
      tier: TENANT_PROFILES[i]?.id || `tier-${i}`,
      label: k.name || TENANT_PROFILES[i]?.label || `Tier ${i + 1}`,
      hits: TENANT_PROFILES[i]?.hits || 30,
    }));

    abortRef.current = new AbortController();
    setRunning(true);
    setTenantResults(null);
    setProgress({ completed: 0, total: tenants.reduce((s, t) => s + t.hits, 0) });

    try {
      const result = await runTenantStress({
        tenants,
        durationSec: 10,
        signal: abortRef.current.signal,
        onProgress: (p) => setProgress(p),
      });
      setTenantResults(result);
    } catch (e) {
      if (e.name !== 'AbortError') {
        alert(e.message);
      }
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* LEFT COLUMN: Controls & Config */}
      <div className="panel lg:col-span-1">
        <div className="panel-header">
          <div className="flex items-center gap-2">
            <FlaskConical size={14} className="text-zinc-400" />
            <p className="section-label">Simulation Controller</p>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Mode Selector Segmented Control */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-zinc-550">Testing Mode</label>
            <div className="grid grid-cols-2 gap-1 bg-[#09090b] border border-zinc-850 p-0.5 rounded">
              {LAB_MODES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setMode(id);
                    setSummary(null);
                    setAlgoResults(null);
                    setTenantResults(null);
                    setLog([]);
                    setProgress(null);
                  }}
                  disabled={running}
                  className={`flex items-center justify-center gap-1.5 py-1 px-2 rounded-sm text-[10px] font-mono transition-all duration-150 ${
                    mode === id
                      ? "bg-zinc-800 text-zinc-100 font-medium"
                      : "text-zinc-500 hover:text-zinc-350 hover:bg-zinc-900/30"
                  }`}
                >
                  <Icon size={11} />
                  <span>{label.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Mode Description text */}
          <div className="p-2.5 bg-zinc-900/25 border border-zinc-850/50 rounded font-mono text-[10px] text-zinc-500 leading-normal">
            {LAB_MODES.find((m) => m.id === mode)?.desc}
          </div>

          <div className="border-t border-zinc-900/60 pt-3 space-y-3">
            {/* Target Keys (Manual and Sim) */}
            {(mode === "manual" || mode === "sim") && (
              <>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-550">Target API key</label>
                  <KeySelect keys={keys} value={apiKey} onChange={setApiKey} />
                </div>
                
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 space-y-1">
                    <label className="text-[10px] font-mono uppercase text-zinc-550">Namespace</label>
                    <input
                      className="input font-mono"
                      placeholder="load-test"
                      value={resource}
                      onChange={(e) => setResource(e.target.value)}
                    />
                  </div>
                  {mode === "manual" && (
                    <div className="col-span-1 space-y-1">
                      <label className="text-[10px] font-mono uppercase text-zinc-550">Count</label>
                      <input
                        type="number" min={1} max={50}
                        className="input font-mono"
                        value={manualCount}
                        onChange={(e) => setManualCount(+e.target.value)}
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Load Profile Presets (Sim and Algo Shootout) */}
            {(mode === "sim" || mode === "algo") && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-zinc-550">Traffic Profile</label>
                <div className="space-y-1">
                  {LOAD_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setPreset(p.id)}
                      disabled={running}
                      className={`w-full p-2 text-left rounded border transition-colors duration-150 flex items-center justify-between ${
                        preset === p.id
                          ? "border-zinc-700 bg-zinc-900 text-zinc-200"
                          : "border-zinc-850 hover:border-zinc-800 bg-[#09090b] text-zinc-450"
                      }`}
                    >
                      <span className="text-[11px] font-mono font-medium">{p.label.toUpperCase()}</span>
                      <span className="text-[9px] font-mono text-zinc-500">{p.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Multi-Tenant targets display */}
            {mode === "tenant" && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-zinc-550">Simulated Tenants</label>
                <div className="space-y-1">
                  {keys.length > 0 ? (
                    [...keys].sort((a, b) => a.limit - b.limit).slice(0, 3).map((k, i) => (
                      <div key={k.api_key} className="p-2 border border-zinc-850 bg-[#09090b] rounded font-mono text-[10px] flex items-center justify-between">
                        <span className="text-zinc-350">{k.name}</span>
                        <span className="text-zinc-500 uppercase">{k.algorithm?.replace(/_/g, " ")} ({k.limit} lim)</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[10px] font-mono text-zinc-500">Create at least 2 API keys in the Keys tab first.</p>
                  )}
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="pt-2">
              {!running ? (
                <button
                  onClick={
                    mode === "manual" ? runManual :
                    mode === "sim" ? runSim :
                    mode === "algo" ? runAlgo : runTenant
                  }
                  disabled={mode !== "algo" && mode !== "tenant" && !apiKey.trim()}
                  className="btn-primary w-full py-2 font-mono uppercase text-xs"
                >
                  <Play size={11} />
                  <span>Start Simulation</span>
                </button>
              ) : (
                <button onClick={stop} className="btn-danger w-full py-2 font-mono uppercase text-xs">
                  <Square size={11} />
                  <span>Abort Run</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Results & Real-Time Console */}
      <div className="lg:col-span-2 space-y-4">
        {/* Progress header if running */}
        {progress && running && (
          <div className="panel p-4 bg-[#0e0e11]">
            <ProgressBar completed={progress.completed} total={progress.total} running={running} />
          </div>
        )}

        {/* Sim Results */}
        {summary && mode === "sim" && (
          <SimulationResults summary={summary} />
        )}

        {/* Algo shootout comparison table */}
        {algoResults && (
          <div className="panel bg-[#0e0e11]">
            <div className="panel-header">
              <div className="flex items-center gap-2">
                <Terminal size={14} className="text-zinc-400" />
                <p className="section-label">shootout comparative matrix</p>
              </div>
              <span className="font-mono text-[9px] text-zinc-500">{selectedPreset.label.toUpperCase()} LOAD PROFILE</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px] font-mono">
                <thead>
                  <tr className="border-b border-zinc-800/80 text-zinc-500 text-[10px]">
                    <th className="py-2.5 px-4 font-medium uppercase">Algorithm</th>
                    <th className="py-2.5 px-4 font-medium uppercase text-right">Allowed</th>
                    <th className="py-2.5 px-4 font-medium uppercase text-right">Blocked</th>
                    <th className="py-2.5 px-4 font-medium uppercase text-right">Block %</th>
                    <th className="py-2.5 px-4 font-medium uppercase text-right">P50</th>
                    <th className="py-2.5 px-4 font-medium uppercase text-right">P99</th>
                    <th className="py-2.5 px-4 font-medium uppercase text-center w-16">SLO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900 text-xs">
                  {algoResults.map((r) => {
                    const s = r.summary;
                    const slo = s.latency.p99 <= 100;
                    return (
                      <tr key={r.algorithm} className="hover:bg-zinc-900/10">
                        <td className="py-2.5 px-4 font-medium text-zinc-200 capitalize">
                          {r.algorithm.replace(/_/g, " ")}
                        </td>
                        <td className="py-2.5 px-4 text-right text-emerald-450 font-mono">{s.allowed}</td>
                        <td className="py-2.5 px-4 text-right text-red-450 font-mono">{s.blocked}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-zinc-400">{s.blockRate}%</td>
                        <td className="py-2.5 px-4 text-right font-mono text-zinc-450">{s.latency.p50}ms</td>
                        <td className="py-2.5 px-4 text-right font-mono text-zinc-450">{s.latency.p99}ms</td>
                        <td className="py-2.5 px-4 text-center">
                          <span className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold ${
                            slo ? "bg-emerald-950/20 text-emerald-400 border border-emerald-900/30" 
                                : "bg-red-950/20 text-red-400 border border-red-900/30"
                          }`}>
                            {slo ? "PASS" : "FAIL"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="p-3 border-t border-zinc-800/80 font-mono text-[9px] text-zinc-550 leading-relaxed">
              <span className="text-zinc-400 font-medium">ANALYSIS:</span> Sliding window provides precise rate limiting at high storage overhead. Token bucket provides burst tolerance. Fixed window incurs boundary spikes but has lowest Redis complexity.
            </div>
          </div>
        )}

        {/* Tenant stress results matrix */}
        {tenantResults && (
          <div className="panel bg-[#0e0e11] space-y-4 p-4">
            <p className="section-label">Multi-Tenant Stress Isolation Matrix</p>
            <SimulationResults summary={tenantResults.overall} compact />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {Object.entries(tenantResults.perTenant).map(([tier, s]) => (
                <div key={tier} className="bg-[#09090b] border border-zinc-800/85 p-3 rounded font-mono text-[11px] leading-relaxed">
                  <p className="text-[10px] text-zinc-500 uppercase font-semibold border-b border-zinc-900 pb-1.5 mb-2">{tier}</p>
                  <div className="space-y-1 font-mono">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">ALLOWED</span>
                      <span className="text-emerald-450">{s.allowed}/{s.total}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">BLOCKED</span>
                      <span className="text-red-450">{s.blocked} ({s.blockRate}%)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">P99 LATENCY</span>
                      <span className="text-zinc-350">{s.latency.p99}ms</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live response logs (for manual / sim modes) */}
        {log.length > 0 && (mode === "manual" || mode === "sim") && (
          <ResponseLog results={log} />
        )}

        {/* No active results state */}
        {!running && !summary && !algoResults && !tenantResults && log.length === 0 && (
          <div className="panel p-16 text-center bg-[#0e0e11] border border-dashed border-zinc-800">
            <Terminal size={20} className="text-zinc-650 mx-auto mb-2" />
            <p className="text-[10px] font-mono text-zinc-500 uppercase">Awaiting instruction cycle</p>
            <p className="text-[10px] font-mono text-zinc-600 mt-1 max-w-xs mx-auto">
              Configure parameters in the controller pane and click Start Simulation to invoke.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function KeySelect({ keys, value, onChange }) {
  const selectedKey = keys.find((k) => k.api_key === value);
  return (
    <div className="space-y-2">
      {keys.length > 0 && (
        <select
          className="input cursor-pointer"
          value={selectedKey ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        >
          {keys.map((k) => (
            <option key={k.api_key} value={k.api_key}>
              {k.name} — {k.algorithm?.replace(/_/g, " ")} ({k.limit}/{k.window}s)
            </option>
          ))}
        </select>
      )}
      <input
        className="input font-mono text-[11px]"
        placeholder="Or raw API key token"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
