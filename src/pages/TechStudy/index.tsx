import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Stack, Text } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { onPageRefresh } from '@/utils/page-refresh';

import {
  DEFAULT_STUDY_SORT,
  FILTER_PANEL_MAX_HEIGHT,
  FILTER_PANEL_WIDTH,
  STUDY_SORT_DEFAULTS,
} from './constants';
import NotePreviewModal from './NotePreviewModal';
import StudyFilter from './StudyFilter';
import StudySettings from './StudySettings';
import StudyTable from './StudyTable';
import { useActiveStudy } from './hooks/useActiveStudy';
import { useStudyGrouping } from './hooks/useStudyGrouping';
import { useStudyNotes } from './hooks/useStudyNotes';
import {
  buildStudyGroups,
  visibleStudyGroups,
  visibleStudyRows,
} from './utils/groups';
import { matchesKeyword, sortRecords } from './utils/study';

import styles from './index.scss';

/**
 * 技术笔记页：展示 learn-tech 的 `study/`（概念、机制、演示、练习）。
 *
 * 与「技术方案」页（`/tech/notes`）分工：那边读记录仓库导出的方案索引、可以在预览里归档；
 * 这边按目录现扫，只读，不提供编辑与删除——学习笔记的写入归记录仓库的 `study-notes` skill。
 * 分类就是 `study/` 的一级目录，筛选面板的清单由接口下发，页面不写死。
 *
 * 列表设置里可切平铺 / 分组：分组默认按分类切段，还可按更新时间分月；
 * 按分类时能再按目录层级细分（`study/database/表.md` 与 `study/database/表/…md` 并成「表」一段）。
 */
const TechStudy = () => {
  const { categories, records, loading, error, refresh, reload } =
    useStudyNotes();

  // 页面标题栏的「刷新当前页面」：重新扫一次目录
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键：默认全选，取消全部等于一篇都不看（与方案页筛选同一口径） */
  const [categoryKeys, setCategoryKeys] = useState<string[]>([]);
  /** 关键词：标题与路径里匹配，敲一个字符就即时生效 */
  const [keyword, setKeyword] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  /** 分组偏好：记在 localStorage 里，默认平铺 / 按分类 / 不再细分 */
  const grouping = useStudyGrouping();
  /** 段头折叠：会话内状态，分组时收起哪几段；收起祖先时整棵子树都不铺 */
  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>();
  /** 列表设置弹层是否打开：由页面持有，关掉页面时不留一个悬着的弹层 */
  const [settingsOpen, setSettingsOpen] = useState(false);

  const allKeys = useMemo(
    () => categories.map((category) => category.key),
    [categories],
  );
  /** 清单首次到达时全选一次；之后只摘掉已经不存在的分类，不再覆盖用户的选择 */
  const initialized = useRef(false);

  useEffect(() => {
    if (allKeys.length === 0) {
      return;
    }

    if (!initialized.current) {
      initialized.current = true;
      setCategoryKeys(allKeys);

      return;
    }

    setCategoryKeys((current) => current.filter((key) => allKeys.includes(key)));
  }, [allKeys]);

  /** 表格排序：默认更新时间新的在前；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_STUDY_SORT, STUDY_SORT_DEFAULTS);

  /** 当前筛选后的记录：按表头排序，表格与分组、翻篇都用这一份 */
  const visibleRecords = useMemo(
    () =>
      sortRecords(
        records.filter(
          (record) =>
            categoryKeys.includes(record.category) &&
            matchesKeyword(record, keyword),
        ),
        sort,
      ),
    [categoryKeys, keyword, records, sort],
  );

  /** 分组显示时的分段：按分类（可再按目录层级细分）或按月；关掉分组就是 null，表格平铺 */
  const groups = useMemo(
    () =>
      grouping.grouped
        ? buildStudyGroups(visibleRecords, categories, {
            basis: grouping.basis,
            nested: grouping.nested,
          })
        : null,
    [categories, grouping.basis, grouping.grouped, grouping.nested, visibleRecords],
  );

  /** 表格要铺的段：收起祖先下的子段整段摘掉，段头都不出现 */
  const tableGroups = useMemo(
    () => (groups === null ? null : visibleStudyGroups(groups, collapsedGroups)),
    [collapsedGroups, groups],
  );

  /**
   * 屏幕上真正铺出来的行序：分组时按段铺开，收起祖先与自身都不算。
   * 翻篇、预览列表与详情都读这一份，才点得到看得见的条目。
   */
  const pageRecords = useMemo(
    () => visibleStudyRows(visibleRecords, groups, collapsedGroups),
    [collapsedGroups, groups, visibleRecords],
  );

  const activeNote = useActiveStudy(pageRecords);
  /** 正文索引路径点开的引用笔记：独立一层叠在主预览之上，关上层回到当前这一篇 */
  const referenceNote = useActiveStudy(pageRecords);

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部 */
  const viewportRef = useRef<HTMLDivElement>(null);

  const resetFilter = useCallback(() => {
    setKeyword('');
    setCategoryKeys(allKeys);
  }, [allKeys]);

  const filterActive = keyword.trim() !== '' || categoryKeys.length < allKeys.length;

  return (
    <>
      <MenuContentLayout
        actions={
          <>
            <FilterButton
              active={filterActive}
              label="筛选笔记"
              maxHeight={FILTER_PANEL_MAX_HEIGHT}
              onChange={setFilterOpen}
              opened={filterOpen}
              shortcut="S"
              width={FILTER_PANEL_WIDTH}
            >
              <StudyFilter
                categories={categories}
                categoryKeys={categoryKeys}
                keyword={keyword}
                onCategoryKeysChange={setCategoryKeys}
                onKeywordChange={setKeyword}
                onReset={resetFilter}
              />
            </FilterButton>
            {/* 列表设置：分组展示 / 分组依据 / 嵌套层级，与方案页那颗齿轮同一套弹层面板 */}
            <StudySettings
              basis={grouping.basis}
              grouped={grouping.grouped}
              nested={grouping.nested}
              onBasisChange={grouping.setBasis}
              onGroupedChange={grouping.setGrouped}
              onNestedChange={grouping.setNested}
              onOpenChange={setSettingsOpen}
              opened={settingsOpen}
            />
          </>
        }
        fill
        onToggleFilter={() => setFilterOpen(!filterOpen)}
        title="技术笔记"
      >
        <Stack className={styles.shell} gap="sm">
          {error !== null ? (
            <Alert color="red" title="读取笔记失败">
              <Group gap="sm" justify="space-between" wrap="nowrap">
                <Text size="xs">{error}</Text>
                <Button onClick={refresh} size="xs" variant="light">
                  重试
                </Button>
              </Group>
            </Alert>
          ) : null}

          <StudyTable
            collapsedGroups={collapsedGroups}
            filtered={filterActive}
            groups={tableGroups}
            hideCategory={groups !== null && grouping.basis === 'category'}
            loading={loading}
            onOpen={activeNote.open}
            onSort={sortBy}
            onToggleGroup={toggleGroup}
            records={visibleRecords}
            sort={sort}
            viewportRef={viewportRef}
          />
        </Stack>
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.body}
        linkNotes={records}
        loading={activeNote.loading}
        notes={pageRecords}
        onClose={activeNote.close}
        onNext={activeNote.next}
        onOpen={activeNote.open}
        onOpenNote={referenceNote.open}
        onPrevious={activeNote.previous}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={activeNote.position}
      />

      {/* 双链引用层：叠在主预览之上，返回箭头收起这一层，底下那篇保留 */}
      <NotePreviewModal
        active={referenceNote.active}
        back={{ label: '返回上一篇', onClick: referenceNote.close }}
        body={referenceNote.body}
        linkNotes={records}
        loading={referenceNote.loading}
        notes={pageRecords}
        onClose={referenceNote.close}
        onNext={null}
        onOpen={referenceNote.open}
        onOpenNote={referenceNote.open}
        onPrevious={null}
        onRefresh={referenceNote.refresh}
        opened={referenceNote.active !== null}
        position={undefined}
        standalone
      />
    </>
  );
};

export default TechStudy;
