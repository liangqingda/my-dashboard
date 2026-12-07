import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Skeleton, Stack, Text } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { isLocalCapable } from '@/utils/app-mode';
import { onPageRefresh } from '@/utils/page-refresh';

import {
  ALL_CATEGORIES,
  DEFAULT_STATUS_FILTER,
  SKELETON_ROWS,
  type StatusFilter,
} from './constants';
import RecordDetailModal from './RecordDetailModal';
import RecordsTable from './RecordsTable';
import RecordsToolbar from './RecordsToolbar';
import { useRecordNav } from './hooks/useRecordNav';
import { useReviewAct } from './hooks/useReviewAct';
import { useTechRecords } from './hooks/useTechRecords';
import {
  buildCategoryLabels,
  collectProjects,
  countLabel,
  filterRecords,
  searchRecords,
} from './utils/records';

import styles from './index.scss';

/**
 * 技术知识库：看的是「掌握到什么程度」，不是原文。
 *
 * 与英语知识库同一分工——笔记页读内容，这里管状态与复习节奏。
 * 三个动作都转发给 learn-tech 的 `note.py review`，本项目不直接改记录：
 * 复习一次（次数 +1、按阶梯排下次）、标记已掌握、推迟 7 天。
 * 到期（下次复习 ≤ 今天）的行标出来，排在前面。
 */
const TechKnowledgeBase = () => {
  const { categories, records, loading, error, refresh, reload, applyIndex } =
    useTechRecords();

  /** 状态筛选：默认全部，在学 / 已掌握之间切换 */
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    DEFAULT_STATUS_FILTER,
  );
  /** 分类筛选：空串表示全部 */
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);
  /** 项目筛选：空串表示全部 */
  const [projectFilter, setProjectFilter] = useState(ALL_CATEGORIES);
  /** 关键词：只在列表已有的摘要字段里过滤，敲一个字符就即时生效 */
  const [keyword, setKeyword] = useState('');

  // 页面标题栏的「刷新当前页面」：重新读取索引
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 中文标题：清单缺失或没声明的分类用键名兜底，不让它静默消失 */
  const categoryLabels = useMemo(
    () => buildCategoryLabels(categories),
    [categories],
  );

  /** 分类下拉选项：清单里的分类 + 记录里出现、清单没声明的键 */
  const categoryOptions = useMemo(() => {
    const declared = categories.map((category) => category.key);
    const undeclared = records
      .map((record) => record.category)
      .filter((key) => !categoryLabels.has(key));

    return [
      { label: '全部分类', value: ALL_CATEGORIES },
      ...Array.from(new Set([...declared, ...undeclared])).map((key) => ({
        label: categoryLabels.get(key) ?? key,
        value: key,
      })),
    ];
  }, [categories, categoryLabels, records]);

  /** 项目下拉选项：只在索引里出现过项目时才出 */
  const projectOptions = useMemo(
    () => [
      { label: '全部项目', value: ALL_CATEGORIES },
      ...collectProjects(records).map((item) => ({ label: item, value: item })),
    ],
    [records],
  );

  /** 关键词命中的记录：标题 / 结论 / 分类 / 项目 / 标签任一处包含即命中 */
  const searchedRecords = useMemo(
    () => searchRecords(records, keyword, categoryLabels),
    [categoryLabels, keyword, records],
  );

  /** 当前筛选结果：先关键词，再状态、分类与项目 */
  const visibleRecords = useMemo(
    () =>
      filterRecords(
        searchedRecords,
        statusFilter,
        categoryFilter,
        projectFilter,
      ),
    [categoryFilter, projectFilter, searchedRecords, statusFilter],
  );

  /** 首屏骨架 / 空态 / 列表三种形态先算好，JSX 里不再叠三元 */
  const showSkeleton = loading && records.length === 0;
  const showEmpty = !showSkeleton && visibleRecords.length === 0;

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部 */
  const viewportRef = useRef<HTMLDivElement>(null);

  /** 详情的开合、翻页与计数（范围是全部筛选结果，和列表计数一致） */
  const detail = useRecordNav({ records: visibleRecords });

  /** 筛选项变了：滚动位置回顶、关掉详情，从新结果的第一条看起 */
  const resetList = useCallback(() => {
    detail.resetDetail();
    viewportRef.current?.scrollTo({ top: 0 });
  }, [detail]);

  /** 计数文案：筛选命中数与总数 */
  const countText = countLabel(visibleRecords.length, records.length);

  const canWrite = isLocalCapable();

  /** 复习动作：成功回包替换列表，失败弹全局提示 */
  const { act, busyId } = useReviewAct({ applyIndex });

  return (
    <MenuContentLayout
      fill
      stats={[
        { label: '记录', value: `${records.length} 条` },
        {
          hint: '下次复习日期 ≤ 今天，按复习阶梯（1/3/7/21/45/90 天）排出来的',
          label: '到期',
          tone: 'danger',
          value: `${
            records.filter(
              (record) =>
                record.nextReviewAt !== null &&
                record.nextReviewAt <= new Date().toISOString().slice(0, 10),
            ).length
          } 条`,
        },
      ]}
      title="技术知识库"
    >
      <Stack className={styles.shell} gap="sm">
        <RecordsToolbar
          category={categoryFilter}
          categoryOptions={categoryOptions}
          countText={countText}
          keyword={keyword}
          loading={loading}
          onCategoryChange={(value) => {
            setCategoryFilter(value);
            resetList();
          }}
          onKeywordChange={(value) => {
            setKeyword(value);
            resetList();
          }}
          onProjectChange={(value) => {
            setProjectFilter(value);
            resetList();
          }}
          onStatusChange={(value) => {
            setStatusFilter(value);
            resetList();
          }}
          project={projectFilter}
          projectOptions={projectOptions}
          status={statusFilter}
          total={records.length}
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
            description={
              records.length === 0
                ? '先在 learn-tech 里加一条'
                : undefined
            }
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
            busyId={busyId}
            canWrite={canWrite}
            categoryLabels={categoryLabels}
            onAct={act}
            onOpen={detail.openRecord}
            records={visibleRecords}
            viewportRef={viewportRef}
          />
        ) : null}
      </Stack>

      <RecordDetailModal
        nav={detail.nav}
        onClose={detail.closeDetail}
        recordId={detail.activeId}
        title={detail.activeTitle}
      />
    </MenuContentLayout>
  );
};

export default TechKnowledgeBase;
