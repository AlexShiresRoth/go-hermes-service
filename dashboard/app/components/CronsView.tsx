"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface CronJob {
  id: string;
  name: string;
  schedule_display: string;
  last_run_at: string | null;
  next_run_at: string | null;
  last_status: string | null;
  enabled: boolean;
  state: string;
}

interface CronRun {
  sessionId: string;
  jobId: string | null;
  title: string;
  createdAt: number;
  updatedAt: number;
  durationMs: number | null;
  messageCount: number;
  status: string;
}

interface ApiResponse {
  jobs: CronJob[];
  history: CronRun[];
}

const STATUS_COLOR: Record<string, string> = {
  ok: "#10b981",
  error: "#f87171",
  paused: "#6b7280",
};

function fmt(ts: string | null) {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return ts;
  }
}

function fmtDuration(ms: number | null) {
  if (!ms || ms <= 0) return "—";
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

export default function CronsView() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/crons")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <p className="text-gray-400">Loading...</p>;
  if (error || !data) return <p className="text-red-400">Error: {error}</p>;

  const { jobs, history } = data;

  // Per-job stats
  const jobStats = jobs.map((job) => {
    const runs = history.filter((h) => h.jobId === job.id);
    const ok = runs.filter((r) => r.status === "ok").length;
    const avgDuration = runs.length
      ? Math.round(
          runs.reduce((s, r) => s + (r.durationMs || 0), 0) /
            runs.length /
            1000,
        )
      : null;
    return {
      ...job,
      runs: runs.length,
      successRate: runs.length ? Math.round((ok / runs.length) * 100) : null,
      avgDuration,
    };
  });

  // Recent runs for chart (last 20, chronological)
  const recentRuns = history
    .slice(0, 20)
    .reverse()
    .map((r) => ({
      name: new Date(r.createdAt * 1000).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      duration: r.durationMs ? Math.round(r.durationMs / 1000) : 0,
    }));

  return (
    <div>
      <h2 className="text-xl font-semibold text-white mb-6">Cron Jobs</h2>

      {/* Jobs Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden mb-8">
        <div className="px-5 py-4 border-b border-gray-800">
          <h3 className="text-sm text-gray-400">Active Jobs</h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs">
              <th className="text-left px-5 py-3">Name</th>
              <th className="text-left px-5 py-3">Schedule</th>
              <th className="text-left px-5 py-3">State</th>
              <th className="text-left px-5 py-3">Last Run</th>
              <th className="text-left px-5 py-3">Next Run</th>
              <th className="text-center px-5 py-3">Runs</th>
              <th className="text-center px-5 py-3">Success %</th>
              <th className="text-center px-5 py-3">Avg Duration</th>
            </tr>
          </thead>
          <tbody>
            {jobStats.map((job) => {
              const isError = job.last_status === "error";
              const isPaused = job.state === "paused";
              const statusColor = isPaused
                ? "#6b7280"
                : isError
                  ? "#f87171"
                  : "#10b981";
              const statusLabel = isPaused ? "paused" : job.last_status || "—";

              return (
                <tr
                  key={job.id}
                  className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors"
                >
                  <td className="px-5 py-3 text-cyan-400">{job.name}</td>
                  <td className="px-5 py-3 text-gray-400 text-xs">
                    {job.schedule_display}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className="px-2 py-1 rounded text-xs"
                      style={{
                        color: statusColor,
                        background: `${statusColor}22`,
                        border: `1px solid ${statusColor}44`,
                      }}
                    >
                      {statusLabel}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs">
                    {fmt(job.last_run_at)}
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs">
                    {fmt(job.next_run_at)}
                  </td>
                  <td className="px-5 py-3 text-center text-gray-400">
                    {job.runs}
                  </td>
                  <td className="px-5 py-3 text-center">
                    {job.successRate !== null ? (
                      <span
                        className={
                          job.successRate < 80
                            ? "text-red-400"
                            : "text-emerald-400"
                        }
                      >
                        {job.successRate}%
                      </span>
                    ) : (
                      <span className="text-gray-600">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-center text-gray-400 text-xs">
                    {job.avgDuration !== null ? `${job.avgDuration}s` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Run duration chart */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-5 mb-8">
        <h3 className="text-sm text-gray-400 mb-4">
          Recent Run Durations (seconds)
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={recentRuns}>
            <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 10 }} />
            <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} />
            <Tooltip
              contentStyle={{
                background: "#111827",
                border: "1px solid #374151",
                borderRadius: 6,
              }}
            />
            <Bar dataKey="duration" fill="#6366f1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Run history */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800">
          <h3 className="text-sm text-gray-400">Run History</h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs">
              <th className="text-left px-5 py-3">Job</th>
              <th className="text-left px-5 py-3">Started</th>
              <th className="text-center px-5 py-3">Status</th>
              <th className="text-center px-5 py-3">Duration</th>
              <th className="text-center px-5 py-3">Messages</th>
            </tr>
          </thead>
          <tbody>
            {history.slice(0, 30).map((run) => {
              const job = jobs.find((j) => j.id === run.jobId);

              return (
                <tr
                  key={run.sessionId}
                  className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors"
                >
                  <td className="px-5 py-3 text-cyan-400 text-xs">
                    {job?.name || run.jobId || "—"}
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs">
                    {run.createdAt
                      ? new Date(run.createdAt * 1000).toLocaleString()
                      : "—"}
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span
                      style={{ color: STATUS_COLOR[run.status] || "#9ca3af" }}
                      className="text-xs"
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-center text-gray-400 text-xs">
                    {fmtDuration(run.durationMs)}
                  </td>
                  <td className="px-5 py-3 text-center text-gray-400 text-xs">
                    {run.messageCount}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
