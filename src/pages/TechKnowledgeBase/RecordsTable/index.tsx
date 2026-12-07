import { memo } from 'react';
import { Badge } from '@mantine/core';
import { IconCircleCheck, IconClockPlus, IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import type { TechReviewAction } from '@/utils/tech-notes';

import {
  EMPTY_CELL,
  STATUS_COLORS,
  STATUS_LABELS,
} from '../constants';
import { categoryLabel, formatNextReview } from '../utils/records';

import type { RecordsTableProps } from './types';

import styles from './index.scss';

/** 一次复习动作的图标按钮：动作参数与文案都由这里定 */
const ACTIONS: Array<{
  action: TechReviewAction;
  label: string;
  tone?: 'accent';
  icon: typeof IconRefresh;
}> = [
  { action: 'reviewed', label: '复习一次', icon: IconRefresh },
  {
    action: 'mastered',
    label: '标记已掌握',
    tone: 'accent',
    icon: IconCircleCheck,
  },
  { action: 'snooze', label: '推迟 7 天', icon: IconClockPlus },
];

/** 表格一行：标题 + 结论在主列，分类 / 状态 / 复习次数 / 下次复习在短列，操作列按写权限出 */
const RecordsTable = memo(
  ({
    records,
    categoryLabels,
    onOpen,
    onAct,
    busyId,
    canWrite,
    viewportRef,
  }: RecordsTableProps) => {
    const today = new Date().toISOString().slice(0, 10);

    return (
      <FreeTable tabularNums viewportRef={viewportRef}>
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th scope="col">
              知识点
              <span className={styles.headerCount}>({records.length})</span>
            </FreeTable.Th>
            <FreeTable.Th className={styles.categoryWidth} scope="col">
              分类
            </FreeTable.Th>
            <FreeTable.Th className={styles.statusWidth} scope="col">
              状态
            </FreeTable.Th>
            <FreeTable.Th className={styles.countWidth} scope="col">
              复习
            </FreeTable.Th>
            <FreeTable.Th className={styles.nextWidth} scope="col">
              下次
            </FreeTable.Th>
            {canWrite ? (
              <FreeTable.ActionTh className={styles.actionWidth} scope="col">
                操作
              </FreeTable.ActionTh>
            ) : null}
          </FreeTable.Tr>
        </FreeTable.Thead>
        <FreeTable.Tbody>
          {records.map((record) => {
            const due =
              record.nextReviewAt !== null && record.nextReviewAt <= today;
            const status =
              record.status === 'learning' || record.status === 'mastered'
                ? record.status
                : null;

            return (
              <FreeTable.Tr
                className={styles.row}
                data-content-anchor={record.id}
                key={record.id}
                onClick={() => onOpen(record)}
              >
                <FreeTable.Td>
                  <FreeTruncatedText
                    className={styles.title}
                    lines={2}
                    onClick={() => onOpen(record)}
                    text={record.title}
                  />
                  <div className={styles.summary}>{record.summary}</div>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Badge size="xs" variant="light">
                    {categoryLabel(categoryLabels, record.category)}
                  </Badge>
                  {record.project !== null && record.project !== '' ? (
                    <div className={styles.project}>· {record.project}</div>
                  ) : null}
                </FreeTable.Td>
                <FreeTable.Td>
                  {status === null ? (
                    record.status || EMPTY_CELL
                  ) : (
                    <Badge
                      color={STATUS_COLORS[status]}
                      size="xs"
                      variant="light"
                    >
                      {STATUS_LABELS[status]}
                    </Badge>
                  )}
                </FreeTable.Td>
                <FreeTable.Td className={styles.count}>
                  {record.reviewCount} 次
                </FreeTable.Td>
                <FreeTable.Td className={due ? styles.due : styles.next}>
                  {due ? `该复习 · ${record.nextReviewAt}` : formatNextReview(record.nextReviewAt)}
                </FreeTable.Td>
                {canWrite ? (
                  <FreeTable.ActionTd className={styles.actionWidth}>
                    <FreeTable.ActionGroup>
                      {ACTIONS.map(({ action, label, tone, icon: Icon }) => (
                        <FreeIconAction
                          disabled={busyId === record.id}
                          key={action}
                          label={label}
                          onClick={(event) => {
                            event.stopPropagation();
                            onAct(record, action);
                          }}
                          size="sm"
                          tone={tone}
                        >
                          <Icon size={14} stroke={1.9} />
                        </FreeIconAction>
                      ))}
                    </FreeTable.ActionGroup>
                  </FreeTable.ActionTd>
                ) : null}
              </FreeTable.Tr>
            );
          })}
        </FreeTable.Tbody>
      </FreeTable>
    );
  },
);

export default RecordsTable;
