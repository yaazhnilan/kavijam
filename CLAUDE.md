@AGENTS.md

## Claude Code

- For the `rls-review` step, use the `rls-reviewer` agent.
- `.claude/settings.json` also lints each TypeScript file right after an edit and blocks edits to migrations already on the default branch, before the commit check would.
