/** 按来源取目录索引，正文按含根目录的仓库相对路径定位。 */
import type { StudyCategory, StudyDirectory, StudyIndex, StudyRecord } from '@/contracts/study';
import { ensureLocalCapable } from '@/utils/app-mode';
import { fetchJson, fetchResponse } from '@/utils/http';
import { isObject } from '@/utils/is-object';

export type { StudyCategory, StudyIndex, StudyRecord } from '@/contracts/study';

const STUDY_SOURCES = {
  'tech-study': { api: '/api/tech/study', directory: 'study' },
  'english-grammar': { api: '/api/english/grammar', directory: 'grammar' },
} as const satisfies Record<string, { api: string; directory: StudyDirectory }>;

export type StudyScope = keyof typeof STUDY_SOURCES;

export const isStudyScope = (scope: string): scope is StudyScope =>
  Object.hasOwn(STUDY_SOURCES, scope);

/** 正文第一行是一级标题，弹窗 header 已经显示过，渲染前去掉 */
export const stripStudyTitle = (markdown: string): string =>
  markdown.replace(/^#\s+.*\n+/, '');

/**
 * 目录篇顺序的形状校验：只认「层路径 → 字符串数组」，脏项整条丢掉，
 * 不留半份索引——列表排的时候按缺省回落更新时间即可。
 */
const orderMapOf = (raw: unknown): Record<string, string[]> => {
  if (!isObject(raw)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(raw).flatMap(([dir, names]) =>
      Array.isArray(names) && names.every((name) => typeof name === 'string')
        ? [[dir, names] as const]
        : [],
    ),
  );
};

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
    orders: orderMapOf(value.orders),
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

/** 列表与筛选分类共用索引，拒绝与当前仓库不符的路径。 */
export const fetchStudyIndex = async (
  scope: StudyScope,
  signal?: AbortSignal,
): Promise<StudyIndex> => {
  const { api, directory } = STUDY_SOURCES[scope];
  const url = (await ensureLocalCapable()) ? api : `/${directory}.index.json`;

  return fetchJson(url, {
    failureMessage: '读取学习笔记失败',
    parse: (raw) => {
      const index = asStudyIndex(raw);

      return index?.records.every((record) => record.path.startsWith(`${directory}/`))
        ? index
        : null;
    },
    payloadLabel: '学习笔记索引',
    signal,
  });
};

/** 正文路径以各自的根目录开头，静态托管时按原路径逐段编码。 */
export const fetchStudyNote = async (note: string): Promise<string> => {
  const source = Object.values(STUDY_SOURCES).find(({ directory }) =>
    note.startsWith(`${directory}/`),
  );
  const parts = note.split('/');

  if (
    !source ||
    !note.toLowerCase().endsWith('.md') ||
    parts.some((part) => part === '' || part === '.' || part === '..' || /[\\\0]/u.test(part))
  ) {
    throw new Error('学习笔记路径不合法');
  }

  const failureMessage = '读取学习笔记失败';

  if (!(await ensureLocalCapable())) {
    const url = `/${note.split('/').map(encodeURIComponent).join('/')}`;
    const response = await fetchResponse(url, { failureMessage });

    return stripStudyTitle(await response.text());
  }

  const content = await fetchJson(`${source.api}?name=${encodeURIComponent(note)}`, {
    failureMessage,
    parse: (raw) =>
      isObject(raw) && raw.name === note && typeof raw.content === 'string'
        ? raw.content
        : null,
    payloadLabel: '学习笔记正文',
  });

  return stripStudyTitle(content);
};
