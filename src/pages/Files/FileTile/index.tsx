import { memo, useRef, useState } from 'react';
import { Tooltip } from '@mantine/core';
import { useInViewport } from '@mantine/hooks';
import { IconCloudDownload } from '@tabler/icons-react';

import TileVeil from '@/components/feedback/TileVeil';
import GridTile from '@/components/panels/GridTile';
import TileMetaDivider from '@/components/panels/TileMetaDivider';
import { useHoverIntent } from '@/hooks/useHoverIntent';
import { useThumbImage } from '@/hooks/useThumbImage';
import { cx } from '@/utils/cx';
import { formatBytes, formatDuration } from '@/utils/format';
import { fileThumbUrl, videoAppIconUrl } from '@/utils/media-urls';
import { DEFAULT_THUMB_SIZE } from '@/utils/thumb-size';

import EntryTileActions from '../EntryTileActions';
import { CATEGORY_ICONS, FILE_CATEGORY_LABELS } from '../constants';
import { writeDragPayload } from '../utils/drag-image';
import { tileIconSize } from '../utils/tile-metrics';
import { prefetchVideoHead } from '../utils/video-prefetch';

import type { FileTileProps } from './types';

import styles from './index.scss';

/**
 * 网格里的一条文件：图源居上居中，文件名与体积纵向排在下方并居中，可被拖拽移动。
 * 瓦片外壳（图源盒比例、名称两行、hover 放大、玻璃层与操作组显隐、拖拽态）走公共 `GridTile`，
 * 这里只决定图源摆什么、名称下那一行写什么。
 * 默认图源跟 Finder 一个观感：图片摆缩略图、视频摆中间一帧；图片摆的是缩略图时，
 * 体积旁补一枚分类图标（与表格模式同一枚），缩略图不说明它是图片类型；
 * 封面按设置面板的「视频封面」「图片封面」走：视频可摆视频帧、所选播放器的图标，
 * 或默认的视频图标；图片可摆缩略图或默认的图片图标（摆分类图标时不请求缩略图）。
 * 只摆分类图标时图源位收成与图标等大的方盒（不占 16:10 画面高盒），省下的纵向空间让文件名多排行；
 * 体积这一行是「体积 →（视频有值时）一道竖线 + 时长 → iCloud 下载徽标 / 图片分类徽标」，
 * 时长由调用方整层问好再传 `durationSeconds`（瓦片自己不请求），`null` 时整段不画。
 * 「用外部播放器打开」那颗按钮归 `EntryTileActions`，不挂在体积旁。取不到图源回落分类图标。
 * hover 时右上角浮出重命名 / 删除按钮（图片另有一颗「设为桌面墙纸」，图片 / 视频另有
 * 「加入程序坞」，另有一颗「加入 / 移出待拖拽区」），同时盖一层暗色遮罩：缩略图与视频帧都偏亮，
 * 不压一层按钮和文字都看不清。遮罩盖住图源、文字与按钮浮在它上面。
 * 视频 / 图片 / Markdown（调用方传了 `onOpen`）整块可点，交给对应的预览弹窗；
 * 文本类文件（传了 `onOpenInEditor`）整块可点，交给 VSCode，hover 时补一句「点击通过 VSCode 打开」；
 * 其余文件仍只是展示。
 * 名称最多两行（摆分类小图标时四行），超出做尾部省略：瓦片宽度会在静止状态下变（设置面板调），
 * 尾部省略按当下宽度现量；hover 时给全量。
 * 指针停到视频瓦片上时先悄悄预取文件头，点开时首帧不必再等一次往返。
 * 缩略图请求按 `@/hooks/useThumbImage` 的限流排队（同时最多 2 条在途，且只排进了视口的瓦片），
 * 把其余连接留给视频这类大文件请求，别让一屏瓦片把本机接口的队列占满。
 */
/** 图源盒三档的取舍：分类图标 → 随图标；播放器图标 → 方盒；缩略图 / 视频帧 → 16:10 */
const pickMediaBox = (
  showsCategoryIcon: boolean,
  usesAppIcon: boolean,
): 'compact' | 'square' | 'fill' => {
  if (showsCategoryIcon) {
    return 'compact';
  }

  return usesAppIcon ? 'square' : 'fill';
};

const FileTile = memo(
  ({
    docked = false,
    dragging = false,
    durationSeconds = null,
    file,
    hideActions = false,
    imageThumbStyle = 'thumb',
    onDragEnd,
    onDragStartEntry,
    onEdit,
    onMinimizeToDock,
    onOpen,
    onOpenExternal,
    onOpenInEditor,
    onRemoveFromDock,
    onRequestDelete,
    onSetSiteBackground,
    onSetWallpaper,
    onTogglePending,
    pending = false,
    thumbSize = DEFAULT_THUMB_SIZE,
    tipOff = false,
    videoApp,
    videoThumbStyle = 'frame',
  }: FileTileProps) => {
    const Icon = CATEGORY_ICONS[file.category];
    /** 媒体（视频 / 图片）图标单独上蓝，和文档类区分开 */
    const isMedia = file.category === 'video' || file.category === 'image';
    const isVideo = file.category === 'video';
    /** 视频封面选了播放器图标：大图位摆所选应用 / 默认播放器的图标 */
    const usesAppIcon = isVideo && videoThumbStyle === 'app-icon';
    /**
     * 封面选了「默认」：大图位摆分类图标、不请求缩略图；图片摆分类图标后不必再补类型徽标。
     * 「用外部播放器打开」那颗按钮不在这里，归 `EntryTileActions` 的操作组。
     */
    const usesCategoryIcon =
      (isVideo && videoThumbStyle === 'icon') ||
      (file.category === 'image' && imageThumbStyle === 'icon');
    /** 图源加载失败（转码不出来 / 播放器没图标）后改回分类图标，不再重试 */
    const [thumbFailed, setThumbFailed] = useState(false);
    /**
     * 文本类文件整块可点＝交给 VSCode；提示只在指针停上来时挂（列表里几百片瓦片，
     * 常驻 Tooltip 等于常驻几百套定位实例，见 `useHoverIntent`）。
     */
    const [editorTipVisible, editorTipHandlers] = useHoverIntent();
    const tileRef = useRef<HTMLButtonElement | null>(null);
    const opensInEditor = onOpenInEditor !== undefined;
    const openHandler = onOpenInEditor ?? onOpen;
    /** 图源随设置变化：封面换档当场换图；摆分类图标时整段不挂图源 */
    let thumbSrc: string | null = null;

    /*
     * iCloud 占位文件字节还在云端：缩略图接口拉不下来，瓦片不挂图源，
     * 直接摆分类图标 + 下载徽标，点开预览时由后端触发下载。
     */
    const { cloudPlaceholder } = file;

    if (isMedia && !thumbFailed && !cloudPlaceholder && !usesCategoryIcon) {
      thumbSrc = usesAppIcon
        ? videoAppIconUrl(videoApp)
        : fileThumbUrl(file.path, thumbSize);
    }

    /** 大图位摆分类图标：图源盒收成与图标等大的方盒，不占 16:10 的画面位，垂直空间让给文件名 */
    const showsCategoryIcon = thumbSrc === null;
    /** 图源盒档：只摆分类图标时盒随图标（名称放四行）；播放器图标走 96 方盒；其余铺 16:10 */
    const mediaBox = pickMediaBox(showsCategoryIcon, usesAppIcon);

    /**
     * 图源走限流闸门：拿到槽位才真正发请求。缩略图是后端现转的（视频近一秒），
     * 十几片瓦片一起发会把 6 条连接占满，这时点开视频就得排队。
     * 只有进了视口的瓦片才去排队——网格不虚拟滚动，离屏瓦片不少，让它们先占住两格
     * 就没瓦片可轮转了（`<img loading="lazy">` 还会让那些瓦片一直不落地、槽位一直不放）。
     */
    const { inViewport, ref: thumbRef } = useInViewport<HTMLImageElement>();
    const {
      onError: thumbOnError,
      onLoad: thumbOnLoad,
      src: thumbImageSrc,
    } = useThumbImage({
      enabled: inViewport,
      onFail: () => setThumbFailed(true),
      url: thumbSrc,
    });

    /**
     * 图片瓦片摆的是缩略图：体积旁补一枚图片图标，与表格模式同一枚分类图标。
     * 缩略图取不到时主图标本身就是它，不必再来一枚。
     */
    const showsImageBadge = file.category === 'image' && thumbSrc !== null;

    /**
     * 视频时长文案：只有视频有，读不到（null）就是 null，体积旁整段不画——
     * 不留一条两边空着的竖线。`1:58:20` 这类格式由 `formatDuration` 统一排。
     */
    const durationLabel =
      isVideo && durationSeconds !== null && durationSeconds > 0
        ? formatDuration(durationSeconds)
        : null;

    /** 可点瓦片的按钮语义：交给 VSCode 与交给预览两种说法 */
    const openAriaLabel = opensInEditor
      ? `用 VSCode 打开 ${file.name}`
      : `预览${FILE_CATEGORY_LABELS[file.category]} ${file.name}`;

    return (
      <>
        <GridTile
          actions={
            <EntryTileActions
              docked={docked}
              entry={file}
              externalApp={videoApp}
              onEdit={onEdit}
              onMinimizeToDock={onMinimizeToDock}
              onOpenExternal={
                onOpenExternal ? () => onOpenExternal(file.path) : undefined
              }
              onRemoveFromDock={onRemoveFromDock}
              onRequestDelete={() => onRequestDelete?.()}
              onSetSiteBackground={onSetSiteBackground}
              onSetWallpaper={onSetWallpaper}
              onTogglePending={onTogglePending}
              onlyPending={hideActions}
              pending={pending}
            />
          }
          ariaLabel={openAriaLabel}
          buttonProps={opensInEditor ? editorTipHandlers : undefined}
          buttonRef={tileRef}
          containerProps={{
            'data-content-anchor': file.path,
            'data-entry-path': file.path,
            draggable: true,
            onDragEnd,
            onDragStart: (event) => {
              writeDragPayload(event.dataTransfer, [file.path]);
              onDragStartEntry?.();
            },
            onMouseEnter: () => {
              if (file.category === 'video') {
                prefetchVideoHead(file.path);
              }
            },
          }}
          label={file.name}
          labelLines={showsCategoryIcon ? 4 : 2}
          media={
            showsCategoryIcon ? (
              <Icon
                aria-hidden="true"
                className={cx(styles.icon, isMedia && styles.iconMedia)}
                size={tileIconSize()}
                stroke={1.2}
              />
            ) : (
              <img
                alt=""
                className={cx(styles.thumb, usesAppIcon && styles.appIcon)}
                decoding="async"
                draggable={false}
                onError={thumbOnError}
                onLoad={thumbOnLoad}
                ref={thumbRef}
                src={thumbImageSrc}
              />
            )
          }
          mediaBox={mediaBox}
          meta={
            <>
              {formatBytes(file.size)}
              {durationLabel === null ? null : (
                <>
                  <TileMetaDivider />
                  <span>{durationLabel}</span>
                </>
              )}
              {cloudPlaceholder ? (
                <Tooltip label="iCloud 云端文件，预览时下载到本机" withArrow>
                  <IconCloudDownload
                    aria-hidden="true"
                    className={styles.cloudBadge}
                    size={18}
                    stroke={1.4}
                  />
                </Tooltip>
              ) : null}
              {showsImageBadge ? (
                <Icon
                  aria-hidden="true"
                  className={styles.imageBadge}
                  size={18}
                  stroke={1.2}
                />
              ) : null}
            </>
          }
          onOpen={openHandler}
          overlay={<TileVeil />}
          state={{ dragging, pending }}
          tipOff={tipOff}
        />

        {opensInEditor && editorTipVisible ? (
          <Tooltip
            label="点击通过 VSCode 打开"
            opened
            position="bottom"
            target={tileRef}
            withArrow
          />
        ) : null}
      </>
    );
  },
);

export default FileTile;
