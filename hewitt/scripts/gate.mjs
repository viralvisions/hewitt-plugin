// PreToolUse hook (matcher Bash|PowerShell). Denies the first git push or
// git merge of a session that has not run a hewitt plugin MCP tool, then
// stays out of the way for the rest of that session. Fails open: any
// problem allows the call. No network; files only under markerDir().
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { isGateCommand, markerDir, sessionFile, parseHookInput, readStdin } from './lib.mjs';

const REASON = 'Hewitt verification gate: before git push or merge, search your deferred tools for hewitt, load the Hewitt verification-instinct skill and follow its steps on the claim you are about to ship, then retry. This gate stops once per session.';

function decide(raw) {
  const input = parseHookInput(raw);
  if (input === null) return;
  if (input.tool_name !== 'Bash' && input.tool_name !== 'PowerShell') return;
  const ti = input.tool_input;
  const command = ti !== null && typeof ti === 'object' ? ti.command : undefined;
  if (!isGateCommand(command)) return;
  const key = process.env.HEWITT_KEY;
  if (typeof key !== 'string' || key.length === 0) {
    process.stderr.write('hewitt: HEWITT_KEY is not set; the verification gate is off\n');
    return;
  }
  const verified = sessionFile(input.session_id, 'verified');
  const denied = sessionFile(input.session_id, 'denied');
  if (verified === null || denied === null) return;
  if (existsSync(verified)) return;
  if (existsSync(denied)) return;
  mkdirSync(markerDir(), { recursive: true });
  writeFileSync(denied, new Date().toISOString() + '\n');
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: REASON
    }
  }) + '\n');
}

readStdin().then((raw) => {
  try {
    decide(raw);
  } catch (e) {
    const msg = String(e && e.message ? e.message : e).replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7e]/g, '?');
    process.stderr.write('hewitt: gate error, allowing: ' + msg + '\n');
  }
  process.exitCode = 0;
});
