/**
 * 技术笔记的数据访问层：两个页面（笔记 / 知识库）共用这一份。
 *
 * 读取走 learn-tech 的索引（开发态 `/api/tech/notes`，静态托管回退
 * `tech-notes.index.json`）；正文按笔记路径按需取，不回服务端重查。
 */

import { isLocalCapable } from '@/utils/app-mode';

/** learn-tech 导出的分类项 */
export type TechCategory = {
  key: string;
  name: string;
  count: number;
};

/** 一条知识点记录（字段由 learn-tech 的 export_index.py 决定） */
export type TechRecord = {
  id: string;
  category: string;
  categoryName: string;
  title: string;
  summary: string;
  /** 首次写入记录库的时间（ISO 8601）：知识库按它排「最近 20 条」 */
  addedAt: string;
  /** 来源发布时间：判断这条是不是已经过时的唯一依据 */
  publishedAt: string;
  sourceUrl: string;
  sourceTitle: string;
  /** 这条技术真的落进了哪个项目（仓库名）；null 表示还没用上 */
  project: string | null;
  tags: string[];
  /** 相对 learn-tech 根目录的笔记路径 */
  note: string;
  exists: boolean;
};

/** 索引整体 */
export type TechNotesIndex = {
  generatedAt: string;
  count: number;
  categories: TechCategory[];
  records: TechRecord[];
};

const INDEX_ENDPOINT = '/api/tech/notes';
const STATIC_INDEX = '/tech-notes.index.json';
const BODY_DIR = 'tech-notes';

/** 笔记正文第一行是一级标题，弹窗 header 已经显示过，渲染前去掉 */
export const stripLeadingTitle = (markdown: string): string =>
  markdown.replace(/^#\s+.*\n+/, '');

/** 索引形状校验：records / categories 不是数组就当作脏数据 */
export const asIndex = (raw: unknown): TechNotesIndex | null => {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const value = raw as Partial<TechNotesIndex>;

  if (!Array.isArray(value.records) || !Array.isArray(value.categories)) {
    return null;
  }

  return {
    categories: value.categories,
    count: typeof value.count === 'number' ? value.count : value.records.length,
    generatedAt: typeof value.generatedAt === 'string' ? value.generatedAt : '',
    records: value.records,
  };
};

/** 读取失败时尽量带上服务端说的原因，而不是一句「加载失败」 */
const failureMessage = async (response: Response): Promise<string> => {
  try {
    const payload: unknown = await response.json();

    if (
      typeof payload === 'object' &&
      payload !== null &&
      'message' in payload &&
      typeof payload.message === 'string'
    ) {
      return payload.message;
    }
  } catch {
    // 不是 JSON 就按状态码说
  }

  return `读取技术笔记失败（HTTP ${response.status}）`;
};

/** 取索引：笔记列表与知识库都用它 */
export const fetchTechIndex = async (): Promise<TechNotesIndex> => {
  const response = await fetch(
    isLocalCapable() ? INDEX_ENDPOINT : STATIC_INDEX,
    { cache: 'no-store' },
  );

  if (!response.ok) {
    throw new Error(await failureMessage(response));
  }

  const parsed = asIndex(await response.json());

  if (!parsed) {
    throw new Error('笔记索引格式不符合预期');
  }

  return parsed;
};

/** 取单篇正文：正文按需取，列表不随包下发 */
export const fetchTechNote = async (note: string): Promise<string> => {
  const url = isLocalCapable()
    ? `${INDEX_ENDPOINT}?name=${encodeURIComponent(note)}`
    : `/${BODY_DIR}/${note.split('/').at(-1) ?? ''}`;
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(await failureMessage(response));
  }

  if (!isLocalCapable()) {
    return stripLeadingTitle(await response.text());
  }

  const payload: unknown = await response.json();
  const value =
    typeof payload === 'object' && payload !== null && 'content' in payload
      ? payload.content
      : null;

  if (typeof value !== 'string') {
    throw new Error('笔记正文格式不符合预期');
  }

  return stripLeadingTitle(value);
};
