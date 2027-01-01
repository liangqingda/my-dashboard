import { memo } from 'react';
import { Badge, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

import NoteRowActions from '@/components/buttons/NoteRowActions';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { MASTERED_GROUP_KEY } from '../../constants';
import {
  getNoteRelativePath,
  splitNoteName,
  stripCategoryPrefix,
} from '../../utils/notes';

import type { NoteItemProps } from './types';

import styles from './index.scss';

/**
 * 列表里的一行：只露文件名（去掉重复的分类前缀），点击打开预览。
 * 放不下时 `FreeTruncatedText` 收成省略号，悬停 / 聚焦时在行上方弹完整文件名。
 * 行右侧是置物架与复制两颗图标（与表格形式同一份操作组）：复制的是同一条相对路径；
 * 置物架那颗按这一篇在不在架里换去向，加入后不必打开预览就能从置物架恢复。只在悬停 / 聚焦这一行时浮现。
 *
 * 用 memo 兜住：一列可能有 200+ 行，打开弹窗只是 `active` 变了，
 * 列表数据没变就不该让这一列每行都重跑一次 render（那是点开变卡的主因）。
 */
const NoteItem = memo(
  ({ note, category, shelved, onOpen, onToggleShelf }: NoteItemProps) => {
    const { base, extension } = splitNoteName(note.name);
    /* 去掉文件名里的分类前缀：分类由这一列（或这一篇自己的分类）说明，文件名只留知识点部分 */
    const display = stripCategoryPrefix(base, note.categoryKey);
    /** 列表里露出的完整文件名（不含列标题已经写明的分类前缀） */
    const label = `${display}${extension}`;
    /** 这一篇在仓库里的相对路径：行锚点、复制与置物架条目都用它 */
    const relativePath = getNoteRelativePath(note.name);
    /**
     * 归档标记：只在平列里补一个「已归档」徽标——分组显示时它就在「已归档」那一列，
     * 列标题已经说过了，不必每行再重复一遍。
     */
    const masteredLabel =
      note.mastered && category !== MASTERED_GROUP_KEY ? (
        <Badge color="teal" size="xs" variant="light">
          已归档
        </Badge>
      ) : null;

    return (
      <li className={styles.row} data-content-anchor={relativePath}>
        <UnstyledButton
          aria-label={`预览 ${note.name}`}
          className={styles.item}
          onClick={() => {
            void onOpen(note.name);
          }}
          type="button"
        >
          {/* 列 hover 时抢份额变宽、窄屏又改成固定宽：宽度会变，走尾部省略 */}
          <FreeTruncatedText
            className={styles.name}
            ellipsis="end"
            position="top"
            text={label}
          />
          {masteredLabel}
          <IconChevronRight
            aria-hidden="true"
            className={styles.chevron}
            size={14}
            stroke={1.8}
          />
        </UnstyledButton>
        {/* 操作按钮是打开按钮的兄弟节点：按钮不能嵌套按钮，点击也不会冒泡去开预览 */}
        <NoteRowActions
          airdrop={{ name: note.name, source: 'english-notes' }}
          className={styles.rowActions}
          iconSize={14}
          onToggleShelf={(sourceEl) => onToggleShelf(note.name, sourceEl)}
          relativePath={relativePath}
          shelved={shelved}
        />
      </li>
    );
  },
);

export default NoteItem;
