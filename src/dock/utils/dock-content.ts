/**
 * 程序坞条目的身份：id 一律由内容派生，快照只收定位信息。
 *
 * 图标激活、收起落点、`←` / `→` 的格位、X 移除哪一条、“这条是不是已经在坞里”都按这个 id 判，
 * 所以**只在这里拼一次**：页面想「同一条已经在程序坞里就别再开一扇」时，也用这里的函数算 id，
 * 别在手写字符串——拼法一旦分叉，判断就永远不命中。
 */

import type { DockEntry, DockEntryDraft } from '../types';

import { rebaseRenamedPath } from './dock-deletion';

/** 视频 / 图片这类媒体条目：`<kind>:<页面标识>:<当前那一条的路径>` */
export const videoDockId = (storageScope: string, path: string): string =>
  `video-preview:${storageScope}:${path}`;

export const imageDockId = (storageScope: string, path: string): string =>
  `image-preview:${storageScope}:${path}`;

/** 笔记：`<页面标识>:<相对路径>`，没有相对路径时退回标题（恢复窗按它重取正文） */
export const markdownDockId = (storageScope: string, key: string): string =>
  `markdown-preview:${storageScope}:${key}`;

/** 记录详情：只有 `recordId` 一条身份 */
export const recordDockId = (recordId: string): string =>
  `record-detail:${recordId}`;

/**
 * 条目 id 里的内容键（末段）：`<kind>:<页面标识>:<键>` 与 `<kind>:<键>` 都只取 `<键>`，
 * 因此**键里不能再带 `:`**（现在喂的都是路径 / 相对路径 / 记录 id，都不会带）。
 * 页面在瓦片上标 `data-content-anchor` 用的是它——**瓦片只需自己那条的路径 / id**，
 * 不必为了标一格把整条 id 再拼一遍（关窗落点见 `@/utils/content-anchor`）。
 */
export const dockContentKey = (id: string): string => {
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

type MediaDraftParams = {
  /** 当前那一条的路径 */
  activeId: string;
  /** 这一组条目：顺序即恢复后的翻篇顺序 */
  items: readonly { id: string }[];
  storageScope: string;
  /** 标题（弹窗 header / 图标 tip 都取它） */
  title: string;
};

type VideoDraftParams = MediaDraftParams & {
  /** 设置里选定的外部播放器：随快照存一份，恢复窗不在页面上也能交给它 */
  externalApp?: string;
};

/** 视频条目的草稿：直接交给 `dock.collect`，或给 `dock.openIfDocked` 判「这条是不是已经在坞里」 */
export const videoDockDraft = ({
  activeId,
  externalApp,
  items,
  storageScope,
  title,
}: VideoDraftParams): DockEntryDraft => ({
  id: videoDockId(storageScope, activeId),
  kind: 'video-preview',
  snapshot: {
    activeId,
    items: toMediaItems(items),
    storageScope,
    ...(externalApp === undefined ? {} : { externalApp }),
  },
  title,
});

export const imageDockDraft = ({
  activeId,
  items,
  storageScope,
  title,
}: MediaDraftParams): DockEntryDraft => ({
  id: imageDockId(storageScope, activeId),
  kind: 'image-preview',
  snapshot: {
    activeId,
    items: toMediaItems(items),
    storageScope,
  },
  title,
});

type MarkdownDraftParams = {
  storageScope: string;
  title: string;
  relativePath?: string;
};

export const markdownDockDraft = ({
  relativePath,
  storageScope,
  title,
}: MarkdownDraftParams): DockEntryDraft => ({
  id: markdownDockId(storageScope, relativePath ?? title),
  kind: 'markdown-preview',
  snapshot: {
    storageScope,
    title,
    ...(relativePath === undefined ? {} : { relativePath }),
  },
  title,
});

type RecordDraftParams = {
  recordId: string;
  title: string;
};

export const recordDockDraft = ({
  recordId,
  title,
}: RecordDraftParams): DockEntryDraft => ({
  id: recordDockId(recordId),
  kind: 'record-detail',
  snapshot: { recordId, title },
  title,
});

/**
 * 媒体（图片 / 视频）改名后的那一条：快照里的路径与标题换成新的，id 按新路径重派生。
 * 非媒体条目返回 `null`——改名只跟图片 / 视频有关，笔记与记录的名字不是路径。
 */
export const renameMediaDraft = (
  entry: DockEntry,
  from: string,
  to: string,
  name: string,
): DockEntryDraft | null => {
  if (entry.kind !== 'image-preview' && entry.kind !== 'video-preview') {
    return null;
  }

  const { activeId, storageScope } = entry.snapshot;
  const active = rebaseRenamedPath(activeId, from, to);
  /** 当前这条正是改名那条（不是改它所在的文件夹）：标题换成新名字 */
  const renamed = activeId === from;
  const items = entry.snapshot.items.map((item) => ({
    id: rebaseRenamedPath(item.id, from, to),
  }));
  const title = renamed ? name : entry.title;

  return entry.kind === 'image-preview'
    ? imageDockDraft({ activeId: active, items, storageScope, title })
    : videoDockDraft({
        activeId: active,
        externalApp: entry.snapshot.externalApp,
        items,
        storageScope,
        title,
      });
};
