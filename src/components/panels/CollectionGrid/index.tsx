/**
 * 集合网格：顶部路径条 + 可下钻的文件夹 / 条目瓦片网格，各笔记页（方案 / 学习笔记 / 英语笔记 /
 * 知识库 / 公考）共用这一份浏览形态，观感与文件页网格同一档（凹槽底、12px 等距留白、16:10 图源位）。
 *
 * 组件只排「这一层有什么」：文件夹与条目由页面按自己的数据算好（含计数与展示文案），
 * 下钻状态归 `hooks/useCollectionTrail`；这里不判断分类归属，也不碰业务数据。
 *
 * 分组展示（`grouped`）下文件夹自成「文件夹」段，条目按自带的类型段（`entries[].group`）切成
 * 可折叠段（条目段之间按段内最新一条的更新时间倒序）；文件夹与条目的先后由页面的 `groupOrder` 定，
 * 默认文件夹在前，笔记页传 `entries-first` 时条目在前、文件夹垫底（分组与平铺同一口径）。
 * 分组时段头已经说明类型，瓦片末行不再重复压同名徽标（`tag` 由这里收起）。
 * 每段先摊 4 行，超过就裁切 + 下缘渐隐 + 一条展开条（`GroupTiles`，与代码块同一套收法）。
 */

import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { ScrollArea, Skeleton } from '@mantine/core';
import { IconFileText, IconFolderFilled } from '@tabler/icons-react';

import NoteRowActions from '@/components/buttons/NoteRowActions';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import LoadingMask from '@/components/feedback/LoadingMask';
import CollectionShell from '@/components/panels/CollectionShell';
import GridTile from '@/components/panels/GridTile';
import GroupSections from '@/components/panels/GroupSections';
import type { GroupSectionItem } from '@/components/panels/GroupSections/types';
import GroupTiles from '@/components/panels/GroupTiles';
import TileActionBar from '@/components/panels/TileActionBar';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useSkeletonTileCount } from '@/hooks/useSkeletonTileCount';
import { cx } from '@/utils/cx';
import { DEFAULT_TILE_WIDTH } from '@/utils/tile-width';

import { FOLDER_SECTION_KEY, FOLDER_SECTION_LABEL } from './constants';
import type {
  CollectionEntry,
  CollectionFolder,
  CollectionGridProps,
} from './types';
import { groupCollectionEntries, orderSections } from './utils/group-entries';

import styles from './index.scss';

/** 文件夹图标按 16:10 图源位铺满时的基准边长（与文件页文件夹瓦片同一档） */
const FOLDER_ICON_SIZE = 96;

/** 裁掉图标自带的上下留白，让文件夹在图源盒里画满（与文件页同一份取景） */
const FOLDER_ICON_VIEWBOX = '1.8 2.8 20.4 17.4';

/** 文档图标的边长：比文件夹图标小一档，看起来像一张纸而不是一块色块 */
const ENTRY_ICON_SIZE = 72;

/** 操作条里的图标尺寸：与文件页瓦片操作条同一档 */
const ACTION_ICON_SIZE = 16;

/** 分组段就是 `GroupSections` 认的 { 段键 / 段名 / 条数 / 段体 } 四件 */
type TileSection = GroupSectionItem<string>;

/** 平铺（不分组）时没有段键可给：用模块级常量，不为每帧新建一份空数组 */
const EMPTY_GROUP_KEYS: string[] = [];

const CollectionGrid = ({
  collapseStorageKey,
  countUnit,
  empty,
  entries,
  folders,
  grouped = false,
  groupAccordion = false,
  groupDefaultOpen = 'all',
  groupKeyUniverse,
  groupOrder = 'folders-first',
  loading = false,
  onGroupCollapseChange,
  onOpenEntry,
  onOpenFolder,
  tileWidth = DEFAULT_TILE_WIDTH,
  trail,
  viewportRef,
}: CollectionGridProps) => {
  /** 这一层既没有文件夹也没有条目：给出空态，而不是一片空白的凹槽 */
  const isEmpty = folders.length === 0 && entries.length === 0;
  /** 网格容器：骨架按它的宽度折算块数（一行零两块），不铺满一屏 */
  const gridRef = useRef<HTMLDivElement>(null);
  const skeletonCount = useSkeletonTileCount({
    minTileWidth: tileWidth,
    targetRef: gridRef,
  });

  /**
   * 列宽基准走一个 CSS 变量：换档只改这一个值，分组与平铺两种排法都跟着走，
   * 不给每个 `.tileGrid` 各写一遍 `minmax`。
   */
  const gridStyle = { '--tile-width': `${tileWidth}px` } as CSSProperties;

  /**
   * 分组时把这一层的条目按类型归段；平铺时不算，段序与段内顺序见 `utils/group-entries`。
   * 段落归并在折叠状态之前算：默认只展开第一段、打开一组收其它，都按这一份渲染顺序认。
   */
  const sections = useMemo(
    () => (grouped ? groupCollectionEntries(entries) : []),
    [entries, grouped],
  );

  /** 段键按渲染顺序排：与下面 `orderSections` 的先后同一口径，折叠口径才认得出「第一组」 */
  const groupKeys = useMemo<string[]>(() => {
    if (!grouped) {
      return EMPTY_GROUP_KEYS;
    }

    const entryKeys = sections.map((section) => section.key);

    if (folders.length === 0) {
      return entryKeys;
    }

    return groupOrder === 'entries-first'
      ? [...entryKeys, FOLDER_SECTION_KEY]
      : [FOLDER_SECTION_KEY, ...entryKeys];
  }, [folders.length, groupOrder, grouped, sections]);

  /**
   * 收起集合要清的段键全集：页面给的是条目段（这一页的数据里还会出现哪些类型），
   * 「文件夹」段是网格自己的结构段，由这里补上——页面不必记着还有这一段。
   * 页面给空数组（数据还没到）时这里也不补：只补出 `folder` 会把刚存下的段键当成「已经没有」清掉。
   */
  const collapseUniverse = useMemo<string[] | undefined>(
    () =>
      groupKeyUniverse === undefined || groupKeyUniverse.length === 0
        ? undefined
        : [FOLDER_SECTION_KEY, ...groupKeyUniverse],
    [groupKeyUniverse],
  );

  /**
   * 分组收起状态：传了 `collapseStorageKey` 就按页存进 localStorage（刷新后保持，同页网格与表格共用一份），
   * 不传只在会话内留着；下钻换层不清空——同一个类型段在每一层都保持同一档，
   * 免得每进一个分类就重新展开一遍。初始展开与「只留一组」按页面给的入参走，不传就是全展开、各段独立。
   */
  const {
    collapseAll,
    collapsedGroups,
    expandAll,
    openState,
    toggleGroup,
  } = useGroupCollapse<string>({
    accordion: groupAccordion,
    defaultOpen: groupDefaultOpen,
    keys: groupKeys,
    storageKey: collapseStorageKey,
    universeKeys: collapseUniverse,
  });

  /**
   * 折叠读数与命令交给页面（标题栏那枚「全部展开」）：状态仍住在这里，
   * 页面按 `openState` 算勾选 / 半选，按 `expandAll` / `collapseAll` 摊平 / 收齐。
   * 只在真的变了时才回调，页面的再渲染不会反过来把这里推一圈。
   */
  useEffect(() => {
    onGroupCollapseChange?.({
      collapseAll,
      expandAll,
      groupCount: groupKeys.length,
      openState,
    });
  }, [collapseAll, expandAll, groupKeys.length, onGroupCollapseChange, openState]);

  const renderFolderTile = (folder: CollectionFolder) => (
    <GridTile
      ariaLabel={`打开文件夹 ${folder.label}`}
      key={folder.key}
      label={folder.label}
      media={
        <IconFolderFilled
          aria-hidden="true"
          className={styles.folderIcon}
          size={FOLDER_ICON_SIZE}
          stroke={1.2}
          viewBox={FOLDER_ICON_VIEWBOX}
        />
      }
      meta={`${folder.count} ${countUnit}`}
      metaTone="accent"
      onOpen={() => onOpenFolder(folder.key)}
    />
  );

  /**
   * 一个条目瓦片：操作条与文件页瓦片同一条、同一个角（底片走公共 `TileActionBar`，
   * 里面那几颗走与表格行、看板行同一份 `NoteRowActions`）。
   * 分组时段头已经写着类型，末行徽标由这里收起，不在每个瓦片里重复一遍。
   */
  const renderEntryTile = (entry: CollectionEntry) => (
    <GridTile
      actions={
        entry.airdrop === undefined &&
        entry.shelf === undefined &&
        entry.copy === undefined ? undefined : (
          <TileActionBar className={styles.entryAction}>
            <NoteRowActions
              airdrop={entry.airdrop}
              copyLabel={entry.copy?.label}
              iconSize={ACTION_ICON_SIZE}
              onToggleShelf={entry.shelf?.onToggle}
              relativePath={entry.copy?.text}
              shelved={entry.shelf?.shelved}
              tipDark
            />
          </TileActionBar>
        )
      }
      ariaLabel={`打开 ${entry.title}`}
      containerProps={
        entry.contentAnchor === undefined
          ? undefined
          : { 'data-content-anchor': entry.contentAnchor }
      }
      key={entry.key}
      label={entry.title}
      media={
        entry.icon ?? (
          <IconFileText
            aria-hidden="true"
            className={styles.entryIcon}
            size={ENTRY_ICON_SIZE}
            stroke={1.2}
          />
        )
      }
      mediaBox={entry.mediaBox}
      meta={entry.meta}
      onOpen={() => onOpenEntry(entry.key)}
      tag={grouped && (entry.group?.hideTag ?? true) ? undefined : entry.tag}
    />
  );

  /**
   * 首屏还没有任何瓦片：按容器列数铺「一行零两块」骨架（与文件页同一档）；
   * 有旧内容时改由下面的遮罩压住（判据见 `docs/loading-states.md`）。
   */
  const skeletonTiles =
    loading && isEmpty
      ? Array.from({ length: skeletonCount }, (_, tile) => (
          <Skeleton height={112} key={tile} />
        ))
      : null;

  /**
   * 分组时的段序：默认「文件夹」段在最上、条目段在它下面；页面要条目在前（`entries-first`）时反过来。
   * 段内顺序沿用页面已经排好的顺序，这里只切段与拼段。
   */
  const folderSection: TileSection | null =
    folders.length === 0
      ? null
      : {
          content: (
            <GroupTiles
              count={folders.length}
              gridClassName={styles.tileGrid}
              unit={countUnit}
            >
              {folders.map(renderFolderTile)}
            </GroupTiles>
          ),
          count: folders.length,
          key: FOLDER_SECTION_KEY,
          label: FOLDER_SECTION_LABEL,
        };
  const entrySections: TileSection[] = sections.map((section) => ({
    content: (
      <GroupTiles
        count={section.entries.length}
        gridClassName={styles.tileGrid}
        unit={countUnit}
      >
        {section.entries.map(renderEntryTile)}
      </GroupTiles>
    ),
    count: section.entries.length,
    key: section.key,
    label: section.label,
    labelInteractive: section.labelInteractive,
  }));
  const groupItems = grouped
    ? orderSections(folderSection, entrySections, groupOrder)
    : [];

  /** 平铺时的瓦片先后：与分组段序同一口径——`entries-first` 的页面笔记在前、文件夹垫底 */
  const flatTiles = (): ReactNode[] =>
    groupOrder === 'entries-first'
      ? [...entries.map(renderEntryTile), ...folders.map(renderFolderTile)]
      : [...folders.map(renderFolderTile), ...entries.map(renderEntryTile)];

  return (
    <CollectionShell trail={trail}>
      <div className={styles.frame}>
        <ScrollArea
          className={styles.scroll}
          scrollbarSize={6}
          scrollbars="y"
          /* 三边按凹槽内边距给，右侧再叠一道窄轨：滚动条落在凹槽外面，瓦片右侧与左侧一样宽 */
          styles={{
            viewport: {
              paddingBottom: 'var(--well-pad)',
              paddingInlineEnd: 'calc(var(--app-scroll-rail) + var(--well-pad))',
              paddingInlineStart: 'var(--well-pad)',
              paddingTop: 'var(--well-pad)',
            },
          }}
          type="auto"
          viewportRef={viewportRef}
        >
          <div
            className={cx(styles.grid, grouped && styles.grouped)}
            ref={gridRef}
            style={gridStyle}
          >
            {grouped ? (
              <>
                <GroupSections
                  collapsedGroups={collapsedGroups}
                  groups={groupItems}
                  onToggleGroup={toggleGroup}
                />
                {skeletonTiles === null ? null : (
                  <div className={styles.tileGrid}>{skeletonTiles}</div>
                )}
              </>
            ) : (
              <div className={styles.tileGrid}>
                {flatTiles()}
                {skeletonTiles}
              </div>
            )}

            {isEmpty && !loading ? (
              <FreeEmpty
                className={styles.empty}
                description={empty.description}
                message={empty.message}
              />
            ) : null}
          </div>
        </ScrollArea>

        <LoadingMask visible={loading && !isEmpty} />
      </div>
    </CollectionShell>
  );
};

export default CollectionGrid;
