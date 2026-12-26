// PostToolUse hook (matcher mcp__plugin_hewitt_hewitt__.*). Records that the
// session ran a hewitt plugin MCP tool, which opens the gate for that
// session. Silent on every path; any problem exits 0.
import { mkdirSync, writeFileSync } from 'node:fs';
import { markerDir, sessionFile, parseHookInput, readStdin } from './lib.mjs';

const PREFIX = 'mcp__plugin_hewitt_hewitt__';

readStdin().then((raw) => {
  try {
    const input = parseHookInput(raw);
    if (input === null) return;
    if (typeof input.tool_name !== 'string' || !input.tool_name.startsWith(PREFIX)) return;
    const file = sessionFile(input.session_id, 'verified');
    if (file === null) return;
    mkdirSync(markerDir(), { recursive: true });
    writeFileSync(file, new Date().toISOString() + '\n');
  } catch (e) {
    // fail silently
  } finally {
    process.exitCode = 0;
  }
});
