/**
 * 程序坞快照里的隔空投送目标：只做结构校验。
 *
 * 存的是几十字节的定位信息（仓库键 + 笔记名，或文件页的绝对路径），
 * 恢复窗靠它继续投同一篇。读不懂就当没有：只丢这一颗按钮，整条窗照旧恢复。
 */

import type { AirdropSource, AirdropTarget } from '@/contracts/files';

const AIRDROP_SOURCES: readonly AirdropSource[] = [
  'english-notes',
  'english-grammar',
  'tech',
  'gov-job',
];

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

const isAirdropSource = (value: unknown): value is AirdropSource =>
  typeof value === 'string' &&
  AIRDROP_SOURCES.some((source) => source === value);

export const decodeAirdropTarget = (value: unknown): AirdropTarget | undefined => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }

  const target = value as Record<string, unknown>;

  if (isText(target.path)) {
    return { path: target.path };
  }

  return isAirdropSource(target.source) && isText(target.name)
    ? { name: target.name, source: target.source }
    : undefined;
};

/**
 * 页面标识 → 记录仓库键。`tech-study` / `english-grammar` 两个学习页的标识
 * 本身就是仓库口径的一半（语法篇落在 `grammar/`，其余进 `tech`）。
 */
const SOURCE_BY_SCOPE: Record<string, AirdropSource | undefined> = {
  'english-review-notes': 'english-notes',
  'english-grammar': 'english-grammar',
  'tech-notes': 'tech',
  'tech-study': 'tech',
  'gov-job-notes': 'gov-job',
};

export const airdropFromScope = (
  storageScope: string,
  relativePath: string | undefined,
): AirdropTarget | undefined => {
  const source = SOURCE_BY_SCOPE[storageScope];

  if (source === undefined || relativePath === undefined) {
    return undefined;
  }

  /* 学习页两种来源共用一个标识列表：语法篇按 `grammar/` 前缀再分一次，与页面弹窗同一口径 */
  const resolved =
    storageScope === 'tech-study' && relativePath.startsWith('grammar/')
      ? 'english-grammar'
      : source;

  return { name: relativePath, source: resolved };
};
