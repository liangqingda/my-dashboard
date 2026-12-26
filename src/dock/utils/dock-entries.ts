/**
 * 程序坞条目的持久化编解码与增删。
 *
 * 只做「结构校验」：快照里缺一个字段就整条丢掉（恢复时会渲染不出来），
 * 被手工改坏也不会把整份列表一起作废。整坞**不设条数上限**，条目也不会被静默淘汰——
 * 用户收起来的东西不该在别处被顶掉；坞条只摆最近那几颗，那一档只管显示，见 `dock-bar-entries`。
 */

import type { StoredCodec } from '@/utils/local-storage';

import { dockKindEntryLimit } from '../constants';
import type {
  DockDescriptor,
  DockEntry,
  DockWindowKind,
  MediaDockItem,
} from '../types';

import { decodeAirdropTarget } from './dock-airdrop';
import { collapseSameNoteEntries, dropSameNoteEntries } from './dock-note-merge';
import { sortDockEntriesByKind } from './dock-groups';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

/**
 * 媒体列表：每条只留路径，名称与取图地址在渲染时推导。
 * 旧存储里还带着 `name` / `src` / `poster` 的条目照样能读——多出来的字段直接忽略。
 */
const decodeMediaItems = (value: unknown): MediaDockItem[] | null => {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  const items = value.map((item) =>
    isRecord(item) && isText(item.id) ? { id: item.id } : null,
  );

  return items.some((item) => item === null) ? null : (items as MediaDockItem[]);
};

/**
 * 层级键链：只收非空的字符串项；不是数组、或者有一项不是文字，就当没记过
 * （条目照常恢复，只是程序坞页的文件夹段退化成只展示，点不进那一层）。
 */
const decodeTrailKeys = (value: unknown): string[] | undefined => {
  const keys: unknown[] = Array.isArray(value) ? value : [];

  return keys.length > 0 && keys.every((key) => isText(key))
    ? keys
    : undefined;
};

/** 把存储里的一项还原成可用的条目；结构不对返回 null */
const decodeEntry = (value: unknown): DockEntry | null => {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.title) ||
    !isText(value.page) ||
    typeof value.createdAt !== 'number' ||
    !Number.isFinite(value.createdAt) ||
    !isRecord(value.snapshot)
  ) {
    return null;
  }

  const base = {
    id: value.id,
    title: value.title,
    page: value.page,
    createdAt: value.createdAt,
  };
  const { snapshot } = value;

  switch (value.kind) {
    case 'markdown-preview': {
      const airdrop = decodeAirdropTarget(snapshot.airdrop);
      const trailKeys = decodeTrailKeys(snapshot.trailKeys);

      return isText(snapshot.title) && isText(snapshot.storageScope)
        ? {
            ...base,
            kind: 'markdown-preview',
            snapshot: {
              title: snapshot.title,
              storageScope: snapshot.storageScope,
              ...(isText(snapshot.relativePath)
                ? { relativePath: snapshot.relativePath }
                : {}),
              ...(trailKeys === undefined ? {} : { trailKeys }),
              ...(airdrop === undefined ? {} : { airdrop }),
            },
          }
        : null;
    }

    case 'record-detail':
      return isText(snapshot.recordId) && isText(snapshot.title)
        ? {
            ...base,
            kind: 'record-detail',
            snapshot: { recordId: snapshot.recordId, title: snapshot.title },
          }
        : null;

    case 'image-preview': {
      const items = decodeMediaItems(snapshot.items);

      return isText(snapshot.activeId) && isText(snapshot.storageScope) && items
        ? {
            ...base,
            kind: 'image-preview',
            snapshot: {
              activeId: snapshot.activeId,
              storageScope: snapshot.storageScope,
              items,
            },
          }
        : null;
    }

    case 'video-preview': {
      const items = decodeMediaItems(snapshot.items);

      return isText(snapshot.activeId) && isText(snapshot.storageScope) && items
        ? {
            ...base,
            kind: 'video-preview',
            snapshot: {
              activeId: snapshot.activeId,
              items,
              storageScope: snapshot.storageScope,
              ...(isText(snapshot.externalApp)
                ? { externalApp: snapshot.externalApp }
                : {}),
            },
          }
        : null;
    }

    case 'cli-commands':
      return { ...base, kind: 'cli-commands', snapshot: {} };

    case 'markdown-section': {
      const variant =
        snapshot.variant === 'anchor' || snapshot.variant === 'details'
          ? snapshot.variant
          : null;

      return variant &&
        isText(snapshot.noteTitle) &&
        isText(snapshot.storageScope) &&
        isText(snapshot.blockKey) &&
        isText(snapshot.scope) &&
        isText(snapshot.sectionTitle)
        ? {
            ...base,
            kind: 'markdown-section',
            snapshot: {
              noteTitle: snapshot.noteTitle,
              ...(isText(snapshot.relativePath)
                ? { relativePath: snapshot.relativePath }
                : {}),
              storageScope: snapshot.storageScope,
              variant,
              blockKey: snapshot.blockKey,
              scope: snapshot.scope,
              sectionTitle: snapshot.sectionTitle,
            },
          }
        : null;
    }

    default:
      return null;
  }
};

/**
 * 读出来的列表：坏项丢掉、同 id 留最新一条、按时间正序。
 * **不截断**：整坞不设上限，读的时候砍掉老条目就是「收过的东西刷新后自己没了」。
 * 每类的格位也只在**收进来**时判，不在读的时候悄悄删：坞里的图标是用户自己收的，
 * 超了也该由他自己移走，不能因为上限变了就把他先前收的东西清掉。
 */
export const normalizeDockEntries = (value: unknown): DockEntry[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  const latestById = new Map<string, DockEntry>();

  for (const candidate of value) {
    const entry = decodeEntry(candidate);

    if (entry === null) {
      continue;
    }

    const existing = latestById.get(entry.id);

    if (existing === undefined || existing.createdAt < entry.createdAt) {
      latestById.set(entry.id, entry);
    }
  }

  /* 同一篇笔记只留一条：老条目按标题拼 id，合并规则见 `dock-note-merge` */
  return sortDockEntriesByKind(
    collapseSameNoteEntries([...latestById.values()]).toSorted(
      (left, right) => left.createdAt - right.createdAt,
    ),
  );
};

/** 收不进去的那一类：同类窗自己的格位已占满（视频这类收进来一定占一份停泊保活） */
export type DockKindFull = { kind: DockWindowKind; limit: number };

/**
 * 收进一条的结果：`accepted` 为假只有一个原因——**这一类**的格位已占满（`kindFull`），
 * 条目原样不动。整坞不设条数上限，所以没有「坞满了收不进来」这一档。
 */
export type DockUpsertResult =
  | { entries: DockEntry[]; accepted: true }
  | { entries: DockEntry[]; accepted: false; kindFull: DockKindFull };

/**
 * 收进一条：同 id 原地换最新快照；新条目排到末尾。
 * 该类格位占满时不收也不淘汰——返回 `accepted: false` 与进来的原列表，调用方据此给提示。
 */
export const upsertDockEntry = (
  entries: readonly DockEntry[],
  entry: DockEntry,
  videoLimit: number,
): DockUpsertResult => {
  const index = entries.findIndex((candidate) => candidate.id === entry.id);

  // 已收录的那一条只换快照；同组内按收起时间排，图标不会因此乱跳到别的组
  if (index >= 0) {
    return {
      entries: sortDockEntriesByKind(
        entries.map((candidate) =>
          candidate.id === entry.id ? entry : candidate,
        ),
      ),
      accepted: true,
    };
  }

  /* 同一篇笔记只留一颗图标：老条目按标题拼 id、新条目按相对路径拼，收新的换掉旧的那条 */
  const kept =
    entry.kind === 'markdown-preview'
      ? dropSameNoteEntries(entries, entry)
      : entries;

  /*
   * 视频这类收进来一定占一份停泊保活：格位与保活份数同取系统设置的「视频缓存上限」
   * （`dockVideoLimit`），占满就拒收——否则坞里会多出一颗「图标在、实例早被挤掉」的冷图标。
   * 别的类别整坞不设条数上限（`DOCK_BAR_VISIBLE_ENTRIES` 只管坞条摆几颗，不拦收录）。
   */
  const kindLimit = dockKindEntryLimit(entry.kind, videoLimit);
  const sameKindCount = kept.filter(
    (candidate) => candidate.kind === entry.kind,
  ).length;

  if (kindLimit !== null && sameKindCount >= kindLimit) {
    return {
      entries: [...entries],
      accepted: false,
      kindFull: { kind: entry.kind, limit: kindLimit },
    };
  }

  return {
    entries: sortDockEntriesByKind([...kept, entry]),
    accepted: true,
  };
};

/** 从程序坞移除一条 */
export const removeDockEntry = (
  entries: readonly DockEntry[],
  id: string,
): DockEntry[] => entries.filter((candidate) => candidate.id !== id);

/**
 * 业务弹窗的描述符 → 持久化条目：补上来源页与收起时间，并丢掉运行期的
 * `origin` / `disabled`（它们只影响这一次收起怎么做，不该进存储）。
 */
/**
 * 由描述符生成一条新条目：`createdAt` 只在这里取当前时间，
 * 调用方（弹窗与外层的 hook）保持纯函数口径。
 */
export const createDockEntry = (
  descriptor: DockDescriptor,
  page: string,
): DockEntry => toDockEntry(descriptor, page, Date.now());

export const toDockEntry = (
  descriptor: DockDescriptor,
  page: string,
  createdAt: number,
): DockEntry => {
  const base = {
    id: descriptor.id,
    title: descriptor.title,
    page,
    createdAt,
  };

  switch (descriptor.kind) {
    case 'markdown-preview':
      return { ...base, kind: 'markdown-preview', snapshot: descriptor.snapshot };
    case 'record-detail':
      return { ...base, kind: 'record-detail', snapshot: descriptor.snapshot };
    case 'image-preview':
      return { ...base, kind: 'image-preview', snapshot: descriptor.snapshot };
    case 'video-preview':
      return { ...base, kind: 'video-preview', snapshot: descriptor.snapshot };
    case 'cli-commands':
      return { ...base, kind: 'cli-commands', snapshot: descriptor.snapshot };
    case 'markdown-section':
      return { ...base, kind: 'markdown-section', snapshot: descriptor.snapshot };
  }
};

/** 列表在 localStorage 里存成一个 JSON 数组 */
export const DOCK_ENTRIES_CODEC: StoredCodec<DockEntry[]> = {
  decode: (raw) => {
    if (raw === null) {
      return [];
    }

    try {
      return normalizeDockEntries(JSON.parse(raw));
    } catch {
      return [];
    }
  },
  encode: (value) => JSON.stringify(value),
};
