// Lints the file that was just edited and hands any errors back to Claude.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
const file = path.resolve(root, tool_input?.file_path ?? "");
const eslint = path.join(root, "node_modules/eslint/bin/eslint.js");
const inRepo = !path.relative(root, file).startsWith("..");
if (!inRepo || !/\.(ts|tsx|mjs)$/.test(file) || !existsSync(file) || !existsSync(eslint)) process.exit(0);

const run = spawnSync(process.execPath, [eslint, "--quiet", "--no-warn-ignored", file], { cwd: root, encoding: "utf8" });
if (run.status) {
  console.error(run.stdout || run.stderr);
  process.exit(2);
}
