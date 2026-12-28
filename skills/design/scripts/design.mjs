#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REL_CLI = path.join('vendor', 'artifact-types', 'design', 'scripts', 'cli.mjs');

function existing(p) {
  return p && fs.existsSync(p) ? p : null;
}

function resolveDesignCli() {
  if (process.env.OPEN_ARTIFACTS_DESIGN_CLI) {
    const envPath = existing(path.resolve(process.env.OPEN_ARTIFACTS_DESIGN_CLI));
    if (envPath) return envPath;
  }

  try {
    const pkgUrl = import.meta.resolve('@openartifactsai/cli/package.json');
    const candidate = existing(path.join(path.dirname(fileURLToPath(pkgUrl)), REL_CLI));
    if (candidate) return candidate;
  } catch {
    // Not resolvable from local module graph; fall through to PATH / global npm.
  }

  const binNames = process.platform === 'win32'
    ? ['open-artifacts.cmd', 'open-artifacts.ps1', 'open-artifacts']
    : ['open-artifacts'];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const bin of binNames) {
      const full = path.join(dir, bin);
      if (!fs.existsSync(full)) continue;
      try {
        const real = fs.realpathSync(full);
        const fromReal = existing(path.resolve(path.dirname(real), '..', REL_CLI));
        if (fromReal) return fromReal;
      } catch {
        // Ignore unreadable symlink and try shim sibling layout below.
      }
      const fromShim = existing(path.join(dir, 'node_modules', '@openartifactsai', 'cli', REL_CLI));
      if (fromShim) return fromShim;
    }
  }

  try {
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const globalRoot = execFileSync(npmBin, ['root', '-g'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const fromGlobal = existing(path.join(globalRoot, '@openartifactsai', 'cli', REL_CLI));
    if (fromGlobal) return fromGlobal;
  } catch {
    // npm unavailable or failed.
  }

  return null;
}

const cliPath = resolveDesignCli();
if (!cliPath) {
  console.error('Install Open Artifacts CLI (Node.js 22.18+): npm install -g @openartifactsai/cli');
  process.exit(1);
}

const args = process.argv.slice(2);
const hasHelp = args.includes('--help') || args.includes('-h');
const hasType = args.some((a) => a === '--type' || a.startsWith('--type='));
if (args[0] === 'open' && !hasHelp && !hasType) {
  args.push('--type', 'design');
}

const child = spawn(process.execPath, [cliPath, ...args], { stdio: 'inherit' });
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
child.on('error', (err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
