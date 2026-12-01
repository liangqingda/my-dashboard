/**
 * 相册页：把「照片」App 图库里的全部照片与视频排成网格。
 *
 * 形态固定为网格（没有表格模式）；标题栏只有「设置」一颗按钮，刷新与全屏由
 * `MenuContentLayout` 内置。分组方式（平铺 / 类型 / 年 / 月）与瓦片宽度、悬浮玻璃透明度、
 * 预览默认整屏都记在页面设置里；数据只读，不做删除、拖拽、收坞这些文件页动作。
 * 图库受系统隐私保护，没授权时页面画授权指引（`AlbumStates`）。
 */

import { useCallback, useEffect, useMemo } from 'react';
import { Text } from '@mantine/core';

import MenuContentLayout from '@/layouts/MenuContentLayout';
import { onPageRefresh } from '@/utils/page-refresh';

import AlbumActions from './AlbumActions';
import AlbumDownloadPrompt from './AlbumDownloadPrompt';
import AlbumGrid from './AlbumGrid';
import AlbumPreviewLayers from './AlbumPreviewLayers';
import AlbumStates from './AlbumStates';
import { useAlbumCollapse } from './hooks/useAlbumCollapse';
import { useAlbumMedia } from './hooks/useAlbumMedia';
import { useAlbumPreview } from './hooks/useAlbumPreview';
import { useAlbumSettings } from './hooks/useAlbumSettings';
import type { AlbumItem } from './types';
import { groupAlbumItems } from './utils/album-groups';

import styles from './index.scss';

/** 稳定的空数组：取数未完成时不给每次渲染换新引用 */
const NO_ITEMS: AlbumItem[] = [];

const Album = () => {
  const settings = useAlbumSettings();
  const { error, listing, loading, permission, permissionApp, refresh, reload } =
    useAlbumMedia();
  const items = listing?.items ?? NO_ITEMS;

  /** 分组：分组方式变了才重切，平铺时整份就是一整段 */
  const groups = useMemo(
    () => groupAlbumItems(items, settings.groupMode),
    [items, settings.groupMode],
  );

  const { collapsed, toggle } = useAlbumCollapse();
  const preview = useAlbumPreview(items);

  /** 标题栏的「刷新当前页面」：静默重读，完成后由按钮统一提示 */
  useEffect(() => onPageRefresh(reload), [reload]);

  const counts = useMemo(() => {
    const imageCount = items.filter((item) => item.kind === 'image').length;

    return { imageCount, videoCount: items.length - imageCount };
  }, [items]);

  const stats = listing
    ? [
        { label: '照片', value: `${counts.imageCount} 张` },
        { label: '视频', value: `${counts.videoCount} 个` },
      ]
    : undefined;

  /** 读完了、没报错、也确实没有条目：画空态而不是空白 */
  const empty = listing !== null && !loading && error === null && items.length === 0;

  const handleOpen = useCallback(
    (item: AlbumItem) => preview.open(item),
    [preview],
  );

  return (
    <MenuContentLayout
      actions={<AlbumActions settings={settings} />}
      fill
      stats={stats}
      title="相册"
    >
      <div className={styles.body}>
        <AlbumStates
          empty={empty}
          error={error}
          loading={loading}
          onRetry={refresh}
          permission={permission}
          permissionApp={permissionApp}
          tileWidth={settings.tileWidth}
        />

        {error === null && items.length > 0 ? (
          <AlbumGrid
            collapsed={collapsed}
            groupMode={settings.groupMode}
            groups={groups}
            onOpen={handleOpen}
            onToggleGroup={toggle}
            tileWidth={settings.tileWidth}
            veilOpacity={settings.veilOpacity}
          />
        ) : null}

        {listing?.truncated === true ? (
          <Text className={styles.truncated}>
            图库条目太多，只显示最近的前 {items.length} 条。
          </Text>
        ) : null}
      </div>

      <AlbumDownloadPrompt
        error={preview.exportError}
        exporting={preview.exporting}
        itemName={preview.prompt?.name ?? ''}
        onCancel={preview.cancelDownload}
        onDownload={preview.download}
        opened={preview.prompt !== null}
      />

      <AlbumPreviewLayers
        activeImageId={preview.activeImageId}
        activeVideoId={preview.activeVideoId}
        closeImage={preview.closeImage}
        closeVideo={preview.closeVideo}
        imageFullscreen={settings.imageFullscreen}
        imageItems={preview.imageItems}
        imageTick={preview.imageTick}
        selectImage={preview.selectImage}
        selectVideo={preview.selectVideo}
        videoFullscreen={settings.videoFullscreen}
        videoItems={preview.videoItems}
        videoTick={preview.videoTick}
      />
    </MenuContentLayout>
  );
};

export default Album;
