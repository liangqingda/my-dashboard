/** 技术笔记与语法讲解共用的目录扫描。一级目录为分类，只有技术笔记另读领域清单。 */
import { lstat, readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

import type { StudyCategory, StudyDirectory, StudyIndex, StudyRecord } from '../../src/contracts/study.ts';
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
export const buildStudyIndex = async (
  repoDir: string,
  directory: StudyDirectory = STUDY_DIR,
): Promise<StudyIndex> => {
  const root = path.join(repoDir, directory);
  const info = await lstat(root).catch((error: unknown) => {
    if (isObject(error) && error.code === 'ENOENT') {
      return null;
    }

    throw error;
  });

  if (info === null) {
    return { generatedAt: new Date().toISOString(), count: 0, categories: [], records: [] };
  }

  if (!info.isDirectory()) {
    throw new Error(`${directory} 必须是仓库内的实际目录`);
  }


  const [relativeFiles, categoryDirs, domains] = await Promise.all([
    collectMarkdown(root, repoDir),
    collectCategoryDirs(root),
    directory === STUDY_DIR ? readDomains(repoDir) : undefined,
  ]);

  const categoryLabelOf = (key: string) => domains?.get(key)?.label ?? key;
  const categoryOrder = (key: string) =>
    domains?.get(key)?.order ?? domains?.size ?? 0;
  const records: StudyRecord[] = [];

  for (const relative of relativeFiles) {
    const name = relative.split(path.sep).join('/');

    if (!isStudyPath(name, directory)) {
      continue;
    }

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
        path: name,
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

export function isStudyPath(
  value: string,
  directory: StudyDirectory = STUDY_DIR,
): boolean {
  const parts = value.split('/');

  return (
    parts[0] === directory &&
    (directory === STUDY_DIR || parts.length >= 3) &&
    value.endsWith('.md') &&
    !value.includes('..') &&
    !/[\\\0]/u.test(value) &&
    parts.every((part) => part !== '' && !part.startsWith('.') && !SKIPPED_DIRS.has(part))
  );
}

/** 按名读取与扫描保持一致，目录或文件是软链时不跟随。 */
export const readStudyNote = async (
  repoDir: string,
  directory: StudyDirectory,
  name: string,
): Promise<string | null> => {
  if (!isStudyPath(name, directory)) {
    return null;
  }

  const file = path.join(await realpath(repoDir), name);

  if (await realpath(file) !== file) {
    return null;
  }

  return readFile(file, 'utf-8');
};
