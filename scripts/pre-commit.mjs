// Runs before every commit, whichever AI agent or person makes it (see .githooks/pre-commit).
// Refuses edits to migrations that are already on the default branch, secret files,
// skill copies that drifted apart, and TypeScript that fails the linter.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { skillsOutOfSync } from "./sync-skills.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
const works = (...args) => {
  try {
    git(...args);
    return true;
  } catch {
    return false;
  }
};
const staged = (filter) => git("diff", "--cached", "--name-only", "--no-renames", "-z", `--diff-filter=${filter}`).split("\0").filter(Boolean);
const problems = [];

const base = works("rev-parse", "--verify", "origin/HEAD") ? "origin/HEAD" : "HEAD";
const mergingOldWork = works("rev-parse", "--verify", "MERGE_HEAD");
for (const f of mergingOldWork ? [] : staged("ACMD").filter((f) => /^supabase\/migrations\/.+\.sql$/.test(f))) {
  if (works("cat-file", "-e", `${base}:${f}`)) problems.push(`${f} is already on ${base}. Restore it and add a new migration instead (see the db-migration skill).`);
}

for (const f of staged("ACMR")) {
  const name = path.basename(f);
  if (/^\.env(\..+)?$/.test(name) && name !== ".env.example") problems.push(`${f} can hold secrets. Unstage it: git restore --staged ${f}`);
}

const off = skillsOutOfSync();
if (off.length) problems.push(`Skill copies differ (${off.join(", ")}). Edit .agents/skills, run npm run skills:sync, and stage both folders.`);

const code = staged("ACMR").filter((f) => /\.(ts|tsx|mjs)$/.test(f) && existsSync(f));
const eslint = "node_modules/eslint/bin/eslint.js";
if (code.length && existsSync(eslint)) {
  const run = spawnSync(process.execPath, [eslint, "--quiet", "--no-warn-ignored", ...code], { encoding: "utf8" });
  if (run.status) problems.push(run.stdout || run.stderr);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
