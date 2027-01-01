/**
 * 表格名称单元格：类型图标 + 名称；文件夹整块可点进入下一层，应用名称可点交给系统打开，
 * 视频 / 图片 / Markdown 名称可点打开对应的预览弹窗，文本类文件可点交给 VSCode，
 * 其余文件只展示文字。
 * 打开去处与行级点击共用 `utils/entry-open` 那一份判定，两边各写一遍必然漂；
 * 整行热区由 `FilesTable` 的行承担，这里只负责名称这一块的标签与进度态。
 * 图标回落口径与网格瓦片一致：应用走真实图标，取不到时回落通用图标。
 */

import type { MouseEvent } from 'react';
import { useRef } from 'react';
import { Loader, Tooltip, UnstyledButton } from '@mantine/core';
import { IconCloudDownload, IconFolderFilled } from '@tabler/icons-react';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { useHoverIntent } from '@/hooks/useHoverIntent';
import { cx } from '@/utils/cx';

import AppIcon from '../AppIcon';
import { CATEGORY_ICONS, FILE_CATEGORY_LABELS } from '../constants';
import { entryOf } from '../utils/entries-view';
import { rowOpenAction } from '../utils/entry-open';

import type { TableNameCellProps } from './types';

import styles from './index.scss';

const TableNameCell = ({
  launchingApp,
  listLoading,
  loadingFolder,
  onOpenApp,
  onOpenFolder,
  onOpenImage,
  onOpenInEditor,
  onOpenMarkdown,
  onOpenVideo,
  row,
  tipsOff,
}: TableNameCellProps) => {
  /** 文本类文件的 hover 提示只在被指到时挂，表格几百行不各常驻一套 Tooltip */
  const [editorTipVisible, editorTipHandlers] = useHoverIntent();
  const nameRef = useRef<HTMLButtonElement | null>(null);
  /** 这一条点下去做什么：与行级点击同一份判定，没有打开去处的文件是 `undefined` */
  const open = rowOpenAction(row, {
    onOpenApp,
    onOpenFolder,
    onOpenImage,
    onOpenInEditor,
    onOpenMarkdown,
    onOpenVideo,
  });

  /** 名称前的类型图标：应用走真实图标 + 通用图标回落，其余按分类换图标 */
  const renderIcon = () => {
    if (row.kind === 'app') {
      return <AppIcon app={row.app} className={styles.icon} size={16} />;
    }

    if (row.kind === 'folder') {
      return (
        <IconFolderFilled
          aria-hidden="true"
          className={cx(styles.icon, styles.folderIcon)}
          size={16}
          stroke={1.6}
        />
      );
    }

    const FileIcon = CATEGORY_ICONS[row.file.category];

    return (
      <FileIcon
        aria-hidden="true"
        className={cx(
          styles.icon,
          (row.file.category === 'video' || row.file.category === 'image') &&
            styles.mediaIcon,
        )}
        size={16}
        stroke={1.6}
      />
    );
  };

  const entry = entryOf(row);
  const cloudPlaceholder = row.kind === 'file' && row.file.cloudPlaceholder;
  const content = (
    <>
      {renderIcon()}
      <FreeTruncatedText
        className={styles.name}
        disabled={tipsOff}
        ellipsis="middle"
        lines={2}
        text={entry.name}
      />
      {cloudPlaceholder ? (
        <IconCloudDownload
          aria-label="iCloud 云端文件，预览时下载到本机"
          className={styles.cloudIcon}
          size={15}
          stroke={1.6}
        />
      ) : null}
    </>
  );

  /** 名称本身的点击：拦掉冒泡，整行那份 `onClick` 不再重复打开一遍 */
  const handleNameClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    open?.();
  };

  /** 没有打开去处（压缩包、PDF 这类）：只展示文字，没有可点热区 */
  if (open === undefined) {
    return (
      <div className={styles.nameCell} data-shelf-source="true">
        {content}
      </div>
    );
  }

  if (row.kind === 'folder') {
    const opening = listLoading && loadingFolder === row.folder.path;

    return (
      <UnstyledButton
        aria-label={`打开文件夹 ${row.folder.name}`}
        className={styles.nameButton}
        data-shelf-source="true"
        disabled={opening}
        onClick={handleNameClick}
        type="button"
      >
        {content}
        {opening ? <Loader className={styles.openingSpinner} size={11} /> : null}
      </UnstyledButton>
    );
  }

  if (row.kind === 'app') {
    return (
      <UnstyledButton
        aria-label={`打开 ${row.app.name}`}
        className={styles.nameButton}
        data-shelf-source="true"
        disabled={launchingApp === row.app.path}
        onClick={handleNameClick}
        type="button"
      >
        {content}
      </UnstyledButton>
    );
  }

  if (
    row.file.category === 'video' ||
    row.file.category === 'image' ||
    row.file.category === 'markdown'
  ) {
    const { category, name: fileName } = row.file;

    return (
      <UnstyledButton
        aria-label={`预览${FILE_CATEGORY_LABELS[category]} ${fileName}`}
        className={styles.nameButton}
        data-shelf-source="true"
        onClick={handleNameClick}
        type="button"
      >
        {content}
      </UnstyledButton>
    );
  }

  return (
    <>
      <UnstyledButton
        aria-label={`用 VSCode 打开 ${row.file.name}`}
        className={styles.nameButton}
        data-shelf-source="true"
        onClick={handleNameClick}
        ref={nameRef}
        type="button"
        {...editorTipHandlers}
      >
        {content}
      </UnstyledButton>
      {editorTipVisible ? (
        <Tooltip
          label="点击通过 VSCode 打开"
          opened
          position="bottom"
          target={nameRef}
          withArrow
        />
      ) : null}
    </>
  );
};

export default TableNameCell;
