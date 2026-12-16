/**
 * 英语笔记模块的数据访问层。
 * dev / preview 走 Vite 插件的 /api/english/notes（实时读取 learn-english 仓库），
 * 纯静态托管走 english-notes.index.json（列表索引）+ english-notes/<文件名>（按篇正文）。
 *
 * 列表只取摘要：正文按名按需取，不再随列表整包下发（见 docs/local-english.md）。
 */

import { isLocalCapable } from '@/utils/app-mode';
import { fetchJson, fetchResponse, readJson } from '@/utils/http';
import { isObject } from '@/utils/is-object';

import type {
  DeletedNoteResult,
  EnglishNotesSnapshot,
  NoteMasteryResult,
  NoteBody,
  NoteCategory,
  NoteDeleteMode,
  NoteSummary,
  RawNotePayload,
  RawNotesPayload,
  SavedNoteResult,
} from '../types';

/** 列表索引：带本机接口的宿主走中间件，纯静态托管读插件输出的索引文件 */
const notesEndpoint = (): string =>
  isLocalCapable() ? '/api/english/notes' : '/english-notes.index.json';

/**
 * 构建产物里每篇正文所在的目录，与 `scripts/server/english/english-notes.ts` 的
 * `NOTES_BODY_DIR` 是同一个值；改目录时两处一起改。
 * 正文按文件名直接取（文件名口径已在写入侧校验，见 plugins 的 `isNoteName`）。
 */
const BODY_DIR = 'english-notes';

/**
 * 把笔记相对路径按段编码：`errors/errors-x.md` → `errors/errors-x.md`。
 * 不能用整串 `encodeURIComponent`：目录分隔符会被编成 `%2F`，静态文件与中间件都取不到。
 */
const encodeNotePath = (name: string): string =>
  name
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

const asString = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** 归一化一条摘要；缺少文件名的条目直接丢弃 */
const normalizeSummary = (raw: unknown): NoteSummary | null => {
  if (!isObject(raw)) {
    return null;
  }

  const name = asString(raw.name);

  if (!name) {
    return null;
  }

  const nextReviewAt = asString(raw.nextReviewAt);

  return {
    categoryKey: asString(raw.categoryKey),
    mastered: raw.mastered === true,
    name,
    nextReviewAt: nextReviewAt || null,
    recordId: asString(raw.recordId),
    topic: asString(raw.topic),
    updatedAt: asString(raw.updatedAt),
  };
};

/** 归一化一个分类项：键或标题缺失、键重复时丢弃，不让脏数据混进列标题 */
const normalizeCategory = (raw: unknown): NoteCategory | null => {
  if (!isObject(raw)) {
    return null;
  }

  const key = asString(raw.key).trim();
  const label = asString(raw.label).trim();

  if (!key || !label) {
    return null;
  }

  return raw.hidden === true ? { hidden: true, key, label } : { key, label };
};

/** 归一化分类清单：只认第一次出现的键 */
const normalizeCategories = (raw: unknown): NoteCategory[] => {
  if (!Array.isArray(raw)) {
    return [];
  }

  const seen = new Set<string>();

  return raw.flatMap((item) => {
    const category = normalizeCategory(item);

    if (!category || seen.has(category.key)) {
      return [];
    }

    seen.add(category.key);

    return [category];
  });
};

/** 把原始 payload 归一化为页面直接消费的笔记摘要集合与分类清单。 */
const normalize = (payload: RawNotesPayload): EnglishNotesSnapshot => ({
  categories: normalizeCategories(payload.categories),
  notes: Array.isArray(payload.notes)
    ? payload.notes.flatMap((raw) => {
        const note = normalizeSummary(raw);

        return note ? [note] : [];
      })
    : [],
});

/**
 * 读取 learning-record-notes 下的全部笔记摘要。
 * 每次调用都会重新取数，仓库更新后刷新即可看到最新内容。
 */
export const fetchEnglishNotes = async (
  signal?: AbortSignal,
): Promise<EnglishNotesSnapshot> => {
  const payload = await fetchJson<RawNotesPayload>(notesEndpoint(), {
    failureMessage: isLocalCapable()
      ? '读取笔记失败'
      : '没有找到构建时生成的笔记索引，请重新执行构建',
    parse: (raw) => (isObject(raw) ? (raw as RawNotesPayload) : null),
    payloadLabel: '笔记数据',
    signal,
  });

  return normalize(payload);
};

/** 本机宿主单篇接口的归一化：正文必须有，摘要字段缺了按空串处理 */
const normalizeBody = (raw: unknown, name: string): NoteBody | null => {
  if (!isObject(raw) || typeof raw.content !== 'string') {
    return null;
  }

  return {
    content: raw.content,
    name,
    summary: normalizeSummary(raw),
  };
};

/**
 * 读取单篇正文：打开预览、保存之后只需要取这一篇，不必拉全列表正文。
 * 文件不存在时返回 null（例如刚好被删掉）。
 *
 * - 本机宿主：`GET /api/english/notes?name=…`，顺带回来最新摘要；
 * - 纯静态托管：直接取 `english-notes/<文件名>`，只有正文。
 */
export const fetchEnglishNote = async (
  name: string,
  signal?: AbortSignal,
): Promise<NoteBody | null> => {
  const local = isLocalCapable();
  const url = local
    ? `${notesEndpoint()}?name=${encodeURIComponent(name)}`
    : `/${BODY_DIR}/${encodeNotePath(name)}`;
  const response = await fetchResponse(url, {
    allowNotFound: true,
    failureMessage: '读取笔记失败',
    signal,
  });

  // 刚好被删掉是常态：404 按「没有这一篇」处理，调用方不需要分辨版本
  if (response.status === 404) {
    return null;
  }

  if (!local) {
    return { content: await response.text(), name, summary: null };
  }

  const payload = await readJson(response, '笔记数据');

  if (!isObject(payload)) {
    throw new Error('笔记数据格式不符合预期');
  }

  return normalizeBody((payload as RawNotePayload).note, name);
};

/**
 * 把编辑后的 Markdown 写回源文件，并由插件把改动提交到记录仓库（需要本机能力）。
 * 保存成功后需要重新读取一次这一篇，页面才会拿到新的正文与摘要。
 */
export const saveEnglishNote = async (
  name: string,
  content: string,
  original: string,
): Promise<SavedNoteResult> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(original));
  const expectedSha256 = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const response = await fetchResponse('/api/english/notes', {
    body: { content, expectedSha256, name },
    failureMessage: isLocalCapable()
      ? '保存失败'
      : '当前宿主没有本机接口，不能保存笔记',
    method: 'PUT',
  });

  try {
    const payload: unknown = await response.json();

    if (isObject(payload) && isObject(payload.commit)) {
      const { commit } = payload;

      return {
        commitError:
          typeof commit.error === 'string' ? commit.error : undefined,
        commitHash:
          typeof commit.hash === 'string' ? commit.hash : undefined,
      };
    }
  } catch {
    // 返回值不是 JSON 时按「已写入但没提交」处理。
  }

  return {};
};

/** 归档回执读不出来时结果不明：不猜挪没挪，让用户刷新确认 */
const MASTER_RESULT_ERROR = '归档结果读不出来，请刷新列表确认挪没挪';

/**
 * 归档 / 取消归档一篇笔记：由插件在 `learning-record-notes/archived/` 与分类目录之间
 * 挪 md 并自动提交（需要本机能力）。
 *
 * 只挪位置、不改名，所以返回的是新路径而不是新的记录；已经是要的那个状态时重复请求
 * 不会失败（`moved: false`），页面据此就能把「本来就在那儿」与「这次刚挪」分开说。
 *
 * @param name 笔记相对笔记目录的路径，如 `errors/errors-a.md` 或 `archived/errors-a.md`
 * @param mastered 想要的状态：true 归档，false 挪回分类目录
 */
export const setEnglishNoteMastery = async (
  name: string,
  mastered: boolean,
): Promise<NoteMasteryResult> => {
  if (!isLocalCapable()) {
    throw new Error(
      `当前宿主没有本机接口，不能${mastered ? '归档' : '取消归档'}笔记`,
    );
  }

  const response = await fetchResponse(notesEndpoint(), {
    body: { mastered, name },
    failureMessage: mastered ? '归档失败' : '取消归档失败',
    method: 'PATCH',
  });

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new Error(MASTER_RESULT_ERROR);
  }

  if (!isObject(payload) || typeof payload.name !== 'string') {
    throw new Error(MASTER_RESULT_ERROR);
  }

  const commit = isObject(payload.commit) ? payload.commit : null;

  return {
    commitError: typeof commit?.error === 'string' ? commit.error : undefined,
    commitHash: typeof commit?.hash === 'string' ? commit.hash : undefined,
    mastered: payload.mastered === true,
    moved: payload.moved === true,
    name: payload.name,
  };
};

/** 删除回执读不出来时结果不明：不猜删没删掉，让用户刷新确认 */
const DELETE_RESULT_ERROR = '删除结果读不出来，请刷新列表确认删没删掉';

/**
 * 删除一篇笔记：插件按 `mode` 决定删 Markdown、删 Record 还是两边都删，
 * 再自动提交并推送（需要本机能力）。
 * 页面靠返回值说清「这边删没删、那边留没留」「提交 / 推送成没成」，不把中间状态藏起来。
 *
 * @param name 笔记相对笔记目录的路径，如 `errors/errors-a.md`
 * @param mode 删除范围：两边都删（默认）/ 只删 Markdown / 只删 Record
 */
export const deleteEnglishNote = async (
  name: string,
  mode: NoteDeleteMode = 'both',
): Promise<DeletedNoteResult> => {
  if (!isLocalCapable()) {
    throw new Error('当前宿主没有本机接口，不能删除笔记');
  }

  const query = new URLSearchParams({ name });

  if (mode !== 'both') {
    query.set('mode', mode);
  }

  const response = await fetchResponse(
    `${notesEndpoint()}?${query.toString()}`,
    { failureMessage: '删除失败', method: 'DELETE' },
  );

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new Error(DELETE_RESULT_ERROR);
  }

  if (!isObject(payload)) {
    throw new Error(DELETE_RESULT_ERROR);
  }

  const commit = isObject(payload.commit) ? payload.commit : null;

  return {
    commitError:
      typeof commit?.error === 'string' ? commit.error : undefined,
    commitHash: typeof commit?.hash === 'string' ? commit.hash : undefined,
    pushError:
      typeof commit?.pushError === 'string' ? commit.pushError : undefined,
    noteDeleted: payload.noteDeleted === true,
    // 记录对象只有真删到一条时才回来；删失败时 md 已经删了，原因单独带回
    recordDeleted: isObject(payload.record),
    // 勾了「保留 Record」且确实有一条记录被留下
    recordKept: payload.recordKept === true,
    recordError:
      typeof payload.recordError === 'string' ? payload.recordError : undefined,
  };
};
