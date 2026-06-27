import { useState } from "react";
import { Activity, Key, FlaskConical, RotateCcw, Server } from "lucide-react";
import { useMetrics } from "./hooks/useMetrics";
import { api } from "./hooks/useApi";
import { StatCard } from "./components/StatCard";
import { RpsChart } from "./components/RpsChart";
import { TopKeysChart } from "./components/TopKeysChart";
import { AlgoChart } from "./components/AlgoChart";
import { KeysPanel } from "./components/KeysPanel";
import { LoadLab } from "./components/LoadLab";

const TABS = [
  { id: "dashboard", label: "OVERVIEW", icon: Activity },
  { id: "keys",      label: "API KEYS", icon: Key },
  { id: "lab",       label: "LOAD LAB", icon: FlaskConical },
];

export default function App() {
  const [tab, setTab] = useState("dashboard");
  const { metrics, connected } = useMetrics();

  const resetMetrics = async () => {
    if (!confirm("Reset all metrics?")) return;
    await api.resetMetrics();
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-300 flex flex-col">
      <header className="border-b border-zinc-800 bg-[#09090b]">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center">
              <Server size={12} className="text-zinc-400" />
            </div>
            <div>
              <h1 className="text-xs font-mono font-semibold text-zinc-100 tracking-wider uppercase">
                rate-limit-service
              </h1>
              <p className="text-[10px] text-zinc-500 font-mono">
                Distributed · Redis-backed · 3-node cluster
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={`status-badge ${connected ? "status-live" : "status-dead"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-emerald-500" : "bg-red-500"}`} />
              {connected ? "LIVE" : "RECONNECTING"}
            </span>
            {tab === "dashboard" && (
              <button onClick={resetMetrics} className="btn-secondary py-1 text-[11px]">
                <RotateCcw size={10} /> Reset metrics
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="border-b border-zinc-800 bg-[#0c0c0e]">
        <div className="max-w-6xl mx-auto px-6 flex gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`nav-tab ${tab === id ? "nav-tab-active" : ""}`}
            >
              <Icon size={12} />
              <span className="font-mono tracking-wider">{label}</span>
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-6xl w-full mx-auto px-6 py-6 flex-1 flex flex-col">
        {tab === "dashboard" && (
          <div className="space-y-4 flex-1 flex flex-col justify-start">
            <div className="panel divide-y divide-zinc-800/80 md:divide-y-0 md:grid md:grid-cols-4 md:divide-x md:divide-zinc-800/80">
              <StatCard label="Total requests" value={metrics?.total_requests} />
              <StatCard label="Allowed requests" value={metrics?.total_allowed} tone="green" />
              <StatCard label="Blocked requests" value={metrics?.total_blocked} tone="red" />
              <StatCard
                label="Block rate"
                value={metrics?.block_rate !== undefined ? `${metrics.block_rate}%` : null}
                sub={`${metrics?.current_rps ?? 0} req/s current`}
                tone={metrics?.block_rate > 0 ? "amber" : "default"}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <RpsChart series={metrics?.rps_series ?? []} />
              </div>
              <div className="lg:col-span-1">
                <AlgoChart algorithms={metrics?.algorithms ?? {}} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <TopKeysChart topKeys={metrics?.top_keys ?? []} />
              </div>
              <div className="lg:col-span-1">
                <div className="panel p-4 flex flex-col justify-between h-full min-h-[175px]">
                  <div>
                    <p className="section-label mb-3">Cluster Topology</p>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span className="font-mono text-zinc-300">redis-master</span>
                        </div>
                        <span className="font-mono text-zinc-500">primary · 6379</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span className="font-mono text-zinc-300">redis-replica-1</span>
                        </div>
                        <span className="font-mono text-zinc-500">replica · 6380</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span className="font-mono text-zinc-300">redis-replica-2</span>
                        </div>
                        <span className="font-mono text-zinc-500">replica · 6381</span>
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-zinc-800/80 pt-3 mt-3 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                    <span>REDIS ENGINE v7.2.4</span>
                    <span className="text-emerald-500">HEALTHY</span>
                  </div>
                </div>
              </div>
            </div>

            {!metrics?.total_requests && (
              <div className="panel p-8 text-left border border-zinc-800">
                <div className="flex items-start gap-4">
                  <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
                    <FlaskConical size={16} className="text-zinc-400" />
                  </div>
                  <div>
                    <h3 className="text-xs font-mono font-medium text-zinc-200">NO LIVE TRAFFIC DETECTED</h3>
                    <p className="text-xs text-zinc-500 mt-1">
                      Start simulating live load or send manual request cycles to view stats.
                    </p>
                    <button
                      onClick={() => setTab("lab")}
                      className="mt-3 btn-secondary py-1 text-[11px]"
                    >
                      Open Load Lab
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "keys" && <KeysPanel />}
        {tab === "lab" && <LoadLab />}
      </main>
    </div>
  );
}
