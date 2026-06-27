const TONES = {
  default: "text-zinc-100",
  green:   "text-emerald-400",
  red:     "text-red-400",
  amber:   "text-amber-400",
};

export function StatCard({ label, value, sub, tone = "default" }) {
  const textColor = TONES[tone] || TONES.default;
  return (
    <div className="p-4 flex flex-col justify-between h-full bg-[#0e0e11]">
      <div>
        <p className="section-label">{label}</p>
        <p className={`text-xl font-mono font-medium tracking-tight mt-1.5 ${textColor}`}>
          {value ?? "—"}
        </p>
      </div>
      {sub && <p className="text-[10px] text-zinc-500 font-mono mt-1">{sub}</p>}
    </div>
  );
}
