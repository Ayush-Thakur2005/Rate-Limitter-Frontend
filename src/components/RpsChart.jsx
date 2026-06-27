import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

export function RpsChart({ series = [] }) {
  const data = series.map((v, i) => ({ t: i, rps: v }));
  
  return (
    <div className="panel p-4 h-full flex flex-col justify-between">
      <div>
        <p className="section-label mb-3">Throughput (RPS) — last 60s</p>
      </div>
      <div className="w-full">
        <ResponsiveContainer width="100%" height={120}>
          <AreaChart data={data} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
            <defs>
              <linearGradient id="rpsGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#a1a1aa" stopOpacity={0.10} />
                <stop offset="95%" stopColor="#a1a1aa" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1c1c1f" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="t" hide />
            <YAxis 
              tick={{ fontSize: 9, fill: "#52525b" }} 
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{ background: "#09090b", border: "1px solid #27272a", borderRadius: 4, padding: "6px 8px" }}
              itemStyle={{ fontSize: 10, color: "#e4e4e7" }}
              labelStyle={{ display: "none" }}
              formatter={(v) => [`${v} req/s`, "RPS"]}
              cursor={{ stroke: "#27272a", strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="rps"
              stroke="#a1a1aa"
              strokeWidth={1.5}
              fill="url(#rpsGrad)"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
