import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

interface ADFNode {
  type?: string;
  text?: string;
  content?: ADFNode[];
}

interface JiraComment {
  body?: ADFNode;
}

interface JiraIssue {
  key: string;
  fields: {
    summary?: string;
    status?: { name?: string };
    issuetype?: { name?: string };
    created?: string;
    updated?: string;
    labels?: string[];
    customfield_10036?: number | null;
    comment?: { comments?: JiraComment[] };
  };
}

interface BitbucketPR {
  id: number;
  title?: string;
  description?: string;
  state?: string;
  source?: { branch?: { name?: string } };
  links?: { html?: { href?: string } };
  comment_count?: number;
}

const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
const JIRA_EMAIL = process.env.JIRA_EMAIL;
const JIRA_API_TOKEN = process.env.JIRA_API_TOKEN;
const BITBUCKET_API_TOKEN = process.env.BITBUCKET_API_TOKEN;

const auth = Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString("base64");
const bbAuth = Buffer.from(`${JIRA_EMAIL}:${BITBUCKET_API_TOKEN}`).toString("base64");

function getImplementationModel(): string {
  try {
    const configPath = path.join(os.homedir(), ".hermes", "profiles", "ai-services", "config.yaml");
    const raw = fs.readFileSync(configPath, "utf8");
    const match = raw.match(/default:\s*(\S+)/);
    return match?.[1] || "unknown";
  } catch {
    return "unknown";
  }
}

async function fetchJiraTickets() {
  const res = await fetch(`${JIRA_BASE_URL}/rest/api/3/search/jql`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jql: "labels = hermes ORDER BY updated DESC",
      fields: [
        "summary",
        "status",
        "issuetype",
        "created",
        "updated",
        "labels",
        "comment",
        "customfield_10036",
      ],
      maxResults: 50,
    }),
    next: { revalidate: 300 },
  });
  return res.json();
}

async function fetchHermesPRs() {
  const res = await fetch(
    "https://api.bitbucket.org/2.0/repositories/14west/agora-frontends/pullrequests?state=OPEN&pagelen=50",
    {
      headers: { Authorization: `Basic ${bbAuth}` },
      next: { revalidate: 300 },
    },
  );
  const data = await res.json();
  return (data.values as BitbucketPR[] || []).filter(
    (pr) =>
      pr.title?.startsWith("[Hermes]") ||
      (pr.description || "").includes("[hermes-created]"),
  );
}

async function fetchPRCommitCount(prId: number): Promise<number> {
  const res = await fetch(
    `https://api.bitbucket.org/2.0/repositories/14west/agora-frontends/pullrequests/${prId}/commits?pagelen=50`,
    {
      headers: { Authorization: `Basic ${bbAuth}` },
      next: { revalidate: 300 },
    },
  );
  const data = await res.json();
  // Total commits minus the first (initial implementation) = revision cycles
  const total = (data.values || []).length;
  return Math.max(0, total - 1);
}

function extractTextFromADF(node: ADFNode | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.text || "";
  return (node.content || []).map(extractTextFromADF).join(" ");
}

export async function GET() {
  try {
    const [jiraData, hermesPRs] = await Promise.all([
      fetchJiraTickets(),
      fetchHermesPRs(),
    ]);

    const prMap: Record<string, BitbucketPR> = {};
    for (const pr of hermesPRs) {
      const branch = pr.source?.branch?.name || "";
      const match = branch.match(/ATP-\d+/);
      if (match) prMap[match[0]] = pr;
    }

    const implementationModel = getImplementationModel();
    const tickets = await Promise.all(
      (jiraData.issues as JiraIssue[] || []).map(async (issue) => {
        const key = issue.key;
        const fields = issue.fields;
        const pr = prMap[key];
        const comments = fields.comment?.comments || [];
        const hermesComments = comments.filter((c: JiraComment) =>
          extractTextFromADF(c.body).includes("Hermes has"),
        );
        const revisions = pr ? await fetchPRCommitCount(pr.id) : 0;

        return {
          key,
          summary: fields.summary,
          status: fields.status?.name,
          issuetype: fields.issuetype?.name,
          created: fields.created,
          updated: fields.updated,
          labels: fields.labels || [],
          storyPoints: fields.customfield_10036 ?? null,
          prUrl: pr?.links?.html?.href || null,
          prCommentCount: pr?.comment_count || 0,
          prState: pr?.state || null,
          hermesCommentCount: hermesComments.length,
          revisions,
          model: implementationModel,
        };
      }),
    );

    return NextResponse.json({ tickets, hermesPRCount: hermesPRs.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
