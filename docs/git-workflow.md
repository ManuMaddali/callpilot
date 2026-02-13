# Git Workflow for SMBs-Agent

This guide keeps your repo clean and your daily Git usage simple.

## 1) What should be tracked vs ignored

Track source and project files:

- Application code (`backend/app`, `frontend/pages`, etc.)
- Tests (`backend/tests`)
- Docs (`docs/`)
- Config templates (`*.example`)

Do not track local/generated files:

- Secrets/local env files (`.env`)
- Runtime logs (`backend/logs/**`, `*.log`, `*.jsonl`)
- Local databases (`*.db`, `*.sqlite*`)
- Build/cache outputs (`*.tsbuildinfo`, Python caches)

If a file is already tracked, adding it to `.gitignore` is not enough. Untrack it once with:

```bash
git rm -r --cached <path>
```

## 2) Standard branch workflow

Start from latest `main`:

```bash
git checkout main
git pull
git checkout -b feature/<short-name>
```

Work in small chunks and inspect before commit:

```bash
git status
git diff
```

Stage only relevant files (avoid `git add .` unless you reviewed everything):

```bash
git add backend/app/services/call_graph/plumber_graph.py backend/tests/test_plumber_call_graph.py
```

Commit with an intent-focused message:

```bash
git commit -m "Fix plumber call graph routing for follow-up edge case"
```

Push and open a PR:

```bash
git push -u origin feature/<short-name>
```

After merge:

```bash
git checkout main
git pull
git branch -d feature/<short-name>
```

## 3) Daily commands cheat sheet

Check what changed:

```bash
git status
```

See unstaged changes:

```bash
git diff
```

See staged changes:

```bash
git diff --staged
```

Unstage a file:

```bash
git restore --staged <file>
```

Discard local edits in one file (careful):

```bash
git restore <file>
```

Temporarily save work:

```bash
git stash push -m "wip: short note"
git stash pop
```

## 4) Commit message pattern

Use short, clear messages:

- `feat: add plumber lead callback scheduling`
- `fix: prevent duplicate call graph branch`
- `test: cover call state merge edge case`
- `docs: add plumber ops runbook updates`

Simple format:

`<type>: <what changed and why>`

## 5) Quick clean-up checklist before pushing

- `git status` is clean except intended files
- No `.env`, logs, DB files, or build outputs staged
- Tests for touched area pass
- Commit message explains intent

## 6) Recovery tips

Find a past change:

```bash
git log --oneline --decorate --graph -20
```

Recover deleted file from latest commit:

```bash
git checkout HEAD -- <path>
```

Revert a bad commit safely (shared history):

```bash
git revert <commit-sha>
```

Avoid `git reset --hard` unless you intentionally want to discard local work.
