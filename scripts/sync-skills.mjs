// Copies .agents/skills (read by most AI agents) to .claude/skills (read by Claude Code).
// Real copies, because git symlinks turn into text files on Windows.
//   node scripts/sync-skills.mjs          copy
//   node scripts/sync-skills.mjs --check  fail if the copies differ
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = path.join(root, ".agents/skills");
const to = path.join(root, ".claude/skills");

/** Files under a folder, by relative path. OpenSpec's own marker file is not a skill. */
function files(dir) {
  if (!existsSync(dir)) return new Map();
  return new Map(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((f) => !f.isDirectory() && f.name !== ".openspec-target")
      .map((f) => path.join(f.parentPath, f.name))
      .map((f) => [path.relative(dir, f).replaceAll("\\", "/"), readFileSync(f, "utf8").replaceAll("\r\n", "\n")]),
  );
}

/** Skill files that are missing, extra or different in .claude/skills. */
export function skillsOutOfSync() {
  const [a, b] = [files(from), files(to)];
  return [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).sort();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (process.argv.includes("--check")) {
    const off = skillsOutOfSync();
    if (off.length) {
      console.error(`.claude/skills differs from .agents/skills:\n  ${off.join("\n  ")}\nEdit .agents/skills, then run: npm run skills:sync`);
      process.exit(1);
    }
  } else {
    rmSync(to, { recursive: true, force: true });
    cpSync(from, to, { recursive: true, filter: (f) => path.basename(f) !== ".openspec-target" });
    console.log("Copied .agents/skills to .claude/skills");
  }
}
