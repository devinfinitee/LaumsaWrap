"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS = {
  stroke: "rgba(41,29,28,0.35)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

const TOOLTIP = {
  contentStyle: {
    borderRadius: 12,
    border: "1px solid rgba(41,29,28,0.12)",
    background: "#F3E9DC",
    fontSize: 12,
    color: "#291D1C",
    padding: "8px 12px",
  },
  labelStyle: { fontSize: 11, color: "rgba(41,29,28,0.5)" },
  cursor: { fill: "rgba(41,29,28,0.04)" },
} as const;

export function SubmissionsChart({
  data,
}: {
  data: Array<{ day: string; submissions: number }>;
}) {
  if (data.length === 0) {
    return <Empty text="No submissions yet." />;
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(41,29,28,0.08)" vertical={false} />
        <XAxis
          dataKey="day"
          tickFormatter={(value: string) => value.slice(5)}
          {...AXIS}
        />
        <YAxis allowDecimals={false} {...AXIS} />
        <Tooltip {...TOOLTIP} />
        <Line
          type="monotone"
          dataKey="submissions"
          stroke="#803B4A"
          strokeWidth={2}
          dot={{ r: 2.5, fill: "#803B4A" }}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function NominationsChart({
  data,
}: {
  data: Array<{ category: string; nominations: number }>;
}) {
  if (data.length === 0) return <Empty text="No nominations yet." />;
  const height = Math.max(220, data.length * 30);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(41,29,28,0.08)" horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...AXIS} />
        <YAxis
          type="category"
          dataKey="category"
          width={130}
          {...AXIS}
          tick={{ fontSize: 10.5, fill: "rgba(41,29,28,0.65)" }}
        />
        <Tooltip {...TOOLTIP} />
        <Bar dataKey="nominations" radius={[0, 4, 4, 0]} maxBarSize={16}>
          {data.map((row) => (
            <Cell key={row.category} fill="#803B4A" fillOpacity={0.8} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function VotesChart({
  data,
}: {
  data: Array<{ category: string; votes: number }>;
}) {
  if (data.length === 0) return <Empty text="No awards yet." />;
  const height = Math.max(220, data.length * 30);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(41,29,28,0.08)" horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...AXIS} />
        <YAxis
          type="category"
          dataKey="category"
          width={130}
          {...AXIS}
          tick={{ fontSize: 10.5, fill: "rgba(41,29,28,0.65)" }}
        />
        <Tooltip {...TOOLTIP} />
        <Bar dataKey="votes" radius={[0, 4, 4, 0]} maxBarSize={16} fill="#D6B56D" />
      </BarChart>
    </ResponsiveContainer>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="grid h-[220px] place-items-center text-[13px] text-on-surface-variant">
      {text}
    </div>
  );
}
