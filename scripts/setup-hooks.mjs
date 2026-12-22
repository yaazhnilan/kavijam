// Runs after npm install: turns on the checks in .githooks for this clone.
// Does nothing outside a git clone or when hooks are already set up another way.
import { spawnSync } from "node:child_process";

const git = (...args) => spawnSync("git", args, { encoding: "utf8" });
if (git("rev-parse", "--git-dir").status === 0 && !git("config", "core.hooksPath").stdout?.trim()) git("config", "core.hooksPath", ".githooks");
