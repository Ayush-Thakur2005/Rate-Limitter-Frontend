const LABELS = {
  fixed_window: "Fixed Window",
  token_bucket: "Token Bucket",
  sliding_window: "Sliding Window",
};

const ACCENTS = {
  fixed_window: "bg-zinc-600",
  token_bucket: "bg-emerald-500",
  sliding_window: "bg-zinc-400",
};

const DOTS = {
  fixed_window: "bg-zinc-600",
  token_bucket: "bg-emerald-500",
  sliding_window: "bg-zinc-400",
};

export function AlgoChart({ algorithms = {} }) {
  const entries = Object.entries(algorithms);
  const total = entries.reduce((acc, [_, v]) => acc + v, 0);

  const data = entries
    .map(([k, v]) => ({
      key: k,
      name: LABELS[k] || k,
      value: v,
      percentage: total > 0 ? ((v / total) * 100).toFixed(1) : "0.0",
      accent: ACCENTS[k] || "bg-zinc-700",
      dot: DOTS[k] || "bg-zinc-700",
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="panel p-4 h-full flex flex-col justify-between min-h-[175px]">
      <div>
        <p className="section-label mb-3">Algorithm distribution</p>
      </div>

      {data.length === 0 ? (
        <div className="h-full flex items-center justify-center py-6">
          <p className="text-zinc-600 text-xs font-mono">NO DATA RECORDED</p>
        </div>
      ) : (
        <div className="space-y-3 flex-1 flex flex-col justify-center">
          {/* Segmented top bar */}
          <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden flex">
            {data.map((item) => (
              <div
                key={item.key}
                className={item.accent}
                style={{ width: `${item.percentage}%` }}
                title={`${item.name}: ${item.percentage}%`}
              />
            ))}
          </div>

          {/* List layout */}
          <div className="space-y-1.5 pt-1">
            {data.map((item) => (
              <div key={item.key} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                  <span className="font-mono text-zinc-300">{item.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-zinc-500 text-[11px]">{item.value} reqs</span>
                  <span className="font-mono text-zinc-400 font-medium w-10 text-right">{Math.round(item.percentage)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
