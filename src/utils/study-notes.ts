/**
 * 学习笔记（learn-tech 的 `study/`）的数据访问层。
 *
 * 与 `@/utils/tech-notes` 不是一套数据：那边读记录仓库导出的索引（方案库，`records/` 管着），
 * 这边读目录扫描结果——索引在开发态由 `/api/tech/study` 现算，纯静态托管回退
 * `study.index.json`，正文按 `study/<领域>/<slug>.md` 原路径取。
 */

import { isLocalCapable } from '@/utils/app-mode';
import { isObject } from '@/utils/is-object';

/** 一个领域目录（分类） */
export type StudyCategory = {
  key: string;
  label: string;
  count: number;
};

/** 一篇学习笔记 */
export type StudyRecord = {
  /** 相对 learn-tech 根的路径，如 `study/database/表.md` */
  path: string;
  title: string;
  category: string;
  categoryLabel: string;
  /** 文件最近改动时间（ISO 8601），列表「更新时间」列与默认排序用它 */
  updatedAt: string;
};

/** 目录扫描出的整份索引 */
export type StudyIndex = {
  generatedAt: string;
  count: number;
  categories: StudyCategory[];
  records: StudyRecord[];
};

const INDEX_ENDPOINT = '/api/tech/study';
const STATIC_INDEX = '/study.index.json';

/** 正文第一行是一级标题，弹窗 header 已经显示过，渲染前去掉 */
export const stripStudyTitle = (markdown: string): string =>
  markdown.replace(/^#\s+.*\n+/, '');

/** 索引形状校验：records / categories 不是数组就当作脏数据 */
export const asStudyIndex = (raw: unknown): StudyIndex | null => {
  if (!isObject(raw)) {
    return null;
  }

  const value = raw as Partial<StudyIndex>;

  if (!Array.isArray(value.records) || !Array.isArray(value.categories)) {
    return null;
  }

  const records = value.records.filter(
    (record): record is StudyRecord =>
      isObject(record) &&
      typeof record.path === 'string' &&
      typeof record.title === 'string' &&
      typeof record.category === 'string',
  );

  return {
    categories: value.categories.filter(
      (category): category is StudyCategory =>
        isObject(category) &&
        typeof category.key === 'string' &&
        typeof category.label === 'string' &&
        typeof category.count === 'number',
    ),
    count: typeof value.count === 'number' ? value.count : records.length,
    generatedAt: typeof value.generatedAt === 'string' ? value.generatedAt : '',
    records: records.map((record) => ({
      ...record,
      categoryLabel:
        typeof record.categoryLabel === 'string'
          ? record.categoryLabel
          : record.category,
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
    })),
  };
};

/** 读取失败时尽量带服务端说的原因，而不是一句「加载失败」 */
const failureMessage = async (response: Response): Promise<string> => {
  try {
    const payload: unknown = await response.json();

    if (isObject(payload) && typeof payload.message === 'string') {
      return payload.message;
    }
  } catch {
    // 不是 JSON 就按状态码说
  }

  return `读取学习笔记失败（HTTP ${response.status}）`;
};

/** 取索引：列表与筛选分类都从这一份来 */
export const fetchStudyIndex = async (): Promise<StudyIndex> => {
  const response = await fetch(
    isLocalCapable() ? INDEX_ENDPOINT : STATIC_INDEX,
    { cache: 'no-store' },
  );

  if (!response.ok) {
    throw new Error(await failureMessage(response));
  }

  const parsed = asStudyIndex(await response.json());

  if (!parsed) {
    throw new Error('学习笔记索引格式不符合预期');
  }

  return parsed;
};

/** 取单篇正文：按需取，列表不随包下发 */
export const fetchStudyNote = async (note: string): Promise<string> => {
  const url = isLocalCapable()
    ? `${INDEX_ENDPOINT}?name=${encodeURIComponent(note)}`
    : `/${note.split('/').map(encodeURIComponent).join('/')}`;
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(await failureMessage(response));
  }

  if (!isLocalCapable()) {
    return stripStudyTitle(await response.text());
  }

  const payload: unknown = await response.json();
  const value = isObject(payload) ? payload.content : null;

  if (typeof value !== 'string') {
    throw new Error('学习笔记正文格式不符合预期');
  }

  return stripStudyTitle(value);
};
