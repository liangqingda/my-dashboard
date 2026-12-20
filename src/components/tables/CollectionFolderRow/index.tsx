/**
 * 表格里的文件夹行：文件夹图标 + 名称（整块可点进下一层），其余列并成一格放计数。
 *
 * 集合表格（方案 / 学习笔记 / 英语笔记 / 知识库 / 公考）共用这一份，观感与文件页表格里
 * 那几行文件夹同一档（图标染蓝、名称可点、行可点）。这里只画一行，不含 data 与层级判断：
 * 这一层有哪些文件夹由 `useCollectionTrail` 的当前节点给，页面按顺序铺下来即可。
 */

import type { MouseEvent } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconFolderFilled } from '@tabler/icons-react';

import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import type { CollectionFolderRowProps } from './types';

import styles from './index.scss';

const CollectionFolderRow = ({
  columnCount,
  countUnit,
  folder,
  onOpen,
}: CollectionFolderRowProps) => {
  /** 名称按钮自己吞掉冒泡：整行那份 `onClick` 不再重复打开一遍 */
  const handleNameClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onOpen(folder.key);
  };

  return (
    <FreeTable.Tr
      className={styles.row}
      data-folder-key={folder.key}
      onClick={() => onOpen(folder.key)}
    >
      <FreeTable.Td>
        <UnstyledButton
          aria-label={`打开文件夹 ${folder.label}`}
          className={styles.name}
          onClick={handleNameClick}
          type="button"
        >
          <IconFolderFilled
            aria-hidden="true"
            className={styles.icon}
            size={16}
            stroke={1.6}
          />
          <FreeTruncatedText
            className={styles.label}
            ellipsis="end"
            lines={2}
            text={folder.label}
          />
        </UnstyledButton>
      </FreeTable.Td>
      <FreeTable.Td colSpan={columnCount - 1}>
        <span className={styles.count}>
          {folder.count} {countUnit}
        </span>
      </FreeTable.Td>
    </FreeTable.Tr>
  );
};

export default CollectionFolderRow;
