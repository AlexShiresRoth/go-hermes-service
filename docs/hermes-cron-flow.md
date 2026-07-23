# Hermes — Cron Process Flow

All 5 cron jobs run **daily at 9 AM**. Trigger manually anytime:
```bash
hermes cron run {job_id}
```

---

## 1. `jira-ai-ready` — Stories, Tasks, Bugs

```
Poll Jira: labels = ai_ready AND status = "To Do"
           AND issuetype in (Story, Task, Bug)
           AND issuetype not in subTaskIssueTypes()
        ↓
For each ticket:
  → Transition: To Do → In Progress
  → Add label: hermes
  → git worktree add /tmp/hermes-wt-ATP-{key} off main  (parallel)
  → hermes -z "Implement ticket..." --yolo              (concurrent)
  → git commit + push ATP-{key}
  → Create Bitbucket PR: [Hermes] ATP-{key}: {summary}
    - destination: main
    - reviewers: 6 engineers assigned
  → Jira: comment PR link, → Code Review, remove ai_ready
  → Cleanup worktree
        ↓
📣 Slack #hermes-notifications: summary of all tickets processed
```

---

## 2. `jira-ai-ready-bugfix` — Bug Subtasks

```
Poll Jira: labels = ai_ready AND status = "To Do"
           AND issuetype in subTaskIssueTypes()
        ↓
For each ticket:
  → Transition: To Do → In Progress
  → Add label: hermes
  → Does origin/ATP-{parent_key} exist?
      Yes → DEST_BRANCH = ATP-{parent_key}
      No  → DEST_BRANCH = main
  → Does origin/ATP-{key} already exist? (QE retry)
      Yes → checkout existing branch (fix on top)
      No  → git worktree add off DEST_BRANCH (new branch)
  → hermes -z "Fix bug..." --yolo
  → git commit + push ATP-{key}
  → New?   → Create Bitbucket PR targeting DEST_BRANCH
    Retry? → Existing PR auto-updates via push
  → Jira: comment, → Code Review, remove ai_ready
  → DM reporter in Slack (via email lookup)
  → Cleanup worktree
        ↓
📣 Slack #hermes-qa: PRs ready for QA review
📣 Slack #hermes-notifications: summary
📣 Slack DM: reporter notified
```

---

## 3. `bitbucket-pr-comments` — Address Review Comments

```
Fetch all open PRs where title starts with [Hermes]
        ↓
For each PR, fetch comments and filter:
  SKIP: deleted, resolved, by Alex Rothenberg,
        already replied to, LGTM/looks good/approved,
        fixed/done/will remove, pure questions
  KEEP: comments requesting a code change
        ↓
For each actionable comment:
  → git checkout origin/{source_branch}
  → hermes -z "Address PR comment: {comment}" --yolo
  → git commit + push
  → Reply ✅ on Bitbucket comment
        ↓
📣 Slack #hermes-notifications: comments addressed summary
```

---

## 4. `bitbucket-pr-approvals` — Auto-transition to Ready for QA

```
Fetch all open PRs (all PRs, not just Hermes)
        ↓
For each PR:
  → Count participants where approved == true
  → If approvals >= 2:
      → Fetch Jira ticket status (from branch name ATP-{key})
      → If status == "Code Review":
          → Transition: Code Review → Ready for QA (id 2)
          → 📣 Slack #hermes-notifications: 🎉 {key} ready for QA
```

---

## 5. `bitbucket-sync-with-main` — Keep Hermes PRs Up to Date

```
Fetch all open PRs where title starts with [Hermes]
        ↓
For each PR:
  → git log origin/{branch}..origin/main (any commits?)
  → If up to date: skip (silent)
  → If behind main:
      → git worktree add /tmp/sync-wt-{branch}
      → git merge origin/main --no-edit
      → If merge OK:  push → 📣 Slack: synced {branch}
      → If conflict:  git merge --abort
                      Comment on PR: ⚠️ merge conflict, manual fix needed
                      📣 Slack: ⚠️ conflict alert
      → Cleanup worktree
```

---

## Cron Job Summary

| Job | ID | Schedule | Handles |
|---|---|---|---|
| `jira-ai-ready` | `d95ad7b503bc` | daily 9 AM | Story / Task / Bug → main |
| `jira-ai-ready-bugfix` | `31bf8ab24708` | daily 9 AM | Bug Subtask → parent branch |
| `bitbucket-pr-comments` | `f84ab16dd814` | daily 9 AM | Address review comments |
| `bitbucket-pr-approvals` | `6ba5bf432885` | daily 9 AM | 2+ approvals → Ready for QA |
| `bitbucket-sync-with-main` | `032ad05ec2bc` | every 2h | Merge main into Hermes branches |
