#!/usr/bin/env node
// PreToolUse guard: blocks access to local env files and writes that contain secrets.
// Contract: exit 0 = allow; exit 2 = block (reason on stderr, shown to Claude).
// Fails closed on unreadable input. Node built-ins only (runs on Windows and Linux).
import { posix } from 'node:path';

const ALLOWED_ENV_FILES = new Set(['.env.example']);
const ENV_BASENAME = /^\.env(?:\.[\w.-]+)?$/;
// `.env` or `.env.<suffix>` as a standalone path segment inside a shell command.
const ENV_IN_COMMAND = /(?:^|[\s'"=:/<>|;&(])(\.env(?:\.[\w.-]+)?)(?=$|[\s'"`;|&)<>])/g;

const SECRET_PATTERNS = [
  ['private key block', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
  ['AWS access key id', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['Stripe live key', /\b[rs]k_live_[A-Za-z0-9]{20,}\b/],
  ['Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{20,}\b/],
  ['OpenAI API key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
];

function block(reason) {
  process.stderr.write(
    `Blocked by .claude/hooks/guard-secrets.mjs: ${reason}. ` +
      'Do not retry or work around this; ask the user to handle it.\n',
  );
  process.exit(2);
}

function baseName(filePath) {
  return posix.basename(String(filePath).replace(/\\/g, '/'));
}

function isProtectedEnvPath(filePath) {
  const name = baseName(filePath);
  return ENV_BASENAME.test(name) && !ALLOWED_ENV_FILES.has(name);
}

function protectedEnvInCommand(command) {
  for (const match of command.matchAll(ENV_IN_COMMAND)) {
    const name = match[1];
    if (name !== undefined && !ALLOWED_ENV_FILES.has(name)) return name;
  }
  return undefined;
}

function writtenContent(toolName, input) {
  switch (toolName) {
    case 'Write':
      return [input.content];
    case 'Edit':
      return [input.new_string];
    case 'MultiEdit':
      return Array.isArray(input.edits) ? input.edits.map((edit) => edit?.new_string) : [];
    case 'NotebookEdit':
      return [input.new_source];
    default:
      return [];
  }
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

let payload;
try {
  payload = JSON.parse(await readStdin());
} catch {
  block('hook input is not valid JSON');
}

const toolName = String(payload?.tool_name ?? '');
const input = payload?.tool_input ?? {};

if (toolName === 'Bash') {
  const name = protectedEnvInCommand(String(input.command ?? ''));
  if (name) block(`the command references the local env file "${name}"`);
  process.exit(0);
}

const paths = [input.file_path, input.notebook_path, input.path, input.glob]
  .concat(toolName === 'Glob' ? [input.pattern] : [])
  .filter((value) => typeof value === 'string' && value.length > 0);

for (const candidate of paths) {
  if (isProtectedEnvPath(candidate)) block(`"${baseName(candidate)}" is a local env file`);
}

for (const text of writtenContent(toolName, input)) {
  if (typeof text !== 'string') continue;
  for (const [label, pattern] of SECRET_PATTERNS) {
    if (pattern.test(text)) block(`the new content looks like a ${label}`);
  }
}

process.exit(0);
