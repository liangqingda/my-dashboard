/** 技术笔记与语法讲解共用的目录扫描。一级目录为分类，只有技术笔记另读领域清单。 */
import { lstat, readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

import type { StudyCategory, StudyDirectory, StudyIndex, StudyRecord } from '../../src/contracts/study.ts';
import { isObject } from '../shared/is-object.ts';

/** 学习笔记根目录（相对记录仓库根） */
export const STUDY_DIR = 'study';

/** 每一层可能有一份的引导篇：它正文里的链接顺序就是这一层主题的先后 */
const DIRECTORY_NOTE = '目录.md';

/** Markdown 里的站内链接目标：`[表](study/database/表/目录.md)` 取括号里那一段 */
const LINK_TARGET = /\[[^\]]*\]\(([^)\s]+)\)/gu;

/** 外链不参与这一层的顺序（`http:` / `https:` / `mailto:` 之类） */
const EXTERNAL_TARGET = /^[a-z][a-z\d+.-]*:/iu;

/**
 * 目录篇列出的子项：正文里的站内链接按出现顺序折算成「这一层往下走的第一段名字」。
 * 链接既能写仓库相对路径（`study/database/表/目录.md`），也能写相对本篇的路径；
 * 外链、跳出本层的链接、带锚点的目标一律跳过，同一个子项只认第一次出现。
 */
const childNamesOf = (markdown: string, notePath: string): string[] => {
  const dir = path.posix.dirname(notePath);
  const names: string[] = [];

  for (const matched of markdown.matchAll(LINK_TARGET)) {
    const target = matched[1];

    if (target === undefined || EXTERNAL_TARGET.test(target)) {
      continue;
    }

    const href = target.split('#')[0] ?? '';

    if (href === '') {
      continue;
    }

    const resolved = href.startsWith(`${dir}/`)
      ? href
      : path.posix.normalize(path.posix.join(dir, href));

    if (!resolved.startsWith(`${dir}/`)) {
      continue;
    }

    const name = resolved.slice(dir.length + 1).split('/')[0];

    if (
      name === undefined ||
      name === '' ||
      name === '.' ||
      name === '..' ||
      names.includes(name)
    ) {
      continue;
    }

    names.push(name);
  }

  return names;
};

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

/** 标题取正文第一个 H1；`# 表 学习笔记` 这种带后缀的去掉后缀，表格里只留主题 */
const titleOf = (markdown: string, fallback: string): string => {
  const matched = /^#\s+(.+)$/mu.exec(markdown);
  const raw = matched?.[1]?.trim() ?? '';

  if (raw === '') {
    return fallback;
  }

  return raw.replace(/\s*学习笔记$/u, '').trim() || fallback;
};

/** 递归收集根目录下的全部 Markdown 文件；软链不跟随，避免读到仓库外的文件。 */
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
      files.push(...(await collectMarkdown(path.join(dir, entry.name), base)));

      continue;
    }

    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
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
    return {
      generatedAt: new Date().toISOString(),
      count: 0,
      categories: [],
      orders: {},
      records: [],
    };
  }

  if (!info.isDirectory()) {
    throw new Error(`${directory} 必须是仓库内的实际目录`);
  }


  const [relativeFiles, categoryDirs, domains] = await Promise.all([
    collectMarkdown(root, repoDir),
    collectCategoryDirs(root),
    directory === STUDY_DIR ? readDomains(repoDir) : undefined,
  ]);

  const categoryLabelOf = (key: string) =>
    key === '' ? '根目录' : (domains?.get(key)?.label ?? key);
  const categoryOrder = (key: string) =>
    domains?.get(key)?.order ?? domains?.size ?? 0;
  const records: StudyRecord[] = [];
  /** 层路径（`study/database`）→ 这一层目录篇列出的子项先后 */
  const orders = new Map<string, string[]>();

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
      // 路径相对仓库根（`study/<领域>/...`），根目录文件没有分类，归入空键。
      const parts = relative.split(path.sep);
      const category = parts.length > 2 ? (parts[1] ?? '') : '';
      const fallback = path.basename(relative, '.md');

      records.push({
        path: name,
        title: titleOf(markdown, fallback),
        category,
        categoryLabel: categoryLabelOf(category),
        updatedAt: info.mtime.toISOString(),
      });

      // 目录篇自己就是这一层的引导：把它的链接顺序记下来，列表能按它排
      if (parts.at(-1) === DIRECTORY_NOTE) {
        const ordered = childNamesOf(markdown, name);

        if (ordered.length > 0) {
          orders.set(path.posix.dirname(name), ordered);
        }
      }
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
    orders: Object.fromEntries(orders),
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
    value.toLowerCase().endsWith('.md') &&
    !/[\\\0]/u.test(value) &&
    parts.every((part) => part !== '' && part !== '.' && part !== '..')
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
