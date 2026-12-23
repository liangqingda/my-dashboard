/**
 * 技术笔记的数据访问层：解决方案、面试题和前沿动态共用这一份。
 *
 * 读取走 learn-tech 的索引（开发态 `/api/tech/notes`，静态托管回退
 * `tech-notes.index.json`）；正文按笔记路径按需取，不回服务端重查。
 */

import { isLocalCapable } from '@/utils/app-mode';
import { fetchResponse } from '@/utils/http';
import { isObject } from '@/utils/is-object';

/** learn-tech 导出的分类组：父组（如「面试」）+ 子分类键清单 */
export type TechCategoryGroup = {
  key: string;
  name: string;
  children: string[];
  /** 分组图标（emoji，来自 categories.json）；旧索引没有这个字段 */
  icon?: string;
};

/** learn-tech 导出的分类项 */
export type TechCategory = {
  key: string;
  name: string;
  count: number;
  /** 分类图标（emoji，来自 categories.json）；旧索引没有这个字段 */
  icon?: string;
  /** 所属分组名（索引里带）；顶层分类没有这个字段 */
  groupName?: string;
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
  /** 最近一次改动这条记录的时间（ISO 8601）：列表「更新时间」列与排序用它 */
  updatedAt: string;
  /** 来源发布时间：判断这条是不是已经过时的唯一依据 */
  publishedAt: string;
  sourceUrl: string;
  sourceTitle: string;
  /** 学习顺序：这条在所属分类整条路线上的绝对站号（第几站）；没挂路线为空串 */
  routeOrder: string;
  tags: string[];
  /** 相对 learn-tech 根目录的笔记路径 */
  note: string;
  exists: boolean;
  /** 是否已掌握（预览弹窗的「归档」勾选框状态）：索引里没带就是未归档 */
  mastered: boolean;
};

/** 索引整体 */
export type TechNotesIndex = {
  generatedAt: string;
  count: number;
  /** 分类组（父组 → 子分类）；旧索引没有这个字段时为空数组 */
  groups: TechCategoryGroup[];
  categories: TechCategory[];
  records: TechRecord[];
};

const INDEX_ENDPOINT = '/api/tech/notes';
const STATIC_INDEX = '/tech-notes.index.json';
const BODY_DIR = 'tech-notes';

/** 笔记正文第一行是一级标题，弹窗 header 已经显示过，渲染前去掉 */
export const stripLeadingTitle = (markdown: string): string =>
  markdown.replace(/^#\s+.*\n+/, '');

/**
 * 归一化一条记录：字段口径归记录仓库的 `export_index.py`，
 * 这里只把「已掌握」缺失当成未归档（旧索引里没有这个字段）。
 */
const asRecord = (raw: unknown): TechRecord | null => {
  if (!isObject(raw) || typeof raw.note !== 'string') {
    return null;
  }

  return {
    ...(raw as TechRecord),
    mastered: raw.mastered === true,
    routeOrder: typeof raw.routeOrder === 'string' ? raw.routeOrder : '',
  };
};

/** 索引形状校验：records / categories 不是数组就当作脏数据 */
export const asIndex = (raw: unknown): TechNotesIndex | null => {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const value = raw as Partial<TechNotesIndex>;

  if (!Array.isArray(value.records) || !Array.isArray(value.categories)) {
    return null;
  }

  const records = value.records
    .map(asRecord)
    .filter((record): record is TechRecord => record !== null);

  const groups = Array.isArray(value.groups) ? value.groups : [];

  return {
    categories: value.categories,
    count: typeof value.count === 'number' ? value.count : records.length,
    generatedAt: typeof value.generatedAt === 'string' ? value.generatedAt : '',
    groups,
    records,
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

/** 取索引：三个页面与程序坞共用 */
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
    : `/${BODY_DIR}/${note.split('/').map(encodeURIComponent).join('/')}`;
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

/** 归档回执 */
export type TechMasteryResult = {
  /** 变更后的状态 */
  mastered: boolean;
  /** 这次是否真的改了：已经是要的那个状态时为 false */
  changed: boolean;
  /** 自动提交结果；没有提交时两样都缺省 */
  commitHash?: string;
  commitError?: string;
  /** 没有自动提交的原因（记录仓库里本来就有别的改动） */
  commitSkipped?: string;
};

/** 归档回执读不出来时结果不明：不猜改没改，让用户刷新确认 */
const MASTERY_RESULT_ERROR = '归档结果读不出来，请刷新列表确认';

/**
 * 归档 / 取消归档一条技术记录：由中间件调用 learn-tech 的 `note.py master|restore`
 * 改记录标记并重建索引（仅开发模式可用，记录仓库里本来有别的改动时只写文件、不提交）。
 *
 * @param id 记录 id，如 `backend:esm-cjs-interop`
 * @param mastered 想要的状态：true 归档，false 取消归档
 */
export const setTechNoteMastery = async (
  id: string,
  mastered: boolean,
): Promise<TechMasteryResult> => {
  if (!isLocalCapable()) {
    throw new Error(
      `当前宿主没有本机接口，不能${mastered ? '归档' : '取消归档'}这条记录`,
    );
  }

  const response = await fetchResponse(INDEX_ENDPOINT, {
    body: { id, mastered },
    failureMessage: mastered ? '归档失败' : '取消归档失败',
    method: 'PATCH',
  });

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new Error(MASTERY_RESULT_ERROR);
  }

  if (!isObject(payload) || typeof payload.mastered !== 'boolean') {
    throw new Error(MASTERY_RESULT_ERROR);
  }

  const commit = isObject(payload.commit) ? payload.commit : null;

  return {
    changed: payload.changed === true,
    commitError: typeof commit?.error === 'string' ? commit.error : undefined,
    commitHash: typeof commit?.hash === 'string' ? commit.hash : undefined,
    commitSkipped:
      typeof payload.commitSkipped === 'string'
        ? payload.commitSkipped
        : undefined,
    mastered: payload.mastered,
  };
};
