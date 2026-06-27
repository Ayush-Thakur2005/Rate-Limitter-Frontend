import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

const INSTANCE_COLOR = "#52525b"; // Muted zinc for analytical look

export function SimulationResults({ summary, compact = false }) {
  if (!summary || !summary.total) return null;

  const instanceData = Object.entries(summary.instances || {}).map(([name, count]) => ({
    name: name.replace("backend-", "node-"),
    count,
  }));

  const sloPass = summary.latency.p99 <= 100;

  return (
    <div className="space-y-4">
      {/* High-density grid metrics */}
      <div className="panel divide-y divide-zinc-850 md:divide-y-0 md:grid md:grid-cols-4 md:divide-x md:divide-zinc-850 bg-[#0e0e11]">
        <Metric label="Total Requests" value={summary.total} />
        <Metric label="Allowed Requests" value={summary.allowed} tone="green" />
        <Metric label="Blocked Requests" value={summary.blocked} tone="red" />
        <Metric label="Block Rate" value={`${summary.blockRate}%`} tone="amber" />
      </div>

      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {/* Latency Stats Panel */}
          <div className="panel p-4 lg:col-span-1 flex flex-col justify-between bg-[#0e0e11]">
            <div>
              <p className="section-label mb-3">Latency Profile (SLO)</p>
              <div className="space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-zinc-500">P50 MEDIAN</span>
                  <span className="text-zinc-200">{summary.latency.p50}ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">P95 LATENCY</span>
                  <span className="text-zinc-200">{summary.latency.p95}ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500 font-medium">P99 WORST-CASE</span>
                  <span className={sloPass ? "text-emerald-400 font-semibold" : "text-red-400 font-semibold"}>
                    {summary.latency.p99}ms
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">AVG LATENCY</span>
                  <span className="text-zinc-200">{summary.latency.avg}ms</span>
                </div>
              </div>
            </div>
            <div className="border-t border-zinc-800/80 pt-3 mt-3 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
              <span>SLO (P99 &lt; 100ms)</span>
              <span className={sloPass ? "text-emerald-500" : "text-red-500"}>
                {sloPass ? "PASS" : "FAIL"}
              </span>
            </div>
          </div>

          {/* Instance Distribution Panel */}
          {instanceData.length > 0 && (
            <div className="panel p-4 lg:col-span-2 flex flex-col justify-between bg-[#0e0e11]">
              <div>
                <p className="section-label mb-3">Cluster Load Distribution</p>
                <div className="w-full">
                  <ResponsiveContainer width="100%" height={90}>
                    <BarChart data={instanceData} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                      <CartesianGrid stroke="#1c1c1f" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#52525b" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 9, fill: "#52525b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ background: "#09090b", border: "1px solid #27272a", borderRadius: 4, padding: "4px 8px" }}
                        itemStyle={{ fontSize: 10, color: "#e4e4e7" }}
                        labelStyle={{ fontSize: 10, color: "#a1a1aa", marginBottom: 2 }}
                        cursor={{ fill: "#18181b", opacity: 0.3 }}
                      />
                      <Bar dataKey="count" fill={INSTANCE_COLOR} name="Requests" maxBarSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <p className="text-[10px] text-zinc-500 font-mono mt-2 border-t border-zinc-800/85 pt-2">
                Nginx round-robin dispatch · Shared Redis metrics.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, tone }) {
  const tones = {
    green: "text-emerald-400",
    red: "text-red-400",
    amber: "text-amber-400",
    default: "text-zinc-150",
  };
  return (
    <div className="p-4 bg-[#0e0e11]">
      <p className="section-label">{label}</p>
      <p className={`text-lg font-mono font-medium tracking-tight mt-1 ${tones[tone] || tones.default}`}>
        {value !== undefined && value !== null ? value.toLocaleString() : "0"}
      </p>
    </div>
  );
}

export function ResponseLog({ results, max = 50 }) {
  if (!results?.length) return null;
  return (
    <div className="panel overflow-hidden bg-[#050507]">
      <div className="panel-header py-2 bg-[#09090b]">
        <p className="section-label">Live Simulation stream</p>
        <span className="font-mono text-[9px] text-zinc-500">MAX {max} CYCLES</span>
      </div>
      <div className="max-h-64 overflow-y-auto divide-y divide-zinc-900 font-mono text-[11px]">
        {results.slice(0, max).map((r, i) => (
          <div key={i} className="px-4 py-2 hover:bg-zinc-900/40 grid grid-cols-[70px_60px_85px_60px_1fr] gap-2 items-center font-mono">
            <span className="text-zinc-650 font-mono">{r.ts}</span>
            {r.error ? (
              <span className="text-red-400 font-semibold col-span-4">ERR: {r.error}</span>
            ) : (
              <>
                <span className={r.body?.allowed ? "text-emerald-500 font-semibold" : "text-red-500 font-semibold"}>
                  {r.body?.allowed ? "ALLOW" : "DENY"}
                </span>
                <span className="text-zinc-500 font-mono">
                  {r.body?.remaining ?? 0}/{r.body?.limit ?? 0}
                </span>
                <span className="text-zinc-400 font-mono text-right pr-2">
                  {r.latency}ms
                </span>
                <span className="text-zinc-600 font-mono text-right text-[10px]">
                  {r.instanceId.replace("backend-", "node-")}
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProgressBar({ completed, total, running }) {
  const pct = total ? Math.round((completed / total) * 100) : 0;
  return (
    <div className="space-y-1.5 font-mono">
      <div className="flex justify-between text-[10px] text-zinc-500 uppercase">
        <span>{running ? "Simulating load..." : "Sequence Complete"}</span>
        <span className="font-mono">{completed}/{total} ({pct}%)</span>
      </div>
      <div className="h-1 bg-zinc-900 rounded overflow-hidden">
        <div
          className="h-full bg-zinc-300 rounded transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
