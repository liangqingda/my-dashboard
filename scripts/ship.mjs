#!/usr/bin/env node
/**
 * 一条命令走完交付门禁：typecheck → lint → build → 只 add 指定文件 → commit → push → 复核。
 *
 * 存在的理由：提交曾被当成「聊完再做的事」，被追问几轮后就漏掉，源码改动留在工作区没进版本库。
 * 现在把「校验 → 提交 → 推送 → 复核」压成一条命令，交付时跑它，漏提交没有发生的余地。
 *
 * 用法：pnpm ship -m "feat(xxx): 说明" -- <本次改动的文件…>
 *
 * 只 add 参数里列出的文件，暂存区混进别的路径就中止；工作区其余未提交改动原样保留。
 * 任何一步失败都直接退出，不把「已 add 未提交」的中间态留给下一条命令。
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const USAGE = '用法：pnpm ship -m "<提交说明>" -- <本次改动的文件…>';

function fail(reason) {
  process.stderr.write(`✗ ${reason}\n${USAGE}\n`);
  process.exit(1);
}

function run(command, args) {
  execFileSync(command, args, { stdio: 'inherit' });
}

function capture(command, args) {
  return execFileSync(command, args, { encoding: 'utf8' }).trim();
}

const argv = process.argv.slice(2);
const messageIndex = argv.indexOf('-m');
const filesIndex = argv.indexOf('--');

if (messageIndex === -1 || messageIndex + 1 >= argv.length) fail('缺提交说明 -m');
if (filesIndex === -1 || filesIndex < messageIndex) fail('缺 -- 与本次改动的文件清单');

const message = argv[messageIndex + 1];
const files = argv.slice(filesIndex + 1).filter(Boolean);

if (files.length === 0) fail('文件清单为空，至少列一个本次改动的文件');

const missing = files.filter((file) => !existsSync(path.resolve(file)));

if (missing.length > 0) fail(`找不到这些文件：${missing.join('、')}`);

process.stdout.write(`▸ 门禁：typecheck / lint / build（${files.length} 个文件待提交）\n`);
run('pnpm', ['typecheck']);
run('pnpm', ['lint']);
run('pnpm', ['build']);

process.stdout.write('▸ 暂存本次改动的文件\n');
run('git', ['add', '--', ...files]);

/** 暂存区必须恰好是这份清单：多出任何路径都说明 add 的范围不对 */
const staged = capture('git', ['diff', '--cached', '--name-only'])
  .split('\n')
  .filter(Boolean);
const extra = staged.filter((file) => !files.includes(file));

if (extra.length > 0) fail(`暂存区混进了不在清单里的文件：${extra.join('、')}`);

process.stdout.write(`▸ 提交：${message}\n`);
run('git', ['commit', '-m', message]);
run('git', ['push']);

const hash = capture('git', ['log', '-1', '--format=%h']);
const left = capture('git', ['status', '--short'])
  .split('\n')
  .filter(Boolean);
const stillDirty = left.filter((line) => files.includes(line.slice(3).trim()));

if (stillDirty.length > 0) fail(`提交后仍有本次文件未入库：${stillDirty.join('、')}`);

process.stdout.write(`✓ 已提交并推送 ${hash}\n`);

if (left.length > 0) {
  process.stdout.write(`  工作区仍有 ${left.length} 项与本次无关的既有改动（按约定保留）：\n`);

  for (const line of left) process.stdout.write(`  ${line}\n`);
}
