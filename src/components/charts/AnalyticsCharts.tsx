"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatCompactINR, formatINR, labelize } from "@/lib/utils";

const PALETTE = ["#E87932", "#171717", "#C49A55", "#15803D", "#0284C7", "#9333EA"];

export function RevenueAreaChart({
  data,
}: {
  data: { day: string; revenue: number; gross_profit: number; orders: number }[];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: d.day.slice(5),
  }));
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#E87932" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#E87932" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#C49A55" stopOpacity={0.24} />
              <stop offset="95%" stopColor="#C49A55" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B665D" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => formatCompactINR(v)} tick={{ fontSize: 11, fill: "#6B665D" }} axisLine={false} tickLine={false} width={56} />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #EAEAEA", fontSize: 12 }}
            formatter={(val, name) => [formatINR(Number(val)), name === "revenue" ? "Collected Revenue" : "Gross Profit"]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area type="monotone" dataKey="revenue" name="Collected Revenue" stroke="#E87932" strokeWidth={2.2} fill="url(#revGrad)" />
          <Area type="monotone" dataKey="gross_profit" name="Gross Profit" stroke="#C49A55" strokeWidth={2} fill="url(#profGrad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PaymentPieChart({
  data,
}: {
  data: { method: string; amount: number; count: number }[];
}) {
  const formatted = data.map((d) => ({ ...d, name: labelize(d.method) }));
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={formatted}
            dataKey="amount"
            nameKey="name"
            cx="50%"
            cy="46%"
            innerRadius={56}
            outerRadius={86}
            paddingAngle={3}
          >
            {formatted.map((_entry, idx) => (
              <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #EAEAEA", fontSize: 12 }}
            formatter={(v) => formatINR(Number(v))}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HourlyBarChart({
  data,
}: {
  data: { hour: number; orders: number; revenue: number }[];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: `${String(d.hour).padStart(2, "0")}:00`,
  }));
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B665D" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#6B665D" }} axisLine={false} tickLine={false} width={36} />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #EAEAEA", fontSize: 12 }}
            formatter={(val, name) => [name === "revenue" ? formatINR(Number(val)) : val, name === "revenue" ? "Revenue" : "Orders"]}
          />
          <Bar dataKey="orders" name="Orders" fill="#171717" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBarChart({
  data,
}: {
  data: { category: string; revenue: number; qty_sold: number }[];
}) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" horizontal={false} />
          <XAxis type="number" tickFormatter={(v) => formatCompactINR(v)} tick={{ fontSize: 11, fill: "#6B665D" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="category" tick={{ fontSize: 11, fill: "#171717" }} width={96} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #EAEAEA", fontSize: 12 }}
            formatter={(v) => formatINR(Number(v))}
          />
          <Bar dataKey="revenue" name="Revenue" fill="#E87932" radius={[0, 5, 5, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BranchComparisonChart({
  data,
}: {
  data: { name: string; revenue: number; expenses: number; orders: number }[];
}) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#171717" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => formatCompactINR(v)} tick={{ fontSize: 11, fill: "#6B665D" }} axisLine={false} tickLine={false} width={56} />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #EAEAEA", fontSize: 12 }}
            formatter={(v) => formatINR(Number(v))}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="revenue" name="Revenue" fill="#E87932" radius={[5, 5, 0, 0]} />
          <Bar dataKey="expenses" name="Operating Expenses" fill="#171717" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
