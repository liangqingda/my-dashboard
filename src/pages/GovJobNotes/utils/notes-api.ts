/**
 * 公考页的数据访问层。
 *
 * 开发 / preview 走 Vite 插件的 `/api/gov-job/notes`（实时读 learn-gov-job），
 * 纯静态托管走 `gov-job-notes.index.json`（列表）与 `gov-job-notes/<相对路径>`（正文）。
 * 列表只取摘要，正文按名按需取（见 `src/pages/GovJobNotes/README.md`）。
 */

import { isLocalCapable } from '@/utils/app-mode';
import { fetchJson, fetchResponse, readJson } from '@/utils/http';
import { isObject } from '@/utils/is-object';

import type {
  GovJobCategory,
  GovJobItem,
  GovJobKind,
  GovJobSnapshot,
  RawSnapshotPayload,
} from '../types';

/** 列表索引：有本机接口走中间件，纯静态托管读构建期快照 */
const notesEndpoint = (): string =>
  isLocalCapable() ? '/api/gov-job/notes' : '/gov-job-notes.index.json';

/** 构建产物里每篇正文的目录，与 `server/gov-job/gov-job-notes.ts` 的 `GOV_JOB_BODY_DIR` 一致 */
const BODY_DIR = 'gov-job-notes';

/**
 * 把相对路径按段编码：`notes/data-analysis/x.md` → `notes/data-analysis/x.md`。
 * 不能整串 `encodeURIComponent`：`/` 会被编成 `%2F`，静态文件与中间件都取不到。
 */
const encodeItemPath = (name: string): string =>
  name
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

const asString = (value: unknown): string =>
  typeof value === 'string' ? value : '';

const asNumber = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

const KINDS: readonly GovJobKind[] = ['note', 'error', 'practice'];

/** 归一化一条摘要；文件路径认不出的条目直接丢弃 */
const normalizeItem = (raw: unknown): GovJobItem | null => {
  if (!isObject(raw)) {
    return null;
  }

  const name = asString(raw.name);
  const kind = KINDS.find((item) => item === raw.kind);

  if (!name || kind === undefined) {
    return null;
  }

  const nextReviewAt = asString(raw.nextReviewAt);

  return {
    categoryKey: asString(raw.categoryKey),
    id: asString(raw.id) || name,
    kind,
    lapseCount: asNumber(raw.lapseCount),
    mastered: raw.mastered === true,
    name,
    nextReviewAt: nextReviewAt === '' ? null : nextReviewAt,
    reviewCount: asNumber(raw.reviewCount),
    streak: asNumber(raw.streak),
    summary: asString(raw.summary),
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter((tag): tag is string => typeof tag === 'string')
      : [],
    title: asString(raw.title) || name,
    updatedAt: asString(raw.updatedAt),
  };
};

/** 归一化一个分类：键或标题缺一即丢，重复键只认第一次出现的 */
const normalizeCategory = (raw: unknown): GovJobCategory | null => {
  if (!isObject(raw)) {
    return null;
  }

  const key = asString(raw.key).trim();
  const name = asString(raw.name).trim();

  return key === '' || name === '' ? null : { icon: asString(raw.icon), key, name };
};

/** 归一化整份快照 */
const normalize = (payload: RawSnapshotPayload): GovJobSnapshot => {
  const seen = new Set<string>();
  const categories = Array.isArray(payload.categories)
    ? payload.categories.flatMap((raw) => {
        const category = normalizeCategory(raw);

        if (!category || seen.has(category.key)) {
          return [];
        }

        seen.add(category.key);

        return [category];
      })
    : [];

  return {
    categories,
    items: Array.isArray(payload.items)
      ? payload.items.flatMap((raw) => {
          const item = normalizeItem(raw);

          return item ? [item] : [];
        })
      : [],
  };
};

/** 读取分类清单 + 全部条目摘要 */
export const fetchGovJobNotes = async (
  signal?: AbortSignal,
): Promise<GovJobSnapshot> => {
  const payload = await fetchJson<RawSnapshotPayload>(notesEndpoint(), {
    failureMessage: isLocalCapable()
      ? '读取公考笔记失败'
      : '没有找到构建时生成的公考索引，请重新执行构建',
    parse: (raw) => (isObject(raw) ? raw : null),
    payloadLabel: '公考数据',
    signal,
  });

  return normalize(payload);
};

/**
 * 读取单篇正文：打开预览与刷新都只取这一篇。
 * 文件已经不在了返回 null，由调用方给出明确提示，不用空正文冒充。
 */
export const fetchGovJobNote = async (
  name: string,
  signal?: AbortSignal,
): Promise<string | null> => {
  const local = isLocalCapable();
  const url = local
    ? `${notesEndpoint()}?name=${encodeURIComponent(name)}`
    : `/${BODY_DIR}/${encodeItemPath(name)}`;
  const response = await fetchResponse(url, {
    allowNotFound: true,
    failureMessage: '读取笔记正文失败',
    signal,
  });

  if (response.status === 404) {
    return null;
  }

  if (!local) {
    return response.text();
  }

  const payload = await readJson(response, '笔记数据');

  if (!isObject(payload) || typeof payload.content !== 'string') {
    throw new Error('笔记数据格式不符合预期');
  }

  return payload.content;
};
