@AGENTS.md

## Claude Code

- After changing anything in `supabase/migrations/`, have the `rls-reviewer` agent check it.
- `.claude/settings.json` lints each TypeScript file after an edit and blocks edits to migrations already on the default branch. If a hook stops you, fix the cause instead of working around it.
- MCP servers in `.mcp.json`: `next-devtools` needs `npm run dev`, `supabase-local` needs `npx supabase start`, `playwright` opens pages in a phone-sized browser. They only reach local services.
