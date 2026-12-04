#!/usr/bin/env node
// PostToolUse helper: formats the file Claude just wrote with the repo's Prettier.
// Never blocks: always exits 0. Skips silently when Prettier is not installed yet,
// when the file is outside the project, or when it is a local env file.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { isAbsolute, join, posix, relative, resolve } from 'node:path';

const SUPPORTED = /\.(?:[cm]?[jt]s|[jt]sx|json|md|ya?ml|css|html)$/i;
const ENV_BASENAME = /^\.env(?:\.[\w.-]+)?$/;

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

try {
  const payload = JSON.parse(await readStdin());
  const filePath = payload?.tool_input?.file_path;
  if (typeof filePath !== 'string' || !SUPPORTED.test(filePath)) process.exit(0);
  if (ENV_BASENAME.test(posix.basename(filePath.replace(/\\/g, '/')))) process.exit(0);

  const root = process.env.CLAUDE_PROJECT_DIR ?? payload?.cwd ?? process.cwd();
  const target = relative(root, resolve(root, filePath));
  if (target.startsWith('..') || isAbsolute(target) || !existsSync(join(root, target))) {
    process.exit(0);
  }

  const prettier = join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
  if (!existsSync(prettier)) process.exit(0);

  execFileSync(
    process.execPath,
    [prettier, '--write', '--ignore-unknown', '--log-level', 'warn', target],
    { cwd: root, stdio: ['ignore', 'ignore', 'pipe'], timeout: 20000 },
  );
} catch (error) {
  const reason = error instanceof Error ? error.message.split('\n')[0] : 'unknown error';
  process.stderr.write(`format-on-write: Prettier did not run (${reason})\n`);
}

process.exit(0);
