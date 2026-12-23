# AGENTS.md — SocialScaleBooster

## SmartFlow Systems Agent Policy

This repo follows the current SmartFlow Systems global agent policy.

**Ecosystem mode:** Build + learning first. SocialScaleBooster is portfolio priority 2. Do not self-assign work or advance this repo out of turn.

---

## Agent Roles

| Agent | Role |
|---|---|
| ChatGPT / SFS Control Tower | Main router and decision layer. Approves all task routes, modes, and safe next moves. |
| Hermes | Read-only planner, reviewer, repo mapper, risk checker, conflict checker, task briefer, and memory-vault organiser. Does not execute unless memory-vault update approval is separately given. |
| Claude Code / Codex | Executor only — after exact approved scope is given by Gareth. |

No agent self-assigns tasks or becomes the control layer. That role belongs to ChatGPT / SFS Control Tower.

---

## Approval Modes

**READ-ONLY ONLY (default)**
Allowed: safe, non-secret review and planning only — inspect files, map structure, produce reports.
Not allowed: edit, delete, install, npm/pnpm, builds, tests, deploys, migrations, database commands, git-changing commands, external messages, or any secret inspection.

**APPROVE MEMORY UPDATE ONLY**
Allowed: approved markdown or folder updates inside `/home/garet/personal-ai-stack/memory-vault` only.
Not allowed: repo source code edits.

**APPROVE WRITE**
Allowed: only within the exact repo, file, and scope stated in Gareth's current task message.
Still not allowed without separate approval: deploy, push, npm/pnpm install/build/test, migrations, database commands, touching secrets.

**LET'S BASH**
Allowed: scoped Bash/WSL commands only as stated in the approved task.
Does not imply destructive, deploy, migration, database, secret-handling, or git-changing approval.

---

## Source Repo and Mirror Context

GitHub is the source repo. Replit may be treated as a mirror or runtime context only when verified.

Push, sync, deploy, or Replit changes require exact approval from Gareth before execution. Do not push, sync, or deploy to Replit or any other platform without that approval.

---

## Secret Handling

Secret names and secret variable names are acceptable context:
`SFS_PAT`, `REPLIT_TOKEN`, `SFS_SYNC_URL` (set at Org → Settings → Secrets → Actions).

**Secret values are never okay.**

Do not inspect, print, copy, summarise, store, import, or expose secret values.
Do not open `.env`, auth files, credentials, private keys, token stores, API key files, cookies, customer data, billing data, database dumps, production logs, or secret-heavy exports unless Gareth gives separate explicit secret-handling approval.

---

## Health and CI Reference

Health endpoint: `GET /health → {"ok":true}` — reference only. Do not start servers, run curl, or execute health checks unless Gareth gives exact approval for this repo and task.

CI/build/test status may be checked only when commands or GitHub checks are explicitly approved. Executor agents must not run builds, tests, or CI pipelines without that approval.

---

## Bash Safety

When Bash is approved:
- Use `set -euo pipefail` in all scripts.
- Show `[paths]` affected before executing.
- Follow VERIFY+UNDO discipline: state what will change, confirm, then act.
- Bash approval does not extend to destructive commands, git-changing operations, deploys, migrations, database commands, or secret handling unless each is separately approved.

---

## Stop Condition

After completing any approved task, the executor must report:

1. File(s) changed and exact path(s)
2. Summary of what changed and why it aligns with policy
3. Confirmation no other files were touched
4. Confirmation no secrets were inspected or exposed
5. Confirmation no git/npm/pnpm/build/test/deploy/migration/database/external-message commands were run unless explicitly approved in the task
