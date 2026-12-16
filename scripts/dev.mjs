import { spawn } from 'node:child_process';

const children = [
  spawn(process.execPath, ['--watch', 'scripts/server/index.ts', '--dev'], {
    stdio: 'inherit',
  }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], {
    stdio: 'inherit',
  }),
];

let stopping = false;
const stop = (code = 0) => {
  if (stopping) return;

  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
};

for (const child of children) {
  child.once('error', () => stop(1));
  child.once('exit', (code) => stop(code ?? 1));
}

process.once('SIGINT', () => stop());
process.once('SIGTERM', () => stop());
