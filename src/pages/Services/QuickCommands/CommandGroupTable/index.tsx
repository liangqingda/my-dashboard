/**
 * 单个分组的命令表格：分组标题跨列占首行，下面一行一条命令（命令 | 说明 | 复制）。
 * 整行点击复制命令；复制按钮自己停冒泡，不会顺带触发整行一次。
 * 行 hover 由 `FreeTable` 统一给；卡片底色 / 边框 / 圆角与列宽在本组件补。
 */

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { EMPTY_CELL } from '@/utils/empty-cell';
import { copyText } from '@/utils/clipboard';

import type { CommandGroupTableProps } from './types';

import styles from './index.scss';

const CommandGroupTable = ({ group }: CommandGroupTableProps) => (
  <FreeTable className={styles.card} compact embedded stickyHeader={false}>
    <FreeTable.Tbody>
      <FreeTable.Tr className={styles.groupRow}>
        <FreeTable.Td colSpan={3}>{group.label}</FreeTable.Td>
      </FreeTable.Tr>
      {group.items.map((item) => (
        <FreeTable.Tr
          className={styles.row}
          key={item.name}
          onClick={() => void copyText(item.name)}
        >
            <FreeTable.Td className={styles.command}>
              <FreeTruncatedText
                className={styles.commandText}
                ellipsis="end"
                lines={2}
                text={item.name}
              />
            </FreeTable.Td>
            <FreeTable.Td className={styles.desc}>
              <FreeTruncatedText
                className={styles.descText}
                ellipsis="end"
                lines={2}
                text={item.desc || EMPTY_CELL}
              />
            </FreeTable.Td>
            <FreeTable.Td className={styles.action}>
              <CopyIconButton label={`复制 ${item.name}`} size="xs" text={item.name} />
            </FreeTable.Td>
          </FreeTable.Tr>
      ))}
    </FreeTable.Tbody>
  </FreeTable>
);

export default CommandGroupTable;
