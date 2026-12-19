/**
 * 集合网格：顶部路径条 + 可下钻的文件夹 / 条目瓦片网格，各笔记页（方案 / 学习笔记 / 英语笔记 /
 * 知识库 / 公考）共用这一份浏览形态，观感与文件页网格同一档（凹槽底、12px 等距留白、16:10 图源位）。
 *
 * 组件只排「这一层有什么」：文件夹与条目由页面按自己的数据算好（含计数与展示文案），
 * 下钻状态归 `hooks/useCollectionTrail`；这里不判断分类归属，也不碰业务数据。
 */

import { useRef } from 'react';
import { ScrollArea, Skeleton } from '@mantine/core';
import { IconFileText, IconFolderFilled, IconHome } from '@tabler/icons-react';

import NoteRowActions from '@/components/buttons/NoteRowActions';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import LoadingMask from '@/components/feedback/LoadingMask';
import GridTile from '@/components/panels/GridTile';
import PathTrail from '@/components/panels/PathTrail';
import TileActionBar from '@/components/panels/TileActionBar';
import { useSkeletonTileCount } from '@/hooks/useSkeletonTileCount';

import type { CollectionGridProps } from './types';

import styles from './index.scss';

/** 文件夹图标按 16:10 图源位铺满时的基准边长（与文件页文件夹瓦片同一档） */
const FOLDER_ICON_SIZE = 96;

/** 裁掉图标自带的上下留白，让文件夹在图源盒里画满（与文件页同一份取景） */
const FOLDER_ICON_VIEWBOX = '1.8 2.8 20.4 17.4';

/** 文档图标的边长：比文件夹图标小一档，看起来像一张纸而不是一块色块 */
const ENTRY_ICON_SIZE = 72;

/** 操作条里的图标尺寸：与文件页瓦片操作条同一档 */
const ACTION_ICON_SIZE = 16;

const CollectionGrid = ({
  countUnit,
  empty,
  entries,
  folders,
  loading = false,
  onOpenEntry,
  onOpenFolder,
  trail,
  viewportRef,
}: CollectionGridProps) => {
  /** 这一层既没有文件夹也没有条目：给出空态，而不是一片空白的凹槽 */
  const isEmpty = folders.length === 0 && entries.length === 0;
  /** 网格容器：骨架按它的宽度折算块数（两行零两块），不铺满一屏 */
  const gridRef = useRef<HTMLDivElement>(null);
  const skeletonCount = useSkeletonTileCount({ targetRef: gridRef });

  return (
    <div className={styles.area}>
      <PathTrail
        ariaLabel="当前分类路径"
        items={trail.map((item, index) => ({
          /* 根统一用「家」：与文件页面包屑的根同一颗，别处不再换「全部文件夹」这类图标 */
          icon:
            index === 0 ? <IconHome aria-hidden="true" size={14} /> : undefined,
          key: item.key,
          label: item.label,
          onClick: item.onClick,
        }))}
      />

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
          <div className={styles.grid} ref={gridRef}>
            {folders.map((folder) => (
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
            ))}
            {entries.map((entry) => (
              <GridTile
                actions={
                  /*
                   * 与文件页瓦片同一条操作条、同一个角：底片走公共 TileActionBar，
                   * 里面那几颗（程序坞 / 复制）走与表格行、看板行同一份 NoteRowActions
                   */
                  entry.dock === undefined && entry.copy === undefined ? undefined : (
                    <TileActionBar className={styles.entryAction}>
                      <NoteRowActions
                        copyLabel={entry.copy?.label}
                        docked={entry.dock?.docked}
                        iconSize={ACTION_ICON_SIZE}
                        onToggleDock={entry.dock?.onToggle}
                        relativePath={entry.copy?.text}
                        tipDark
                      />
                    </TileActionBar>
                  )
                }
                ariaLabel={`打开 ${entry.title}`}
                key={entry.key}
                label={entry.title}
                media={
                  <IconFileText
                    aria-hidden="true"
                    className={styles.entryIcon}
                    size={ENTRY_ICON_SIZE}
                    stroke={1.2}
                  />
                }
                meta={entry.meta}
                onOpen={() => onOpenEntry(entry.key)}
                tag={entry.tag}
              />
            ))}
            {/*
             * 首屏还没有任何瓦片：按容器列数铺「两行零两块」骨架（与文件页同一档）；
             * 有旧内容时改由下面的遮罩压住（判据见 `docs/loading-states.md`）。
             */}
            {loading && isEmpty
              ? Array.from({ length: skeletonCount }, (_, tile) => (
                  <Skeleton height={112} key={tile} />
                ))
              : null}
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
    </div>
  );
};

export default CollectionGrid;
