/**
 * 公考仓库的定位与契约核对。
 *
 * `../learn-gov-job/contract.json` 由数据仓库自己声明本工作台依赖的那几件事，
 * 这里只读它、逐项比对本项目的常量：对不上就把差异说出来，而不是让页面「正常但为空」
 * （口径见 `src/pages/GovJobNotes/README.md`）。
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { isObject } from '../shared/is-object.ts';

import {
  CATEGORY_CONFIG_FILE,
  ERRORS_DIR,
  ERRORS_FILE,
  NOTES_DIR,
  RECORDS_FILE,
} from './gov-job-notes-store.ts';

/** 本项目支持的公考契约版本：数据仓库改目录 / 文件位置时 +1，本项目先改这里 */
export const CONTRACT_VERSION = 1;

/** 公考仓库默认取与本项目同级的目录名 */
const DEFAULT_REPO_DIR = 'learn-gov-job';

/**
 * 公考仓库根目录：默认 `../learn-gov-job`，可用环境变量 `GOV_JOB_REPO_DIR` 指定其它路径。
 */
export const govJobRepoDir = (root: string): string =>
  path.resolve(
    process.env.GOV_JOB_REPO_DIR ?? path.join(root, '..', DEFAULT_REPO_DIR),
  );

/** 契约里本项目真正会读到的字段 */
export type GovJobContract = {
  contractVersion?: number;
  notesDir?: string;
  errorsDir?: string;
  recordsFile?: string;
  errorsFile?: string;
  categoriesFile?: string;
};

/**
 * 读数据仓库的 `contract.json`。
 * 读不到或不是对象时抛中文原因：这属于部署前提，不该被当成「这页没数据」。
 */
export const readGovJobContract = async (
  repoDir: string,
): Promise<GovJobContract> => {
  const file = path.join(repoDir, 'contract.json');

  let raw: unknown;

  try {
    raw = JSON.parse(await readFile(file, 'utf-8')) as unknown;
  } catch (error) {
    throw new Error(
      `读不到 learn-gov-job 的 contract.json（${file}）：${
        error instanceof Error ? error.message : '未知原因'
      }`,
    );
  }

  if (!isObject(raw)) {
    throw new Error('learn-gov-job 的 contract.json 格式不正确');
  }

  return raw as GovJobContract;
};

/** 单条差异：字段名、本项目期望值、契约实际值 */
type ContractDiff = {
  field: string;
  expected: string;
  actual: string;
};

/** 本项目期望的契约值：全部来自读盘模块的真实常量，这里只组装 */
const EXPECTED = {
  categoriesFile: CATEGORY_CONFIG_FILE,
  errorsDir: ERRORS_DIR,
  errorsFile: ERRORS_FILE,
  notesDir: NOTES_DIR,
  recordsFile: RECORDS_FILE,
} as const;

/**
 * 核对契约，返回不一致的原因；一致返回 null。
 *
 * 每次请求都读一遍（几行 JSON，成本远低于一次笔记读盘）：数据仓库改了契约，
 * 页面立刻报差异，不必等重启服务。
 */
export const contractIssue = (contract: GovJobContract): string | null => {
  if (contract.contractVersion !== CONTRACT_VERSION) {
    return `learn-gov-job 的契约版本是 ${String(
      contract.contractVersion,
    )}，本项目支持 ${CONTRACT_VERSION}；请同步 contract.json 或本项目常量`;
  }

  const diffs: ContractDiff[] = [];
  const compare = (field: keyof typeof EXPECTED): void => {
    const actual = contract[field];

    if (actual !== EXPECTED[field]) {
      diffs.push({
        actual: typeof actual === 'string' ? actual : '缺失',
        expected: EXPECTED[field],
        field,
      });
    }
  };

  compare('notesDir');
  compare('errorsDir');
  compare('recordsFile');
  compare('errorsFile');
  compare('categoriesFile');

  if (diffs.length === 0) {
    return null;
  }

  const detail = diffs
    .map(({ field, expected, actual }) => `${field} 期望「${expected}」实际「${actual}」`)
    .join('；');

  return `learn-gov-job 的 contract.json 与本项目期望不一致：${detail}`;
};