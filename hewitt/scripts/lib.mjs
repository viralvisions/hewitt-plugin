// Shared helpers for the hewitt plugin hooks. Pure where possible; the only
// side effects live in readStdin and the callers' file writes.
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Global git options that take the next word as their value.
const VALUE_OPTS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env', '--super-prefix']);

function unquote(t) {
  return t.replace(/^["']+/, '').replace(/["']+$/, '');
}

// Split a shell command into segments on ; && || | & and newlines.
export function splitSegments(command) {
  if (typeof command !== 'string' || command.length === 0) return [];
  return command.split(/\|\||&&|[|;&\r\n]/);
}

// The git subcommand of one segment, or null when the segment is not a git
// invocation. Leading NAME=value assignments are skipped; git (or a path
// ending in git or git.exe, quoted or not) must be the first word; global
// options are skipped (the value after -C, -c and the other VALUE_OPTS
// spelled without =); the next word is returned, lowercased.
export function gitSubcommand(segmentText) {
  if (typeof segmentText !== 'string') return null;
  const tok = segmentText.trim().split(/\s+/).filter((t) => t.length > 0);
  let i = 0;
  while (i < tok.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tok[i])) i++;
  if (i >= tok.length) return null;
  const exe = unquote(tok[i]).split(/[\\/]/).pop().toLowerCase();
  if (exe !== 'git' && exe !== 'git.exe') return null;
  let j = i + 1;
  while (j < tok.length && tok[j].startsWith('-')) {
    if (VALUE_OPTS.has(tok[j])) j++;
    j++;
  }
  if (j >= tok.length) return null;
  const sub = unquote(tok[j]).toLowerCase();
  return sub.length > 0 ? sub : null;
}

// True when any segment's git subcommand is exactly push or merge.
export function isGateCommand(command) {
  for (const seg of splitSegments(command)) {
    const sub = gitSubcommand(seg);
    if (sub === 'push' || sub === 'merge') return true;
  }
  return false;
}

export function markerDir() {
  return join(tmpdir(), 'hewitt-gate');
}

// A usable session id is 1 to 128 chars of [A-Za-z0-9_-]; anything else
// gets no file (null).
export function usableSessionId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
}

export function sessionFile(id, kind) {
  if (!usableSessionId(id)) return null;
  if (kind !== 'verified' && kind !== 'denied') return null;
  return join(markerDir(), id + '.' + kind);
}

// Parse hook stdin JSON; null when it is not a JSON object.
export function parseHookInput(raw) {
  try {
    let s = String(raw);
    if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
    const v = JSON.parse(s);
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch (e) {
    return null;
  }
}

export function readStdin() {
  return new Promise((resolve) => {
    let raw = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { raw += c; });
    process.stdin.on('end', () => resolve(raw));
    process.stdin.on('error', () => resolve(raw));
  });
}
