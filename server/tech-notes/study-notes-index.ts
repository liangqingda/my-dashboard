/**
 * 学习笔记（learn-tech 的 `study/`）的目录扫描与索引拼装。
 *
 * 这里只认文件系统：`study/<领域>/<slug>.md` 递归扫，一级目录就是分类。
 * 索引形状与三个登记目录的索引无关——学习笔记不进记录仓库的 `records/`，
 * 也不归 `note.py check` 管，所以这份索引每次按目录现算，没有缓存文件要维护。
 * 服务端与构建快照共用这一份，别在两处各写一遍扫描规则。
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

import { isObject } from '../shared/is-object.ts';

/** 学习笔记根目录（相对记录仓库根） */
export const STUDY_DIR = 'study';

/** 只取领域顺序和名称，学习笔记的内容与篇数仍从 study/ 扫描。 */
const readDomains = async (repoDir: string) => {
  const domains = new Map<string, { label: string; order: number }>();
  const file = path.join(repoDir, 'solutions', 'categories.json');
  const source = await readFile(file, 'utf-8').catch((error: unknown) => {
    if (isObject(error) && error.code === 'ENOENT') {
      return undefined;
    }

    throw error;
  });

  if (source === undefined) {
    return domains;
  }

  const scheme: unknown = JSON.parse(source);

  if (!isObject(scheme) || !Array.isArray(scheme.categories)) {
    throw new Error('技术领域清单缺少 categories');
  }

  for (const item of scheme.categories) {
    if (
      !isObject(item) ||
      typeof item.key !== 'string' ||
      typeof item.name !== 'string'
    ) {
      throw new Error('技术领域清单缺少 key 或 name');
    }

    domains.set(item.key, { label: item.name, order: domains.size });
  }

  return domains;
};

/** 扫描时跳过的目录：配图目录不是笔记 */
const SKIPPED_DIRS = new Set(['assets']);

export type StudyRecord = {
  /** 相对记录仓库根的路径，如 `study/database/表.md` */
  path: string;
  /** 正文一级标题；没有标题时退成文件名 */
  title: string;
  /** 一级目录名，如 `database` */
  category: string;
  /** 分类展示名：共享清单中未登记的领域使用目录名 */
  categoryLabel: string;
  /** 文件最近改动时间（ISO 8601） */
  updatedAt: string;
};

export type StudyCategory = {
  key: string;
  label: string;
  count: number;
};

export type StudyIndex = {
  generatedAt: string;
  count: number;
  categories: StudyCategory[];
  records: StudyRecord[];
};

/** 标题取正文第一个 H1；`# 表 学习笔记` 这种带后缀的去掉后缀，表格里只留主题 */
const titleOf = (markdown: string, fallback: string): string => {
  const matched = /^#\s+(.+)$/mu.exec(markdown);
  const raw = matched?.[1]?.trim() ?? '';

  if (raw === '') {
    return fallback;
  }

  return raw.replace(/\s*学习笔记$/u, '').trim() || fallback;
};

/** 递归收集 `study/` 下的 `.md`：跳过配图目录、隐藏目录与符号链接 */
const collectMarkdown = async (
  dir: string,
  base: string,
): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || SKIPPED_DIRS.has(entry.name)) {
        continue;
      }

      files.push(...(await collectMarkdown(path.join(dir, entry.name), base)));

      continue;
    }

    if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(path.relative(base, path.join(dir, entry.name)));
    }
  }

  return files;
};

/**
 * 一级目录就是分类清单：即使这个领域还没有笔记，也要出现在筛选面板里，
 * 否则空库时面板无分类可选、也没法表达「这个领域还空着」。
 */
const collectCategoryDirs = async (root: string): Promise<string[]> => {
  const entries = await readdir(root, { withFileTypes: true }).catch(
    (error: unknown) => {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return [];
      }

      throw error;
    },
  );
  const dirs: string[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) {
      continue;
    }

    if (entry.name.startsWith('.') || SKIPPED_DIRS.has(entry.name)) {
      continue;
    }

    dirs.push(entry.name);
  }

  return dirs;
};

/**
 * 现算一份学习笔记索引：目录不存在就是空库，不报错。
 * 单个文件读失败（权限、正在被改）只跳过这一篇，不让整页打不开。
 */
export const buildStudyIndex = async (repoDir: string): Promise<StudyIndex> => {
  const root = path.join(repoDir, STUDY_DIR);
  const [relativeFiles, categoryDirs, domains] = await Promise.all([
    collectMarkdown(root, repoDir).catch((error: unknown) => {
      // 还没有 study/ 目录：空索引，不是错误
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return [];
      }

      throw error;
    }),
    collectCategoryDirs(root),
    readDomains(repoDir),
  ]);

  const categoryLabelOf = (key: string) => domains.get(key)?.label ?? key;
  const categoryOrder = (key: string) =>
    domains.get(key)?.order ?? domains.size;
  const records: StudyRecord[] = [];

  for (const relative of relativeFiles) {
    const absolute = path.join(repoDir, relative);

    try {
      const [markdown, info] = await Promise.all([
        readFile(absolute, 'utf-8'),
        stat(absolute),
      ]);
      // 路径相对仓库根（`study/<领域>/...`），分类取第二段：一级目录名
      const category = relative.split(path.sep)[1] ?? '';
      const fallback = path.basename(relative, '.md');

      records.push({
        path: relative.split(path.sep).join('/'),
        title: titleOf(markdown, fallback),
        category,
        categoryLabel: categoryLabelOf(category),
        updatedAt: info.mtime.toISOString(),
      });
    } catch {
      // 单篇读不出来就跳过：列表少一条，好过整页报错
    }
  }

  records.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));

  const counts = new Map<string, number>();

  for (const record of records) {
    counts.set(record.category, (counts.get(record.category) ?? 0) + 1);
  }

  // 目录里已存在、但还没有 .md 的领域补 0 条，筛选清单照样列出来
  for (const key of categoryDirs) {
    if (!counts.has(key)) {
      counts.set(key, 0);
    }
  }

  const categories: StudyCategory[] = [...counts.entries()]
    .map(([key, count]) => ({ key, label: categoryLabelOf(key), count }))
    .sort(
      (left, right) =>
        categoryOrder(left.key) - categoryOrder(right.key) ||
        left.label.localeCompare(right.label, 'zh-Hans-CN'),
    );

  return {
    generatedAt: new Date().toISOString(),
    count: records.length,
    categories,
    records,
  };
};

/** 只放行 `study/` 下的 .md，挡掉 `..` 与绝对路径 */
export const isStudyPath = (value: string): boolean =>
  value.startsWith(`${STUDY_DIR}/`) &&
  value.endsWith('.md') &&
  !value.includes('..');
