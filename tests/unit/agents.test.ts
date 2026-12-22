import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { skillsOutOfSync } from "../../scripts/sync-skills.mjs";

type Server = { command?: string; args?: string[]; url?: string; httpUrl?: string };
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const shape = (servers: Record<string, Server>) =>
  Object.fromEntries(Object.entries(servers).map(([name, s]) => [name, s.url ?? s.httpUrl ?? [s.command, ...(s.args ?? [])].join(" ")]));

describe("AI agent setup", () => {
  it("gives every agent the same skills", () => {
    expect(skillsOutOfSync()).toEqual([]);
  });

  it("gives every agent the same local tools", () => {
    const expected = shape(json(".mcp.json").mcpServers);
    expect(shape(json(".cursor/mcp.json").mcpServers)).toEqual(expected);
    expect(shape(json(".vscode/mcp.json").servers)).toEqual(expected);
    expect(shape(json(".gemini/settings.json").mcpServers)).toEqual(expected);
    const codex = readFileSync(".codex/config.toml", "utf8");
    for (const [name, s] of Object.entries(json(".mcp.json").mcpServers as Record<string, Server>)) {
      expect(codex).toContain(`[mcp_servers.${name}]`);
      for (const part of s.url ? [s.url] : s.args!) expect(codex).toContain(JSON.stringify(part));
    }
  });
});
