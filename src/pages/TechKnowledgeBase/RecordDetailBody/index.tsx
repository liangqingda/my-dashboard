import { useEffect, useState } from 'react';
import { Badge, Group, Loader, Stack, Text } from '@mantine/core';

import FreeTable from '@/components/tables/FreeTable';
import { getErrorMessage } from '@/utils/error';
import { fetchTechIndex } from '@/utils/tech-notes';

import { EMPTY_CELL, STATUS_COLORS, STATUS_LABELS } from '../constants';

import type { DetailState, RecordDetailBodyProps } from './types';

import styles from './index.scss';

/**
 * 记录信息表格的一行：字段名 + 值；值缺失时显示占位，不留空。
 */
const fieldRow = (label: string, value: string) => (
  <FreeTable.Tr key={label}>
    <FreeTable.Td className={styles.fieldLabel}>{label}</FreeTable.Td>
    <FreeTable.Td>
      <Text className={styles.value} size="xs">
        {value || EMPTY_CELL}
      </Text>
    </FreeTable.Td>
  </FreeTable.Tr>
);

/**
 * 记录详情主体：标题、结论、分类、项目、标签与复习节奏。
 * 列表页不铺正文，这一份只在打开某一条时按 ID 从索引里找出来。
 */
const RecordDetailBody = ({ recordId }: RecordDetailBodyProps) => {
  const [state, setState] = useState<DetailState>({
    detail: null,
    error: null,
    loading: true,
  });

  useEffect(() => {
    let disposed = false;

    fetchTechIndex()
      .then((index) => {
        if (disposed) {
          return;
        }

        const detail = index.records.find((item) => item.id === recordId) ?? null;

        setState({ detail, error: null, loading: false });
      })
      .catch((caught: unknown) => {
        if (disposed) {
          return;
        }

        setState({
          detail: null,
          error: getErrorMessage(caught, '读取记录详情失败'),
          loading: false,
        });
      });

    return () => {
      disposed = true;
    };
  }, [recordId]);

  const { detail, error, loading } = state;

  if (loading) {
    return (
      <Group justify="center" py="lg">
        <Loader size="sm" />
      </Group>
    );
  }

  if (error !== null) {
    return (
      <Text c="red" size="sm">
        {error}
      </Text>
    );
  }

  if (detail === null) {
    return (
      <Text c="dimmed" size="sm">
        这条记录已经不在了，可能刚被其它操作删掉。
      </Text>
    );
  }

  const status =
    detail.status === 'learning' || detail.status === 'mastered'
      ? detail.status
      : null;

  return (
    <Stack gap="md">
      <Stack gap={6}>
        <Text fw={600} size="sm">
          {detail.title}
        </Text>
        <Group gap={6}>
          <Badge size="xs" variant="light">
            {detail.categoryName}
          </Badge>
          {status === null ? (
            <Text size="xs">{detail.status}</Text>
          ) : (
            <Badge color={STATUS_COLORS[status]} size="xs" variant="light">
              {STATUS_LABELS[status]}
            </Badge>
          )}
          {detail.project !== null && detail.project !== '' ? (
            <Badge size="xs" variant="light">
              {detail.project}
            </Badge>
          ) : null}
        </Group>
      </Stack>

      <Text className={styles.body} size="xs">
        {detail.summary}
      </Text>

      <div className={styles.tableWrap}>
        <FreeTable embedded>
          <FreeTable.Tbody>
            {fieldRow('复习次数', `${detail.reviewCount} 次`)}
            {fieldRow(
              '下次复习',
              detail.nextReviewAt ?? EMPTY_CELL,
            )}
            {fieldRow('收录时间', detail.capturedAt || EMPTY_CELL)}
            {fieldRow('更新时间', detail.updatedAt || EMPTY_CELL)}
            {detail.publishedAt
              ? fieldRow('来源发布', detail.publishedAt)
              : null}
            {detail.tags.length > 0 ? fieldRow('标签', detail.tags.join('、')) : null}
            {detail.sourceUrl ? (
              <FreeTable.Tr>
                <FreeTable.Td className={styles.fieldLabel}>来源</FreeTable.Td>
                <FreeTable.Td>
                  <a href={detail.sourceUrl} rel="noreferrer" target="_blank">
                    {detail.sourceTitle || detail.sourceUrl}
                  </a>
                </FreeTable.Td>
              </FreeTable.Tr>
            ) : null}
          </FreeTable.Tbody>
        </FreeTable>
      </div>
    </Stack>
  );
};

export default RecordDetailBody;
