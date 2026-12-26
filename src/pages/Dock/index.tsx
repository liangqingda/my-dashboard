/**
 * 程序坞页：把坞里收着的条目按文件瓦片铺出来。
 *
 * 条目只读程序坞那一份（`useDock`），顺序与坞条同一套（照窗口种类分组、组内按收起时间正序），
 * 所以这一页看到的先后与点开坞条时一样。点一格按条目快照恢复那一扇窗；
 * 悬停右上角那颗「从程序坞移除」只摘条目，窗不跟着关。
 * 这一页不画坞条（`useDockBarHidden`）：页面本身就在展示坞里的东西，底部再压一条只是重复。
 */

import { useMemo } from 'react';

import CollectionGrid from '@/components/panels/CollectionGrid';
import type {
  CollectionEntry,
  CollectionFolder,
} from '@/components/panels/CollectionGrid/types';
import type { GridTileTag } from '@/components/panels/GridTile/types';
import { DOCK_KIND_ICON, DOCK_KIND_LABEL } from '@/dock/constants';
import { useDock } from '@/dock/hooks/useDock';
import type { DockWindowKind } from '@/dock/types';
import { sortDockEntriesByKind } from '@/dock/utils/dock-groups';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { formatDateTime } from '@/utils/format';

import styles from './index.scss';

/**
 * 视频条目就绪状态：与坞条 tip 末尾那枚 tag 同一套说法与取色
 * （能不能直接出画，不看停泊实例在不在，见 `src/dock/README.md`）。
 */
const READY_TAGS: Record<'ready' | 'cold', GridTileTag> = {
  ready: { color: 'teal', label: '已就绪' },
  cold: { color: 'orange', label: '未就绪' },
};

/** 这一页没有文件夹层级：网格仍要这两个入参，用模块级常量传，不为每帧新建一份 */
const NO_FOLDERS: CollectionFolder[] = [];
const IGNORE_FOLDER = () => undefined;

/** 末行徽标只有视频条目带：别的种类写出来只是重复种类名，没有「要不要等」这层信息 */
const resolveEntryTag = (
  kind: DockWindowKind,
  warm: boolean,
): GridTileTag | undefined => {
  if (kind !== 'video-preview') {
    return undefined;
  }

  return warm ? READY_TAGS.ready : READY_TAGS.cold;
};

/** 程序坞页：坞里的条目就是这一页的全部内容，没有分类层级可下钻 */
const Dock = () => {
  const { entries, remove, restore, warmEntryIds } = useDock();

  /** 瓦片：一条坞条目一格，图源按窗口种类定，末行写种类与收起时间 */
  const tiles = useMemo<CollectionEntry[]>(
    () =>
      sortDockEntriesByKind(entries).map((entry) => {
        const Icon = DOCK_KIND_ICON[entry.kind];
        const warm = warmEntryIds.includes(entry.id);

        return {
          dock: { docked: true, onToggle: () => remove(entry.id) },
          icon: <Icon aria-hidden="true" className={styles.kindIcon} />,
          key: entry.id,
          meta: `${DOCK_KIND_LABEL[entry.kind]} · ${formatDateTime(entry.createdAt)}`,
          tag: resolveEntryTag(entry.kind, warm),
          title: entry.title,
        };
      }),
    [entries, remove, warmEntryIds],
  );

  return (
    <MenuContentLayout
      fill
      stats={[{ label: '条目', value: `${entries.length} 条` }]}
      title="程序坞"
    >
      <CollectionGrid
        countUnit="条"
        empty={{
          description: '在预览窗口里点「收起到程序坞」，或从文件 / 笔记列表直接加入。',
          message: '程序坞还是空的',
        }}
        entries={tiles}
        folders={NO_FOLDERS}
        onOpenEntry={restore}
        onOpenFolder={IGNORE_FOLDER}
        trail={[{ key: 'dock', label: '程序坞' }]}
      />
    </MenuContentLayout>
  );
};

export default Dock;
