import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Skeleton, Stack, Text } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { onPageRefresh } from '@/utils/page-refresh';

import {
  ALL_CATEGORIES,
  DEFAULT_KNOWLEDGE_SORT,
  DEFAULT_STATUS_FILTER,
  KNOWLEDGE_SORT_DEFAULTS,
  LIST_LIMIT,
  SKELETON_ROWS,
} from './constants';
import type { StatusFilter } from './constants';
import DeleteRecordConfirm from './DeleteRecordConfirm';
import { useRecordDelete } from './hooks/useRecordDelete';
import { useRecordDetailNav } from './hooks/useRecordDetailNav';
import { useReviewRecords } from './hooks/useReviewRecords';
import RecordDetailModal from './RecordDetailModal';
import RecordsTable from './RecordsTable';
import RecordsToolbar from './RecordsToolbar';
import {
  buildCategoryLabels,
  categoryLabel,
  filterRecords,
  searchRecords,
  sortRecords,
} from './utils/records';

import styles from './index.scss';

/**
 * 知识库：把 learn-english 的 learning-records / mastered-learning-records 合并成一张表。
 * 搜索与筛选作用于全库，展示时按表头排序（默认最近更新新的在前）、只截前 `LIST_LIMIT` 条；
 * 点开看详情、右侧图标删除，取数与删除都走 Vite 中间件。
 */
const Review = () => {
  const { categories, records, loading, error, refresh, reload, removeRecord } =
    useReviewRecords();

  /** 状态筛选：默认全部，按学习推进排在学习中 / 熟悉 / 已掌握之间切换 */
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    DEFAULT_STATUS_FILTER,
  );
  /** 分类筛选：空串表示全部 */
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);
  /** 关键词：只在列表已有的摘要字段里过滤，敲一个字符就即时生效 */
  const [keyword, setKeyword] = useState('');

  /** 表格排序：默认最近更新倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(
    DEFAULT_KNOWLEDGE_SORT,
    KNOWLEDGE_SORT_DEFAULTS,
  );

  // 页面标题栏的「刷新当前页面」：重新读取两个记录目录
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 中文标题：清单缺失或没声明的分类用键名兜底，不让它静默消失 */
  const categoryLabels = useMemo(
    () => buildCategoryLabels(categories),
    [categories],
  );

  /**
   * 分类下拉的选项：先放清单里未隐藏的分类，再补上「记录里出现、清单没声明」的键。
   * 这样记录仓库加分类、或清单写漏，都能在下拉里找到，不会因为筛不到而消失。
   */
  const categoryOptions = useMemo(() => {
    const declared = categories
      .filter((category) => category.hidden !== true)
      .map((category) => category.key);
    const undeclared = records
      .map((record) => record.categoryKey)
      .filter((key) => !categoryLabels.has(key));

    return [
      { label: '全部分类', value: ALL_CATEGORIES },
      ...Array.from(new Set([...declared, ...undeclared])).map((key) => ({
        label: categoryLabel(categoryLabels, key),
        value: key,
      })),
    ];
  }, [categories, categoryLabels, records]);

  /** 关键词命中的记录：标题 / 分类标题 / 记录 ID 任一处包含即命中 */
  const searchedRecords = useMemo(
    () => searchRecords(records, keyword, categoryLabels),
    [categoryLabels, keyword, records],
  );

  /** 当前筛选结果：先关键词，再状态与分类；搜索与筛选始终作用于全库 */
  const filteredRecords = useMemo(
    () => filterRecords(searchedRecords, statusFilter, categoryFilter),
    [categoryFilter, searchedRecords, statusFilter],
  );

  /** 展示的记录：按表头排序，只留前 `LIST_LIMIT` 条 */
  const visibleRecords = useMemo(
    () => sortRecords(filteredRecords, sort).slice(0, LIST_LIMIT),
    [filteredRecords, sort],
  );

  /** 首屏骨架 / 空态 / 列表三种形态先算好，JSX 里不再叠三元 */
  const showSkeleton = loading && records.length === 0;
  const showEmpty = !showSkeleton && visibleRecords.length === 0;

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部，否则会停在上一份结果的中间 */
  const viewportRef = useRef<HTMLDivElement>(null);

  /** 详情的开合、翻页与计数（范围是全部筛选结果，和列表计数一致） */
  const detail = useRecordDetailNav({ records: visibleRecords });

  /**
   * 详情里正开着的那条摘要：删除要从摘要里取标题（确认框要说清删的是哪一条）。
   * 关着或记录已被筛掉时为 null，详情 header 也就不给删除入口。
   */
  const activeRecord =
    detail.activeIndex >= 0
      ? (visibleRecords[detail.activeIndex] ?? null)
      : null;

  /** 筛选项变了：滚动位置回顶、关掉详情，从新结果的第一条看起 */
  const resetList = useCallback(() => {
    detail.resetDetail();
    viewportRef.current?.scrollTo({ top: 0 });
  }, [detail]);

  /** 删除编排：确认框、请求态与提交提示与程序坞详情窗共用 */
  const deletion = useRecordDelete({
    onDeleted: (id) => {
      removeRecord(id);
      detail.closeIfDeleted(id);
    },
  });

  return (
    <MenuContentLayout fill title="英语知识库">
      <Stack className={styles.shell} gap="sm">
        <RecordsToolbar
          category={categoryFilter}
          categoryOptions={categoryOptions}
          keyword={keyword}
          onCategoryChange={(value) => {
            setCategoryFilter(value);
            resetList();
          }}
          onKeywordChange={(value) => {
            setKeyword(value);
            resetList();
          }}
          onStatusChange={(value) => {
            setStatusFilter(value);
            resetList();
          }}
          status={statusFilter}
        />
        {error !== null ? (
          <Alert color="red" title="读取记录失败">
            <Group gap="sm" justify="space-between" wrap="nowrap">
              <Text size="xs">{error}</Text>
              <Button onClick={refresh} size="xs" variant="light">
                重试
              </Button>
            </Group>
          </Alert>
        ) : null}

        {showSkeleton ? (
          <Stack gap={6}>
            {SKELETON_ROWS.map((row) => (
              <Skeleton height={28} key={row} />
            ))}
          </Stack>
        ) : null}

        {showEmpty ? (
          <FreeEmpty
            icon={records.length === 0 ? 'inbox' : 'searchOff'}
            message={
              records.length === 0
                ? '记录库里还没有条目'
                : '没有符合当前筛选条件的记录'
            }
          />
        ) : null}

        {!showSkeleton && !showEmpty ? (
          <RecordsTable
            categoryLabels={categoryLabels}
            onDelete={deletion.requestDelete}
            onOpen={detail.openRecord}
            onSort={sortBy}
            records={visibleRecords}
            sort={sort}
            totalCount={filteredRecords.length}
            viewportRef={viewportRef}
          />
        ) : null}
      </Stack>

      <RecordDetailModal
        confirming={deletion.pendingDelete !== null}
        nav={detail.nav}
        onClose={detail.closeDetail}
        onRequestDelete={
          activeRecord === null ? null : () => deletion.requestDelete(activeRecord)
        }
        recordId={detail.activeId}
        title={detail.activeTitle}
      />
      <DeleteRecordConfirm
        loading={deletion.deleting}
        onCancel={deletion.cancelDelete}
        onConfirm={deletion.confirmDelete}
        record={deletion.pendingDelete}
      />
    </MenuContentLayout>
  );
};

export default Review;
