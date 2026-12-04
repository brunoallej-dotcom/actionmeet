#!/usr/bin/env node
// PreToolUse guard: enforces repository command rules.
// - pnpm only (npm read-only subcommands allowed; npx/yarn blocked)
// - no manual edits to pnpm-lock.yaml
// - no force push, no push to main/master
// Contract: exit 0 = allow; exit 2 = block (reason on stderr). Node built-ins only.
import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';

const PROTECTED_BRANCHES = new Set(['main', 'master']);
const NPM_READ_ONLY =
  /^npm\s+(?:view|info|show|v|search|ls|list|outdated|explain|why|help|-v|--version)\b/;

function block(reason) {
  process.stderr.write(
    `Blocked by .claude/hooks/guard-commands.mjs: ${reason}. ` +
      'Do not retry or work around this; ask the user if it is really needed.\n',
  );
  process.exit(2);
}

function projectDir(payload) {
  return process.env.CLAUDE_PROJECT_DIR ?? payload?.cwd ?? process.cwd();
}

function segments(command) {
  return command
    .split(/&&|\|\||;|\||\n/)
    .map((part) => part.trim().replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/, ''))
    .filter((part) => part.length > 0);
}

function currentBranch(cwd) {
  try {
    return execFileSync('git', ['branch', '--show-current'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    }).trim();
  } catch {
    return '';
  }
}

function checkGitPush(segment, cwd) {
  const match = /^git\s+(?:-C\s+\S+\s+)?push\b(.*)$/.exec(segment);
  if (!match) return;
  const args = (match[1] ?? '').trim().split(/\s+/).filter(Boolean);

  if (args.some((arg) => /^(?:-f|--force(?:-with-lease|-if-includes)?(?:=.*)?)$/.test(arg))) {
    block('force push is not allowed');
  }
  if (args.some((arg) => arg === '--all' || arg === '--mirror')) {
    block('pushing all refs could update main/master');
  }

  const refspecs = args.filter((arg) => !arg.startsWith('-')).slice(1);
  for (const refspec of refspecs) {
    if (refspec.startsWith('+')) block('force push via "+refspec" is not allowed');
    const target = refspec.includes(':') ? refspec.split(':').pop() : refspec;
    const branch = String(target).replace(/^refs\/heads\//, '');
    if (PROTECTED_BRANCHES.has(branch) || (refspec === 'HEAD' && isOnProtected(cwd))) {
      block(`direct push to "${branch}" is not allowed; push a feat/* branch and open a PR`);
    }
  }
  if (refspecs.length === 0 && isOnProtected(cwd)) {
    block('the current branch is main/master; push a feat/* branch and open a PR');
  }
}

function isOnProtected(cwd) {
  return PROTECTED_BRANCHES.has(currentBranch(cwd));
}

function checkSegment(segment, cwd) {
  if (/^(?:npx|yarn|yarnpkg)\b/.test(segment)) {
    block('this repository uses pnpm (use "pnpm add", "pnpm exec" or "pnpm dlx")');
  }
  if (/^npm\b/.test(segment) && !NPM_READ_ONLY.test(segment)) {
    block(
      'this repository uses pnpm; only read-only npm subcommands (view, info, ls...) are allowed',
    );
  }
  if (/pnpm-lock\.yaml/.test(segment) && /(?:\bsed\s+-i|\bperl\s+-\w*i|\btee\b|>)/.test(segment)) {
    block('pnpm-lock.yaml is generated; change dependencies with pnpm instead of editing it');
  }
  checkGitPush(segment, cwd);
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
  const cwd = projectDir(payload);
  for (const segment of segments(String(input.command ?? ''))) checkSegment(segment, cwd);
  process.exit(0);
}

if (['Write', 'Edit', 'MultiEdit'].includes(toolName)) {
  const name = posix.basename(String(input.file_path ?? '').replace(/\\/g, '/'));
  if (name === 'pnpm-lock.yaml') {
    block('pnpm-lock.yaml is generated; change dependencies with pnpm instead of editing it');
  }
}

process.exit(0);
