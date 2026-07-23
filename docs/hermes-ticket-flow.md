# Hermes — Ticket Creation Flow

How to label Jira tickets so Hermes picks them up automatically.

---

## Story / Task / Bug (non-subtask)

```
1. Create Jira ticket
   └── issuetype: Story | Task | Bug
2. Set status: To Do
3. Add label: ai_ready
        ↓
   ⚙️  jira-ai-ready cron fires (daily 9 AM)
        ↓
   Hermes implements → branch off main → [Hermes] PR → main
```

---

## Bug Subtask (fix for existing ticket)

```
1. Create Bug Subtask under parent ticket (e.g. ATP-3862)
   └── issuetype: Bug Subtask
2. Set status: To Do
3. Add label: ai_ready
        ↓
   ⚙️  jira-ai-ready-bugfix cron fires (daily 9 AM)
        ↓
   Hermes fixes → branch off parent branch → [Hermes] PR → parent branch
```

---

## QE Retry (bug found after review)

```
QE finds a bug on an existing Hermes PR
        ↓
1. Move ticket back to: To Do
2. Re-add label: ai_ready
   (same ticket — no new ticket needed)
        ↓
   ⚙️  jira-ai-ready-bugfix cron fires
        ↓
   Hermes retries on EXISTING branch + PR
   (no new PR created — existing PR auto-updates via push)
```

---

## Quick Reference

| Scenario | issuetype | Status | Label | Cron | Branch base | PR target |
|---|---|---|---|---|---|---|
| Feature / story | Story, Task | To Do | `ai_ready` | `jira-ai-ready` | `main` | `main` |
| Standalone bug | Bug | To Do | `ai_ready` | `jira-ai-ready` | `main` | `main` |
| Bug subtask | Bug Subtask | To Do | `ai_ready` | `jira-ai-ready-bugfix` | parent branch | parent branch |
| QE retry | any | To Do | `ai_ready` | `jira-ai-ready-bugfix` | existing branch | existing PR |

---

## Labels Applied by Hermes

| Label | Applied when | Removed when |
|---|---|---|
| `hermes` | Hermes picks up the ticket | Never — stays permanently |
| `ai_ready` | You add it to trigger Hermes | After Hermes processes the ticket |
