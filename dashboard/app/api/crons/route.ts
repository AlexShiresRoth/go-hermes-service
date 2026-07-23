import { NextResponse } from "next/server";
import Database from "better-sqlite3";
import path from "path";
import os from "os";
import fs from "fs";

function getCronJobs() {
  try {
    const jobsPath = path.join(os.homedir(), ".hermes", "cron", "jobs.json");
    const data = JSON.parse(fs.readFileSync(jobsPath, "utf8"));
    if (Array.isArray(data)) return data;
    if (data.jobs && Array.isArray(data.jobs)) return data.jobs;
    return [];
  } catch {
    return [];
  }
}

function getCronHistory() {
  try {
    const dbPath = path.join(os.homedir(), ".hermes", "state.db");
    const db = new Database(dbPath, { readonly: true });

    const rows = db.prepare(`
      SELECT
        id as session_id,
        title,
        started_at,
        ended_at,
        message_count
      FROM sessions
      WHERE source = 'cron'
      ORDER BY started_at DESC
      LIMIT 100
    `).all() as { session_id: string | null; title: string | null; started_at: number | null; ended_at: number | null; message_count: number | null }[];

    db.close();

    return rows.map((r) => {
      const match = r.session_id?.match(/^cron_([a-f0-9]+)_/);
      const jobId = match?.[1] || null;
      const durationMs = r.ended_at && r.started_at
        ? (r.ended_at - r.started_at) * 1000
        : null;
      return {
        sessionId: r.session_id,
        jobId,
        title: r.title,
        createdAt: r.started_at,
        updatedAt: r.ended_at,
        durationMs,
        messageCount: r.message_count,
        status: "ok",
      };
    });
  } catch {
    return [];
  }
}

export async function GET() {
  const jobs = getCronJobs();
  const history = getCronHistory();
  return NextResponse.json({ jobs, history });
}
