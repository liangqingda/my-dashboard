/**
 * 程序坞页：把坞里收着的条目按文件瓦片铺出来。
 *
 * **这一页列的是坞的全集**：整坞不设条数上限，收多少条就有多少格；坞条上只摆后加入的
 * `DOCK_BAR_VISIBLE_ENTRIES` 颗，条上摆不下的条目在这一页照样找得到、点得开。
 * 顺序与坞条同一套（照窗口种类分组、组内按收起时间正序）——这一页看到的先后就是坞里的先后。
 * 点一格按条目快照恢复那一扇窗；这一页没有坞条，
 * 关窗时窗按内容键缩回它自己那一格瓦片（每格标了 `contentAnchor`，见下面的条目映射）；
 * 悬停右上角那颗「从程序坞移除」只摘条目，窗不跟着关。
 * 瓦片按来源分组：一段一条路径（菜单分组 > 页面 > 文件所在文件夹链），
 * 段头外观与页面路径条同一档，段前图标取侧栏那一枚；**每一段都能点**——点分组 / 页面去那一页，
 * 点文件夹去那一层（落点判据见 `./utils` 的 `dockGroupTrail`）。段头整行仍是折叠的点击区，
 * 但段名那一块（路径）自己接住点击：点路径只跳转，不会顺手把组折起来。
 * 组多、一屏摊不下，所以**进页面只展开第一组**；打开一组时要不要收起其它组读系统设置
 * （「程序坞 > 分组展开」，默认「只留一组」）。
 * 这一页不画坞条（`useDockBarHidden`）：页面本身就在展示坞里的东西，底部再压一条只是重复。
 *
 * 没有层级可退，所以不给路径条（`CollectionGrid` 的 `trail` 不传就不画），正文直接是一列分组瓦片。
 * 瓦片走公共 `CollectionGrid`，与本页坞条上那 36px 小图标不是一套：那一套是坞条的固定规格，
 * 这里是浏览用的瓦片。图片 / 视频条目按文件页的封面档摆图（缩略图 / 视频帧 / 播放器图标），
 * 档位与映射归 `@/utils/media-cover`，两页读的是同一组设置。
 * 一格宽度取文件页默认档（`DEFAULT_TILE_WIDTH`，180），不单独另开一档。
 */

import type { ReactNode } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import CollectionGrid from '@/components/panels/CollectionGrid';
import type {
  CollectionEntry,
  CollectionFolder,
  CollectionGroupCollapse,
} from '@/components/panels/CollectionGrid/types';
import type { GridTileTag } from '@/components/panels/GridTile/types';
import PathTrail from '@/components/panels/PathTrail';
import { useDock } from '@/dock/hooks/useDock';
import type { DockWindowKind } from '@/dock/types';
import { dockContentKey } from '@/dock/utils/dock-content';
import { sortDockEntriesByKind } from '@/dock/utils/dock-groups';
import { dockSourceKey } from '@/dock/utils/dock-source-group';
import { useMediaCover } from '@/hooks/useMediaCover';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { useSettings } from '@/settings/hooks/useSettings';
import { formatDateTime } from '@/utils/format';
import { coverSlotFor } from '@/utils/media-cover';
import { scopedStorageKey } from '@/utils/page-storage';
import { thumbSizeFor } from '@/utils/thumb-size';
import { DEFAULT_TILE_WIDTH } from '@/utils/tile-width';

import TileMedia from './TileMedia';
import type { DockGroupSegment } from './utils';
import {
  dockGroupTrail,
  dockMediaBox,
  dockMediaKind,
  dockMediaPath,
} from './utils';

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

/**
 * 分组收起集合的存储键（拼法见 `@/utils/page-storage`，页面标识对应路由 `/dock`）：
 * 收起哪几段刷新后保持，进页面「只展开第一组」只在还没人动过时生效。
 */
const GROUP_COLLAPSE_STORAGE_KEY = scopedStorageKey('dock', 'group-collapse');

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
  const navigate = useNavigate();
  /** 分组展开口径：进页面只展开第一组，打开一组时收不收起其它组读系统设置（默认收） */
  const { settings } = useSettings();
  /** 封面档与播放器名跟文件页设置面板同一份：那边改了，这一页的图当场换 */
  const { imageThumbStyle, videoApp, videoThumbStyle } = useMediaCover();
  /** 缩略图请求档位按一格宽度换算：列宽会被余量再摊宽一点，不为此多抬一档 */
  const thumbSize = thumbSizeFor(DEFAULT_TILE_WIDTH);

  /**
   * 分组折叠的读数：网格在折叠状态一变时递出来（状态仍住在网格里），
   * 标题栏那枚「全部展开」只按它显示选中 / 半选，按它摊平 / 收齐。
   */
  const [groupCollapse, setGroupCollapse] =
    useState<CollectionGroupCollapse | null>(null);
  /** 全都摊开才算选中；只开了一部分（半选）与全都收着都按未选画，切换方向由页面给 */
  const allGroupsOpen =
    groupCollapse !== null &&
    groupCollapse.groupCount > 0 &&
    groupCollapse.openState === 'all';

  /**
   * 分组段的全集：坞里现在还有哪些来源（某个来源的条目全移走了就不再算它）。
   * 坞空着时给空数组，收起集合这时不清。
   */
  const groupKeyUniverse = useMemo(() => {
    if (entries.length === 0) {
      return [];
    }

    return [...new Set(entries.map((entry) => dockSourceKey(entry)))];
  }, [entries]);

  /**
   * 分组段头的标签：一条能点进去的路径（菜单分组 > 页面 > 文件夹链），
   * 段前图标取侧栏那一枚（技术 / 笔记 / 英语 / 语法…），外观与路径条同一档。
   * 每段的落点由 `dockGroupTrail` 算好，这里只把点击接到路由上。
   */
  const renderGroupLabel = useCallback(
    (segments: readonly DockGroupSegment[]) => (
      <PathTrail
        items={segments.map(({ icon: Icon, key, label, to }) => ({
          ...(Icon === undefined
            ? {}
            : { icon: <Icon aria-hidden="true" size={14} /> }),
          key,
          label,
          /* 文件夹段没记下层级键链时不给 `to`：那一段照旧只展示，点不动 */
          ...(to === undefined ? {} : { onClick: () => navigate(to) }),
        }))}
        variant="label"
      />
    ),
    [navigate],
  );

  /**
   * 瓦片：一条坞条目一格，图源按封面档定，末行只写收起时间（种类已由图标与图源分开）。
   * 每条按来源算一段分组路径（技术 > 笔记 > Python > 运行与项目环境），同组只造一次段头节点。
   */
  const tiles = useMemo<CollectionEntry[]>(() => {
    const labelNodes = new Map<string, ReactNode>();

    return sortDockEntriesByKind(entries).map((entry) => {
      const trail = dockGroupTrail(entry);
      /** 分组的归并键取坞内核那一份：设置里的「组内切换」读的就是它，页面上看到的一组就是会连着切的那几条 */
      const groupKey = dockSourceKey(entry);
      let labelNode = labelNodes.get(groupKey);

      if (labelNode === undefined) {
        labelNode = renderGroupLabel(trail);
        labelNodes.set(groupKey, labelNode);
      }

      const warm = warmEntryIds.includes(entry.id);
      const mediaKind = dockMediaKind(entry.kind);
      /** 有封面的条目按文件页那一份档位映射；其余种类没有封面可言，直接摆种类图标 */
      const slot =
        mediaKind === null
          ? null
          : coverSlotFor(mediaKind, { imageThumbStyle, videoThumbStyle });

      return {
        /* 这一格就是这条内容在页面上的落点：关上窗按它缩回瓦片（这一页没有坞条可落） */
        contentAnchor: dockContentKey(entry.id),
        dock: { docked: true, onToggle: () => remove(entry.id) },
        group: {
          /* 段名是能点进去的路径：折叠交给左侧箭头，点段名去对应页面 / 那一层 */
          hideTag: false,
          key: groupKey,
          label: labelNode,
          labelInteractive: true,
        },
        icon: (
          <TileMedia
            kind={entry.kind}
            path={dockMediaPath(entry)}
            slot={slot}
            thumbSize={thumbSize}
            videoApp={videoApp}
          />
        ),
        key: entry.id,
        mediaBox: dockMediaBox(slot),
        meta: formatDateTime(entry.createdAt),
        tag: resolveEntryTag(entry.kind, warm),
        title: entry.title,
      };
    });
  }, [
    entries,
    imageThumbStyle,
    remove,
    renderGroupLabel,
    thumbSize,
    videoApp,
    videoThumbStyle,
    warmEntryIds,
  ]);

  return (
    <MenuContentLayout
      /* 分组多、一屏摊不下：标题栏给一枚「全部展开」，一眼看全 / 收齐，按组开合仍是段头那一份 */
      checks={[
        {
          checked: allGroupsOpen,
          /* 一屏上没有可开合的段（坞里空的）：不给一个点了没事发生的控件 */
          disabled: groupCollapse !== null && groupCollapse.groupCount === 0,
          hint: '一次摊开所有分组；只开了一部分时显示半选',
          indeterminate: groupCollapse?.openState === 'some',
          label: '全部展开',
          onChange: (checked) => {
            if (checked) {
              groupCollapse?.expandAll();

              return;
            }

            groupCollapse?.collapseAll();
          },
        },
      ]}
      fill
      /* 条目就在 App 层的程序坞状态里，收坞 / 移除当场就变：这一页没有可重新取一遍的数据 */
      refreshable={false}
      stats={[{ label: '条目', value: `${entries.length} 条` }]}
      title="程序坞"
    >
      <CollectionGrid
        collapseStorageKey={GROUP_COLLAPSE_STORAGE_KEY}
        countUnit="条"
        empty={{
          description:
            '在预览窗口里点「收起到程序坞」，或从文件 / 笔记列表直接加入。',
          message: '程序坞还是空的',
        }}
        entries={tiles}
        folders={NO_FOLDERS}
        groupAccordion={settings.dockGroupAccordion}
        /* 组多、一屏摊不下：进页面先只展开第一组，其余等点开再看（用户收起过就按存下的来） */
        groupDefaultOpen="first"
        groupKeyUniverse={groupKeyUniverse}
        grouped
        onGroupCollapseChange={setGroupCollapse}
        onOpenEntry={restore}
        onOpenFolder={IGNORE_FOLDER}
        tileWidth={DEFAULT_TILE_WIDTH}
      />
    </MenuContentLayout>
  );
};

export default Dock;
