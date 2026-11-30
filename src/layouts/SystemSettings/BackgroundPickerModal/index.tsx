/**
 * 网站背景选择弹窗：路径面包屑 + 目录内容的网格（沿用文件页那一套瓦片）。
 *
 * 只保留两条操作：「选择本地目录」与「收藏」（收藏面板与文件页共用同一份收藏存储，
 * 在文件页收藏的目录在这里也能直达）；点一张图片即设为网站背景并收窗。
 * 内容固定按网格排，不跟文件页的表格视图 / 分组开关走——这里只挑一张图，
 * 不需要那套浏览开关。
 */

import { useMemo, useState } from 'react';
import { Center, Loader, Stack, Text } from '@mantine/core';
import {
  IconBookmark,
  IconBookmarkFilled,
  IconFolderOpen,
} from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreeModal from '@/components/modals/FreeModal';
import { notify } from '@/utils/notify';

import DirBreadcrumb from '@/pages/Files/DirBreadcrumb';
import FavoritesPanel from '@/pages/Files/FilesActions/FavoritesPanel';
import FileTile from '@/pages/Files/FileTile';
import FolderTile from '@/pages/Files/FolderTile';
import { useFavorites } from '@/pages/Files/hooks/useFavorites';
import type { FileEntry, FolderEntry } from '@/pages/Files/types';
import { parentDirOf } from '@/pages/Files/utils/files';

import { usePickerDir } from './hooks/usePickerDir';
import type { BackgroundPickerModalProps } from './types';

import styles from './index.scss';

/** 与弹窗 header 那排图标同档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** 还没进任何目录时的空列表：模块级常量，别在 render 里现造 */
const NO_FILES: FileEntry[] = [];
const NO_FOLDERS: FolderEntry[] = [];

const BackgroundPickerModal = ({
  onChange,
  onClose,
  opened,
  value,
}: BackgroundPickerModalProps) => {
  const { dir, error, listing, loading, openDir, pickDir, picking } =
    usePickerDir(opened, value === null ? null : parentDirOf(value));
  const {
    favorites,
    isFavorite,
    moveFavorite,
    removeFavorite,
    toggleFavorite,
    togglePinnedFavorite,
  } = useFavorites();
  const [favoritesOpened, setFavoritesOpened] = useState(false);

  const currentDir = listing?.path ?? dir;
  /** 只把图片挑出来做瓦片：点别的类型没有可做的事，不如不列 */
  const images = useMemo(
    () =>
      listing === null
        ? NO_FILES
        : listing.files.filter((file) => file.category === 'image'),
    [listing],
  );
  /**
   * 文件夹只留递归扫到过图片的：这里只挑一张图，纯文档 / 空目录进去也没有可选的图，
   * 不列出来省得逐层翻空。`categories` 是后端按扫描预算递归汇总的分类；预算内没扫到
   * 图片的目录会被隐藏，深层图片可能要靠面包屑进已露出的目录再翻。
   */
  const folders = useMemo(
    () =>
      listing === null
        ? NO_FOLDERS
        : listing.folders.filter((folder) =>
            folder.categories.includes('image'),
          ),
    [listing],
  );
  const isEmpty = listing !== null && folders.length === 0 && images.length === 0;

  /** 选中一张图：落到设置里、给一句提示，然后收窗（不留在原地继续翻） */
  const selectImage = (path: string) => {
    onChange(path);
    notify({ message: '已设为网站背景（仅适用于暗色主题）' });
    onClose();
  };

  return (
    <FreeModal
      headerActions={
        <>
          <FreeIconAction
            disabled={loading || picking}
            label={picking ? '正在打开目录选择框' : '选择本地目录'}
            loading={picking}
            onClick={pickDir}
          >
            <IconFolderOpen size={ICON_SIZE} stroke={ICON_STROKE} />
          </FreeIconAction>

          <IconPopoverButton
            active={listing !== null && isFavorite(listing.path)}
            disabled={listing === null}
            hint={
              listing !== null && isFavorite(listing.path)
                ? '取消收藏当前目录'
                : '收藏当前目录'
            }
            icon={
              listing !== null && isFavorite(listing.path) ? (
                <IconBookmarkFilled size={ICON_SIZE} stroke={ICON_STROKE} />
              ) : (
                <IconBookmark size={ICON_SIZE} stroke={ICON_STROKE} />
              )
            }
            label="收藏目录"
            onChange={setFavoritesOpened}
            opened={favoritesOpened}
          >
            <FavoritesPanel
              disabled={listing === null}
              favorites={favorites}
              isFavorite={listing !== null && isFavorite(listing.path)}
              onClose={() => setFavoritesOpened(false)}
              onMove={moveFavorite}
              onOpen={openDir}
              onRemove={removeFavorite}
              onToggleFavorite={() => {
                if (listing !== null) {
                  toggleFavorite({ name: listing.name, path: listing.path });
                }
              }}
              onTogglePinned={togglePinnedFavorite}
            />
          </IconPopoverButton>
        </>
      }
      height="auto"
      onClose={onClose}
      opened={opened}
      size="min(820px, 92vw)"
      title="网站背景"
    >
      <Stack gap="sm">
        <div className={styles.pathRow}>
          <div className={styles.breadcrumb}>
            <DirBreadcrumb currentDir={currentDir} onNavigate={openDir} />
          </div>
          <Text c="dimmed" size="xs">
            点一张图片即设为背景
          </Text>
        </div>

        {error === null ? null : (
          <Text c="red" size="xs">
            {error}
          </Text>
        )}

        {loading ? (
          <Center h={160}>
            <Loader size="sm" />
          </Center>
        ) : null}

        {isEmpty ? (
          <Text c="dimmed" size="xs">
            这个目录里没有图片或子文件夹
          </Text>
        ) : null}

        {listing === null ? null : (
          <div className={styles.grid}>
            {folders.map((folder) => (
              <FolderTile
                folder={folder}
                key={folder.path}
                metaCount={folder.imageCount}
                onOpen={openDir}
                veilOpacity={100}
              />
            ))}
            {images.map((file) => (
              <FileTile
                file={file}
                hideActions
                key={file.path}
                onOpen={() => selectImage(file.path)}
                pending={file.path === value}
                veilOpacity={100}
              />
            ))}
          </div>
        )}
      </Stack>
    </FreeModal>
  );
};

export default BackgroundPickerModal;
