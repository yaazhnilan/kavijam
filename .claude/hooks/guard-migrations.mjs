// Blocks edits to migrations that are already on the default branch: databases
// that ran them won't run them again, so a change there never reaches anyone.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
const file = path.relative(root, path.resolve(root, tool_input?.file_path ?? "")).replaceAll("\\", "/");
if (!/^supabase\/migrations\/.+\.sql$/.test(file)) process.exit(0);

const git = (...args) => {
  try {
    execFileSync("git", args, { cwd: root, stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
// Without a known default branch, fall back to what is committed here.
const base = git("rev-parse", "--verify", "origin/HEAD") ? "origin/HEAD" : "HEAD";
if (git("cat-file", "-e", `${base}:${file}`)) {
  console.error(`${file} is already on ${base}. Don't edit it: add a new migration instead (see the db-migration skill).`);
  process.exit(2);
}
