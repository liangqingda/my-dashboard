/**
 * 公考仓库的只读侧：把 `../learn-gov-job` 的索引、分类清单与 Markdown 文件
 * 收成页面直接消费的摘要。
 *
 * 数据口径归数据仓库自己：笔记索引是 `records/gov-job.json`，错题是 `errors/errors.json`，
 * 分类清单是 `notes/categories.json`，正文是 `notes|errors/<分类>/<文件>.md`。
 * 本项目不解析、不改写这些文件，只做「有就取、没有就说清」。
 */

import { open, readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

import { isObject } from '../shared/is-object.ts';

/** 笔记目录（相对仓库根），与 contract.json 的 `notesDir` 一致 */
export const NOTES_DIR = 'notes';

/** 错题目录（相对仓库根），与 contract.json 的 `errorsDir` 一致 */
export const ERRORS_DIR = 'errors';

/** 笔记索引文件，与 contract.json 的 `recordsFile` 一致 */
export const RECORDS_FILE = 'records/gov-job.json';

/** 错题索引文件，与 contract.json 的 `errorsFile` 一致 */
export const ERRORS_FILE = 'errors/errors.json';

/** 分类清单文件，与 contract.json 的 `categoriesFile` 一致 */
export const CATEGORY_CONFIG_FILE = 'notes/categories.json';

/** 列表条目类型：知识点笔记 / 错题 / 练习记录 */
export type GovJobKind = 'note' | 'error' | 'practice';

/** 一个分类：键、中文标题与图标全部来自数据仓库的 categories.json */
export type GovJobCategory = {
  key: string;
  name: string;
  icon: string;
};

/** 列表里的一条摘要：正文不随列表下发，打开时按 `name` 单独取 */
export type GovJobSummary = {
  /** 相对仓库根的路径，如 notes/data-analysis/xxx.md */
  name: string;
  /** 记录 ID，如 data-analysis:xxx；索引取不到时按分类 + 文件名兜底 */
  id: string;
  kind: GovJobKind;
  categoryKey: string;
  title: string;
  summary: string;
  tags: string[];
  /** 下次复习日期（YYYY-MM-DD）；未排期为 null */
  nextReviewAt: string | null;
  reviewCount: number;
  streak: number;
  lapseCount: number;
  /** 是否已掌握：笔记看 masteredAt，错题看 status === 'mastered' */
  mastered: boolean;
  /** 最近改动时间（ISO 8601）；索引缺失时回落文件 mtime */
  updatedAt: string;
};

/** 一次读盘得到的完整快照 */
export type GovJobSnapshot = {
  categories: GovJobCategory[];
  items: GovJobSummary[];
};

/** 索引里会用到的字段（笔记与错题共有一大半） */
type RawEntry = {
  id?: unknown;
  category?: unknown;
  subject?: unknown;
  title?: unknown;
  summary?: unknown;
  tags?: unknown;
  note?: unknown;
  updatedAt?: unknown;
  nextReview?: unknown;
  reviewCount?: unknown;
  streak?: unknown;
  lapseCount?: unknown;
  masteredAt?: unknown;
  status?: unknown;
};

const asString = (value: unknown): string =>
  typeof value === 'string' ? value : '';

const asNumber = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

/** 读 JSON；文件缺失或坏掉时按空对象处理，单个文件坏掉只影响它自己 */
const readJsonObject = async (file: string): Promise<Record<string, unknown>> => {
  try {
    const raw: unknown = JSON.parse(await readFile(file, 'utf-8'));

    return isObject(raw) ? raw : {};
  } catch {
    return {};
  }
};

/** 取一个索引文件里的条目数组：笔记在 `records`，错题在 `errors` */
const readEntries = async (
  file: string,
  key: 'records' | 'errors',
): Promise<RawEntry[]> => {
  const root = await readJsonObject(file);
  const list = root[key];

  return Array.isArray(list)
    ? list.filter((item): item is RawEntry => isObject(item))
    : [];
};

/** 分类清单：键与标题缺一即丢，重复键只认第一次出现的 */
const readCategories = async (repoDir: string): Promise<GovJobCategory[]> => {
  const root = await readJsonObject(path.join(repoDir, CATEGORY_CONFIG_FILE));
  const list = root.categories;

  if (!Array.isArray(list)) {
    return [];
  }

  const seen = new Set<string>();

  return list.flatMap((item) => {
    if (!isObject(item)) {
      return [];
    }

    const key = asString(item.key).trim();
    const name = asString(item.name).trim();

    if (!key || !name || seen.has(key)) {
      return [];
    }

    seen.add(key);

    return [{ icon: asString(item.icon), key, name }];
  });
};

/**
 * 读文件头（默认 4KB，截到整行）：首页标题在最前面，正常笔记不必整篇进内存。
 * 文件头被截断到半行时，切掉最后一行再找 H1。
 */
const readHead = async (file: string, bytes: number): Promise<string> => {
  const handle = await open(file, 'r');

  try {
    const buffer = Buffer.alloc(bytes);
    const { bytesRead } = await handle.read(buffer, 0, bytes, 0);
    const text = buffer.subarray(0, bytesRead).toString('utf-8');

    // 头部截断到半行时切掉最后一行；整段没有换行就保留原文，别把标题切空
    const cut = text.lastIndexOf('\n');

    return bytesRead >= bytes && cut > 0 ? text.slice(0, cut) : text;
  } finally {
    await handle.close();
  }
};

/** 从 Markdown 的 H1 取标题，去掉开头的 emoji 与空白 */
const headingTitle = (markdown: string): string => {
  const line = markdown.split('\n').find((item) => item.startsWith('# '));

  return line === undefined
    ? ''
    : line
        .slice(2)
        .replace(/^[^\p{L}\p{N}]+/u, '')
        .trim();
};

/** 仓库里的一个 Markdown 文件：相对路径与摘要所需的最小信息 */
type ScannedFile = {
  name: string;
  kind: GovJobKind;
  categoryKey: string;
  heading: string;
  mtime: string;
};

const toPosix = (value: string): string => value.split(path.sep).join('/');

/** 扫一层分类目录：`<dir>/<分类>/*.md`，隐藏目录与隐藏文件跳过 */
const scanDir = async (
  repoDir: string,
  dir: string,
  kind: GovJobKind,
): Promise<ScannedFile[]> => {
  const root = path.join(repoDir, dir);
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);

  const files: ScannedFile[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) {
      continue;
    }

    const categoryDir = path.join(root, entry.name);
    const children = await readdir(categoryDir, { withFileTypes: true }).catch(
      () => [],
    );

    for (const child of children) {
      if (!child.isFile() || !child.name.endsWith('.md')) {
        continue;
      }

      const abs = path.join(categoryDir, child.name);
      const info = await stat(abs);
      const name = toPosix(path.relative(repoDir, abs));
      /** 练习记录是追加在本轮里的练习留痕，不算知识点笔记 */
      const fileKind: GovJobKind =
        kind === 'error'
          ? 'error'
          : child.name.includes('练习记录')
            ? 'practice'
            : 'note';

      files.push({
        categoryKey: entry.name,
        heading: headingTitle(await readHead(abs, 4096)),
        kind: fileKind,
        mtime: info.mtime.toISOString(),
        name,
      });
    }
  }

  return files;
};

/** 路径校验：只认 `notes|errors/<分类>/<文件>.md`，挡掉 `..`、绝对路径与反斜杠 */
export const isItemPath = (value: string): boolean =>
  /^(?:notes|errors)\/[a-z0-9-]+\/[^/\\]+\.md$/u.test(value) &&
  !value.includes('..');

/** 读一篇正文；不存在时抛 ENOENT，由路由翻成 404 */
export const readItemBody = async (
  repoDir: string,
  name: string,
): Promise<string> => {
  if (!isItemPath(name)) {
    throw new Error('不允许的文件名');
  }

  return readFile(path.join(repoDir, name), 'utf-8');
};

/** 索引条目 → 摘要；`file` 给出磁盘上的真实位置与兜底字段 */
const toSummary = (
  file: ScannedFile,
  entry: RawEntry | undefined,
): GovJobSummary => {
  const categoryKey = asString(entry?.category ?? entry?.subject) || file.categoryKey;
  const slug = path
    .basename(file.name, '.md')
    .replace(new RegExp(`^${categoryKey}-`, 'u'), '');
  const nextReviewAt = asString(entry?.nextReview);

  return {
    categoryKey,
    id: asString(entry?.id) || `${categoryKey}:${slug}`,
    kind: file.kind,
    lapseCount: asNumber(entry?.lapseCount),
    mastered:
      file.kind === 'error'
        ? asString(entry?.status) === 'mastered'
        : asString(entry?.masteredAt) !== '',
    name: file.name,
    nextReviewAt: nextReviewAt === '' ? null : nextReviewAt,
    reviewCount: asNumber(entry?.reviewCount),
    streak: asNumber(entry?.streak),
    summary: asString(entry?.summary),
    tags: Array.isArray(entry?.tags)
      ? entry.tags.filter((tag): tag is string => typeof tag === 'string')
      : [],
    title: asString(entry?.title) || file.heading || slug,
    updatedAt: asString(entry?.updatedAt) || file.mtime,
  };
};

/** 时间串排序值：解析不出来记 0，沉到最后 */
const timeMs = (iso: string): number => {
  const parsed = Date.parse(iso);

  return Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * 读一次完整快照：分类清单 + 笔记与错题的摘要（按更新时间倒序）。
 * 索引里有条目但磁盘上没文件的不下发——点开也读不到正文，不如不露。
 */
export const collectSnapshot = async (
  repoDir: string,
): Promise<GovJobSnapshot> => {
  const [categories, noteFiles, errorFiles, records, errors] = await Promise.all([
    readCategories(repoDir),
    scanDir(repoDir, NOTES_DIR, 'note'),
    scanDir(repoDir, ERRORS_DIR, 'error'),
    readEntries(path.join(repoDir, RECORDS_FILE), 'records'),
    readEntries(path.join(repoDir, ERRORS_FILE), 'errors'),
  ]);

  const byNote = new Map<string, RawEntry>();

  for (const entry of [...records, ...errors]) {
    const note = asString(entry.note);

    if (note !== '') {
      byNote.set(note, entry);
    }
  }

  const items = [...noteFiles, ...errorFiles]
    .map((file) => toSummary(file, byNote.get(file.name)))
    .toSorted(
      (a, b) => timeMs(b.updatedAt) - timeMs(a.updatedAt) || a.id.localeCompare(b.id),
    );

  return { categories, items };
};