/**
 * 单个分组的命令表格：分组标题跨列占首行，下面一行一条命令（命令 | 说明 | 复制）。
 * 整行点击复制命令；复制按钮自己停冒泡，不会顺带触发整行一次。
 * 表格外观（外框、行 hover、圆角）由 `FreeTable` 统一给，这里只管列宽与单元格内容。
 */

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeTable from '@/components/tables/FreeTable';
import { copyText } from '@/utils/clipboard';

import type { CommandGroupTableProps } from './types';

import styles from './index.scss';

const CommandGroupTable = ({ group }: CommandGroupTableProps) => (
  <FreeTable compact>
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
              <code>{item.name}</code>
            </FreeTable.Td>
            <FreeTable.Td className={styles.desc}>{item.desc}</FreeTable.Td>
            <FreeTable.Td className={styles.action}>
              <CopyIconButton label={`复制 ${item.name}`} size="xs" text={item.name} />
            </FreeTable.Td>
          </FreeTable.Tr>
      ))}
    </FreeTable.Tbody>
  </FreeTable>
);

export default CommandGroupTable;
