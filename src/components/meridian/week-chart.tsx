import { useEffect, useState } from "react";

export function WeekChart({
  rows,
}: {
  rows: { label: string; questions: number }[];
}) {
  const [charts, setCharts] = useState<typeof import("recharts") | null>(null);

  useEffect(() => {
    let live = true;
    void import("recharts").then((mod) => {
      if (live) setCharts(mod);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!charts) return <div className="h-40" aria-hidden="true" />;

  const { ResponsiveContainer, BarChart, Bar, XAxis, YAxis } = charts;
  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis hide />
          <Bar
            dataKey="questions"
            fill="var(--accent)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
