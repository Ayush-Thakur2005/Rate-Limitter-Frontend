import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

export function TopKeysChart({ topKeys = [] }) {
  const data = topKeys.map((k) => ({
    name: k.key.length > 10 ? k.key.slice(0, 10) + "…" : k.key,
    allowed: k.requests - k.blocked,
    blocked: k.blocked,
  }));

  return (
    <div className="panel p-4 h-full flex flex-col justify-between">
      <div>
        <p className="section-label mb-3">Top API Keys by volume</p>
      </div>
      <div className="w-full">
        {data.length === 0 ? (
          <div className="h-[120px] flex items-center justify-center">
            <p className="text-zinc-600 text-xs font-mono">NO DATA RECORDED</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={data} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
              <CartesianGrid stroke="#1c1c1f" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#52525b" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: "#52525b" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: "#09090b", border: "1px solid #27272a", borderRadius: 4, padding: "6px 8px" }}
                itemStyle={{ fontSize: 10 }}
                labelStyle={{ fontSize: 10, color: "#a1a1aa", marginBottom: 4 }}
                cursor={{ fill: "#18181b", opacity: 0.3 }}
              />
              <Bar dataKey="allowed" stackId="a" fill="#3f3f46" name="Allowed" />
              <Bar dataKey="blocked" stackId="a" fill="#ef4444" name="Blocked" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
