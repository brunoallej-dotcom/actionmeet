#!/usr/bin/env node
// Validates the repository's agent tooling: JSON files, hook registration, agent and
// skill frontmatter, and a behavioural smoke test of every hook.
// Node built-ins only; runs on Windows and Linux. Never opens local env files: hook
// smoke tests only pass file names as strings.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const claudeDir = join(root, '.claude');
const hooksDir = join(claudeDir, 'hooks');
const HOOK_COMMAND = /\$CLAUDE_PROJECT_DIR\/(\.claude\/hooks\/[\w.-]+\.mjs)/;
const NAME = /^[a-z][a-z0-9-]*$/;

const results = [];
const pass = (label) => results.push({ ok: true, label });
const fail = (label, reason) => results.push({ ok: false, label, reason });

function readJson(relativePath, { optional = false } = {}) {
  const fullPath = join(root, relativePath);
  if (!existsSync(fullPath)) {
    if (optional) pass(`${relativePath} absent (optional)`);
    else fail(`${relativePath} exists`, 'file not found');
    return undefined;
  }
  try {
    const value = JSON.parse(readFileSync(fullPath, 'utf8'));
    pass(`${relativePath} is valid JSON`);
    return value;
  } catch (error) {
    fail(`${relativePath} is valid JSON`, error instanceof Error ? error.message : 'parse error');
    return undefined;
  }
}

// Minimal frontmatter reader: top-level `key: value` pairs, including folded `>`/`|` blocks.
function frontmatter(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines[0] !== '---') return undefined;
  const end = lines.indexOf('---', 1);
  if (end === -1) return undefined;
  const fields = {};
  for (let index = 1; index < end; index += 1) {
    const match = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(lines[index] ?? '');
    if (!match) continue;
    const [, key, rawValue] = match;
    let value = (rawValue ?? '').trim();
    if (value === '>' || value === '|' || value === '>-' || value === '|-') {
      const block = [];
      while (index + 1 < end && /^\s+\S/.test(lines[index + 1] ?? '')) {
        index += 1;
        block.push((lines[index] ?? '').trim());
      }
      value = block.join(' ');
    }
    fields[key] = value.replace(/^['"]|['"]$/g, '');
  }
  return fields;
}

function checkFrontmatter(label, filePath, expectedName) {
  const fields = frontmatter(readFileSync(filePath, 'utf8'));
  if (!fields) return fail(label, 'missing frontmatter block');
  if (!NAME.test(fields.name ?? '')) return fail(label, `invalid name "${fields.name ?? ''}"`);
  if (fields.name !== expectedName) {
    return fail(label, `name "${fields.name}" does not match "${expectedName}"`);
  }
  if (!fields.description) return fail(label, 'empty description');
  return pass(label);
}

function runHook(file, input) {
  const result = spawnSync(process.execPath, [join(hooksDir, file)], {
    input,
    encoding: 'utf8',
    timeout: 10000,
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function expectHook(file, description, input, expectedStatus, stdoutIncludes) {
  const label = `${file}: ${description} -> exit ${expectedStatus}`;
  if (!existsSync(join(hooksDir, file))) return fail(label, 'hook file not found');
  const payload = typeof input === 'string' ? input : JSON.stringify(input);
  const { status, stdout, stderr } = runHook(file, payload);
  if (status !== expectedStatus) {
    const detail = stderr.trim().split('\n')[0] ?? '';
    return fail(label, `got exit ${String(status)}${detail ? ` (${detail})` : ''}`);
  }
  if (stdoutIncludes && !stdout.includes(stdoutIncludes)) {
    return fail(label, `stdout does not contain "${stdoutIncludes}"`);
  }
  return pass(label);
}

const tool = (toolName, toolInput) => ({ tool_name: toolName, tool_input: toolInput });

// 1. JSON files
const settings = readJson('.claude/settings.json');
const mcp = readJson('.mcp.json');
readJson('.claude/settings.local.json', { optional: true });

if (mcp !== undefined) {
  const servers = mcp?.mcpServers;
  if (servers && typeof servers === 'object' && !Array.isArray(servers)) {
    pass('.mcp.json has an "mcpServers" object');
  } else fail('.mcp.json has an "mcpServers" object', 'missing or not an object');
}

// 2. Hook registration
const registered = new Set();
if (settings !== undefined) {
  const hooks = settings?.hooks;
  if (!hooks || typeof hooks !== 'object') fail('settings.json declares hooks', 'no hooks object');
  for (const [event, groups] of Object.entries(hooks ?? {})) {
    if (!Array.isArray(groups)) {
      fail(`hooks.${event} is an array`, 'not an array');
      continue;
    }
    for (const group of groups) {
      for (const hook of Array.isArray(group?.hooks) ? group.hooks : []) {
        const label = `hooks.${event} command "${String(hook?.command)}"`;
        if (hook?.type !== 'command') {
          fail(label, `type is "${String(hook?.type)}", expected "command"`);
          continue;
        }
        const match = HOOK_COMMAND.exec(String(hook.command));
        if (!match?.[1]) {
          fail(label, 'command does not point to $CLAUDE_PROJECT_DIR/.claude/hooks/*.mjs');
          continue;
        }
        const scriptPath = match[1];
        if (existsSync(join(root, scriptPath))) {
          registered.add(scriptPath.split('/').pop());
          pass(`hooks.${event} -> ${scriptPath} exists`);
        } else fail(`hooks.${event} -> ${scriptPath} exists`, 'file not found');
      }
    }
  }
}

// 3. Every hook file is registered
const hookFiles = existsSync(hooksDir)
  ? readdirSync(hooksDir).filter((name) => name.endsWith('.mjs'))
  : [];
for (const file of hookFiles) {
  if (registered.has(file)) pass(`.claude/hooks/${file} is registered`);
  else fail(`.claude/hooks/${file} is registered`, 'not referenced by settings.json hooks');
}

// 4. Agents
const agentsDir = join(claudeDir, 'agents');
for (const file of existsSync(agentsDir) ? readdirSync(agentsDir) : []) {
  if (!file.endsWith('.md')) continue;
  const agentPath = join(agentsDir, file);
  checkFrontmatter(`agent ${file} frontmatter`, agentPath, file.slice(0, -3));
  // `memory` makes Claude Code add Read, Write and Edit to the agent, so it would turn a
  // read-only agent (no Write/Edit in `tools`) into one that can edit files.
  const fields = frontmatter(readFileSync(agentPath, 'utf8')) ?? {};
  const readOnly = fields.tools !== undefined && !/\b(?:Write|Edit)\b/.test(fields.tools);
  const label = `agent ${file} stays read-only (no memory without Write/Edit)`;
  if (readOnly && fields.memory) fail(label, `memory "${fields.memory}" grants Write/Edit`);
  else if (readOnly) pass(label);
}

// 5. Skills
const skillsDir = join(claudeDir, 'skills');
for (const dir of existsSync(skillsDir) ? readdirSync(skillsDir) : []) {
  if (!statSync(join(skillsDir, dir)).isDirectory()) continue;
  const skillFile = join(skillsDir, dir, 'SKILL.md');
  if (!existsSync(skillFile)) fail(`skill ${dir} has SKILL.md`, 'file not found');
  else checkFrontmatter(`skill ${dir} frontmatter`, skillFile, dir);
}

// 6. Hook smoke tests (exit 0 = allow, exit 2 = block)
const fakeAwsKey = 'AKIA' + 'ABCDEFGHIJKLMNOP';
const secrets = 'guard-secrets.mjs';
expectHook(secrets, 'Read .env', tool('Read', { file_path: '.env' }), 2);
expectHook(secrets, 'Read apps/api/.env', tool('Read', { file_path: 'apps/api/.env' }), 2);
expectHook(
  secrets,
  'Read apps/api/.env.example',
  tool('Read', { file_path: 'apps/api/.env.example' }),
  0,
);
expectHook(
  secrets,
  'Bash cat apps/api/.env.local',
  tool('Bash', { command: 'cat apps/api/.env.local' }),
  2,
);
expectHook(
  secrets,
  'Bash cat apps/api/.env.example',
  tool('Bash', { command: 'cat apps/api/.env.example' }),
  0,
);
expectHook(
  secrets,
  'Write content with an AWS-like key',
  tool('Write', { file_path: 'apps/api/src/x.ts', content: `const key = '${fakeAwsKey}';` }),
  2,
);
expectHook(
  secrets,
  'Write harmless content',
  tool('Write', { file_path: 'apps/api/src/x.ts', content: 'export const ok = 1;' }),
  0,
);
expectHook(secrets, 'invalid JSON input', 'not json', 2);

const commands = 'guard-commands.mjs';
expectHook(commands, 'npm install', tool('Bash', { command: 'npm install left-pad' }), 2);
expectHook(commands, 'npm view', tool('Bash', { command: 'npm view vitest version' }), 0);
expectHook(commands, 'yarn add', tool('Bash', { command: 'yarn add left-pad' }), 2);
expectHook(commands, 'npx', tool('Bash', { command: 'npx left-pad' }), 2);
expectHook(
  commands,
  'git push --force',
  tool('Bash', { command: 'git push --force origin feat/x' }),
  2,
);
expectHook(commands, 'git push origin main', tool('Bash', { command: 'git push origin main' }), 2);
expectHook(
  commands,
  'git push feature branch',
  tool('Bash', { command: 'git push -u origin feat/api-foundation' }),
  0,
);
expectHook(commands, 'pnpm test', tool('Bash', { command: 'pnpm test' }), 0);
expectHook(commands, 'Edit pnpm-lock.yaml', tool('Edit', { file_path: 'pnpm-lock.yaml' }), 2);
const lockfileCases = [
  ['redirect into the lockfile', 'echo x > pnpm-lock.yaml', 2],
  ['append into a lockfile path', 'cat a >> ./pnpm-lock.yaml', 2],
  ['sed -i on the lockfile', 'sed -i s/a/b/ pnpm-lock.yaml', 2],
  ['tee into the lockfile', 'echo x | tee pnpm-lock.yaml', 2],
  ['arrow function naming the lockfile', `node -e "f.filter((x) => x !== 'pnpm-lock.yaml')"`, 0],
  ['lockfile diff redirected elsewhere', 'git diff main -- pnpm-lock.yaml > lock.diff', 0],
  ['redirect into a lockfile-like name', 'cat a > pnpm-lock.yaml.bak', 0],
  ['redirect into the lockfile inside a subshell', '(echo x > pnpm-lock.yaml)', 2],
  ['noclobber redirect into the lockfile', 'echo x >| pnpm-lock.yaml', 2],
  ['sed with -i after another flag', 'sed -E -i s/a/b/ pnpm-lock.yaml', 2],
  ['sed --in-place on the lockfile', 'sed --in-place s/a/b/ pnpm-lock.yaml', 2],
  ['sed reading the lockfile', 'sed -n 1,5p pnpm-lock.yaml', 0],
];
for (const [description, command, expected] of lockfileCases) {
  expectHook(commands, description, tool('Bash', { command }), expected);
}

const format = 'format-on-write.mjs';
expectHook(format, 'missing file', tool('Write', { file_path: 'does-not-exist.ts' }), 0);
expectHook(format, 'invalid JSON input', 'not json', 0);

expectHook('session-context.mjs', 'injects NOTES.md status', '{}', 0, 'Status atual');

// Report
for (const result of results) {
  process.stdout.write(
    result.ok ? `PASS ${result.label}\n` : `FAIL ${result.label}: ${result.reason}\n`,
  );
}
const failed = results.filter((result) => !result.ok).length;
process.stdout.write(`\n${results.length - failed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
