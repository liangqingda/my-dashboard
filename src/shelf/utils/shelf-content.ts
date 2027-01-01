/**
 * 置物架条目的身份：id 一律由内容派生，快照只收定位信息。
 *
 * 图标激活、收起落点、`←` / `→` 的格位、X 移除哪一条、“这条是不是已经在架里”都按这个 id 判，
 * 所以**只在这里拼一次**：页面想「同一条已经在置物架里就别再开一扇」时，也用这里的函数算 id，
 * 别在手写字符串——拼法一旦分叉，判断就永远不命中。
 */

import type { AirdropTarget } from '@/contracts/files';

import type { ShelfEntry, ShelfEntryDraft, MarkdownShelfSnapshot } from '../types';

/** 视频 / 图片这类媒体条目：`<kind>:<页面标识>:<当前那一条的路径>` */
export const videoShelfId = (storageScope: string, path: string): string =>
  `video-preview:${storageScope}:${path}`;

export const imageShelfId = (storageScope: string, path: string): string =>
  `image-preview:${storageScope}:${path}`;

/** 笔记：`<页面标识>:<相对路径>`，没有相对路径时退回标题（恢复窗按它重取正文） */
export const markdownShelfId = (storageScope: string, key: string): string =>
  `markdown-preview:${storageScope}:${key}`;

/**
 * 同一篇笔记的整篇预览：页面标识 + 笔记名就是这一篇的身份。
 * 相对路径是后加的（老条目只有标题），同一篇因此可能被拼出两个 id——
 * 判「这一篇是不是已经在架里」一律按这份内容身份，不比 id。
 */
export const isSameShelvedNote = (
  entry: ShelfEntry,
  note: { storageScope: string; title: string },
): boolean =>
  entry.kind === 'markdown-preview' &&
  entry.snapshot.storageScope === note.storageScope &&
  entry.snapshot.title === note.title;

/**
 * 某一页已经在置物架里的整篇笔记名集合：列表行据此把行尾那颗按钮换成「从置物架移除」。
 * 判定与 `isSameShelvedNote` 同一份身份（页面标识 + 笔记名），不比 id——
 * 老条目只有标题、新条目带相对路径，按 id 比会把同一篇认成「不在架里」。
 */
export const collectShelvedNoteKeys = (
  entries: readonly ShelfEntry[],
  storageScope: string,
): ReadonlySet<string> => {
  const keys = new Set<string>();

  for (const entry of entries) {
    if (
      entry.kind !== 'markdown-preview' ||
      entry.snapshot.storageScope !== storageScope
    ) {
      continue;
    }

    keys.add(entry.snapshot.title);
  }

  return keys;
};

/** 记录详情：只有 `recordId` 一条身份 */
export const recordShelfId = (recordId: string): string =>
  `record-detail:${recordId}`;

/**
 * 已经在置物架里的记录 ID 集合：记录列表的条目据此把置物架那颗换成「从置物架移除」。
 * 一条记录只可能有一个 id（不像笔记还有「只有标题」的老条目），直接比 `recordShelfId`。
 */
export const collectShelvedRecordIds = (
  entries: readonly ShelfEntry[],
): ReadonlySet<string> => {
  const ids = new Set<string>();

  for (const entry of entries) {
    if (entry.kind === 'record-detail') {
      ids.add(entry.snapshot.recordId);
    }
  }

  return ids;
};

/**
 * 条目 id 里的内容键（末段）：`<kind>:<页面标识>:<键>` 与 `<kind>:<键>` 都只取 `<键>`，
 * 因此**键里不能再带 `:`**（现在喂的都是路径 / 相对路径 / 记录 id，都不会带）。
 * 页面在瓦片上标 `data-content-anchor` 用的是它——**瓦片只需自己那条的路径 / id**，
 * 不必为了标一格把整条 id 再拼一遍（关窗落点见 `@/utils/content-anchor`）。
 */
export const shelfContentKey = (id: string): string => {
  const head = id.indexOf(':');

  if (head === -1) {
    return id;
  }

  const rest = id.slice(head + 1);
  const scope = rest.indexOf(':');

  return scope === -1 ? rest : rest.slice(scope + 1);
};

/** 只留路径：名称、取图地址、播放地址都在渲染时按路径推导 */
const toMediaItems = (items: readonly { id: string }[]) =>
  items.map((item) => ({ id: item.id }));

type MediaDraftOptions = {
  /** 当前那一条的路径 */
  activeId: string;
  /** 这一组条目：顺序即恢复后的翻篇顺序 */
  items: readonly { id: string }[];
  storageScope: string;
  /** 标题（弹窗 header / 图标 tip 都取它） */
  title: string;
};

type VideoDraftOptions = MediaDraftOptions & {
  /** 设置里选定的外部播放器：随快照存一份，恢复窗不在页面上也能交给它 */
  externalApp?: string;
};

/** 视频条目的草稿：直接交给 `shelf.collect`，或给 `shelf.openIfShelved` 判「这条是不是已经在架里」 */
export const videoShelfDraft = ({
  activeId,
  externalApp,
  items,
  storageScope,
  title,
}: VideoDraftOptions): ShelfEntryDraft => ({
  id: videoShelfId(storageScope, activeId),
  kind: 'video-preview',
  snapshot: {
    activeId,
    items: toMediaItems(items),
    storageScope,
    ...(externalApp === undefined ? {} : { externalApp }),
  },
  title,
});

export const imageShelfDraft = ({
  activeId,
  items,
  storageScope,
  title,
}: MediaDraftOptions): ShelfEntryDraft => ({
  id: imageShelfId(storageScope, activeId),
  kind: 'image-preview',
  snapshot: {
    activeId,
    items: toMediaItems(items),
    storageScope,
  },
  title,
});

type MarkdownDraftOptions = {
  storageScope: string;
  title: string;
  relativePath?: string;
  /** 这一篇所在的层级键链：置物架页段头的文件夹段靠它给出「直达那一层」的地址 */
  trailKeys?: readonly string[];
  /** 这一篇是本地文件时给的隔空投送目标：恢复出来的窗照样能投 */
  airdrop?: AirdropTarget;
};

/** 草稿里保留 markdown 快照的具体形状：弹窗那边要按字段拼架窗描述，不能退成六种的并集 */
type MarkdownShelfDraft = {
  id: string;
  kind: 'markdown-preview';
  title: string;
  snapshot: MarkdownShelfSnapshot;
};

export const markdownShelfDraft = ({
  airdrop,
  relativePath,
  storageScope,
  title,
  trailKeys,
}: MarkdownDraftOptions): MarkdownShelfDraft => ({
  id: markdownShelfId(storageScope, relativePath ?? title),
  kind: 'markdown-preview',
  snapshot: {
    storageScope,
    title,
    ...(relativePath === undefined ? {} : { relativePath }),
    ...(trailKeys === undefined || trailKeys.length === 0
      ? {}
      : { trailKeys: [...trailKeys] }),
    ...(airdrop === undefined ? {} : { airdrop }),
  },
  title,
});

type RecordDraftOptions = {
  recordId: string;
  title: string;
};

export const recordShelfDraft = ({
  recordId,
  title,
}: RecordDraftOptions): ShelfEntryDraft => ({
  id: recordShelfId(recordId),
  kind: 'record-detail',
  snapshot: { recordId, title },
  title,
});
