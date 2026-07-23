"use client";

import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface Ticket {
  key: string;
  summary: string;
  status: string;
  issuetype: string;
  created: string;
  updated: string;
  labels: string[];
  prUrl: string | null;
  prCommentCount: number;
  prState: string | null;
  hermesCommentCount: number;
  revisions: number;
  storyPoints: number | null;
  model: string;
}

interface ApiResponse {
  tickets: Ticket[];
  hermesPRCount: number;
}

const STATUS_COLORS: Record<string, string> = {
  "Code Review": "#f59e0b",
  "Ready for QA": "#8b5cf6",
  "In QA": "#3b82f6",
  "Done": "#10b981",
  "In Progress": "#6366f1",
  "To Do": "#6b7280",
};

export default function AtlassianView() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/tickets")
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch((e) => { setError(e.message); setLoading(false); });
  }, []);

  if (loading) return <p className="text-gray-400">Loading...</p>;
  if (error || !data) return <p className="text-red-400">Error: {error}</p>;

  const { tickets } = data;
  const totalTickets = tickets.length;
  const openPRs = data.hermesPRCount;
  const avgComments = tickets.length
    ? (tickets.reduce((s, t) => s + t.prCommentCount, 0) / tickets.length).toFixed(1)
    : 0;
  const avgRevisions = tickets.length
    ? (tickets.reduce((s, t) => s + t.revisions, 0) / tickets.length).toFixed(1)
    : 0;
  const done = tickets.filter((t) => t.status === "Done").length;

  const statusCounts = tickets.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const chartData = Object.entries(statusCounts).map(([name, count]) => ({ name, count }));

  const commentDist = [0, 1, 2, 3, 4, 5].map((n) => ({
    comments: n === 5 ? "5+" : String(n),
    count: tickets.filter((t) => n === 5 ? t.prCommentCount >= 5 : t.prCommentCount === n).length,
  }));

  const stats = [
    { label: "Tickets Processed", value: totalTickets, color: "text-cyan-400" },
    { label: "Open PRs", value: openPRs, color: "text-emerald-400" },
    { label: "Avg PR Comments", value: avgComments, color: "text-amber-400" },
    { label: "Avg Revisions", value: avgRevisions, color: "text-rose-400" },
    { label: "Done", value: done, color: "text-violet-400" },
  ];

  return (
    <div>
      <h2 className="text-xl font-semibold text-white mb-6">Atlassian Overview</h2>

      {/* Stat Cards */}
      <div className="grid grid-cols-5 gap-4 mb-8">
        {stats.map(({ label, value, color }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-lg p-5">
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            <p className={`text-3xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <h3 className="text-sm text-gray-400 mb-4">Tickets by Status</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 10 }} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 6 }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#6b7280"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <h3 className="text-sm text-gray-400 mb-4">PR Comment Distribution</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={commentDist}>
              <XAxis dataKey="comments" tick={{ fill: "#6b7280", fontSize: 10 }} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 6 }} />
              <Bar dataKey="count" fill="#22d3ee" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tickets Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800">
          <h3 className="text-sm text-gray-400">Tickets</h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs">
              <th className="text-left px-5 py-3">Key</th>
              <th className="text-left px-5 py-3">Summary</th>
              <th className="text-left px-5 py-3">Type</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-center px-5 py-3">SP</th>
              <th className="text-center px-5 py-3">PR Comments</th>
              <th className="text-center px-5 py-3">Revisions</th>
              <th className="text-left px-5 py-3">Model</th>
              <th className="text-left px-5 py-3">PR</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.key} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                <td className="px-5 py-3 whitespace-nowrap">
                  <a
                    href={`https://14west.atlassian.net/browse/${ticket.key}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-400 hover:text-cyan-300 underline"
                  >
                    {ticket.key}
                  </a>
                </td>
                <td className="px-5 py-3 text-gray-300 max-w-xs truncate">{ticket.summary}</td>
                <td className="px-5 py-3 text-gray-500 text-xs">{ticket.issuetype}</td>
                <td className="px-5 py-3">
                  <span
                    className="px-2 py-1 rounded text-xs"
                    style={{
                      background: `${STATUS_COLORS[ticket.status] || "#374151"}22`,
                      color: STATUS_COLORS[ticket.status] || "#9ca3af",
                      border: `1px solid ${STATUS_COLORS[ticket.status] || "#374151"}44`,
                    }}
                  >
                    {ticket.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-center">
                  <span className="text-gray-400 text-xs">
                    {ticket.storyPoints ?? "—"}
                  </span>
                </td>
                <td className="px-5 py-3 text-center">
                  <span className={ticket.prCommentCount > 3 ? "text-red-400" : "text-gray-400"}>
                    {ticket.prCommentCount}
                  </span>
                </td>
                <td className="px-5 py-3 text-center">
                  <span className={ticket.revisions > 2 ? "text-red-400" : "text-gray-400"}>
                    {ticket.revisions}
                  </span>
                </td>
                <td className="px-5 py-3">
                  <span className="text-xs text-gray-500 font-mono">
                    {ticket.model.includes("/") ? ticket.model.split("/")[1] : ticket.model}
                  </span>
                </td>
                <td className="px-5 py-3">
                  {ticket.prUrl ? (
                    <a href={ticket.prUrl} target="_blank" rel="noopener noreferrer"
                      className="text-xs text-emerald-400 hover:text-emerald-300 underline">
                      View PR
                    </a>
                  ) : (
                    <span className="text-gray-600 text-xs">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
