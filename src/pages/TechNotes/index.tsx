import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Stack, Text } from '@mantine/core';

import MenuContentLayout from '@/layouts/MenuContentLayout';
import { onPageRefresh } from '@/utils/page-refresh';

import NotePreviewModal from './NotePreviewModal';
import NotesTable from './NotesTable';
import NotesToolbar from './NotesToolbar';
import { useActiveNote } from './hooks/useActiveNote';
import { useTechNotes } from './hooks/useTechNotes';
import { clearNoteCache } from './utils/note-cache';
import { buildCategoryLabels, countLabel, searchNotes } from './utils/notes';

import styles from './index.scss';

/**
 * 技术笔记页：只读展示 learn-tech 的知识点原文。
 *
 * 页面不写库、不改笔记：内容是记录仓库的产物，刷新只是重新取一次索引。
 * 点一行打开原文，正文按需取，列表不随包下发正文。
 */
const TechNotes = () => {
  const { categories, generatedAt, records, loading, error, refresh, reload } =
    useTechNotes();

  /** 分类筛选：空串表示全部 */
  const [categoryFilter, setCategoryFilter] = useState('');
  /** 关键词：只在列表已有的摘要字段里过滤，敲一个字符就即时生效 */
  const [keyword, setKeyword] = useState('');

  // 页面标题栏的「刷新当前页面」：重新读取索引
  useEffect(() => onPageRefresh(reload), [reload]);

  // 离开页面清空正文缓存：切页回来重新读一次，免得与仓库里改过的内容对不上
  useEffect(() => clearNoteCache, []);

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
      { label: '全部分类', value: '' },
      ...Array.from(new Set([...declared, ...undeclared])).map((key) => ({
        label: categoryLabels.get(key) ?? key,
        value: key,
      })),
    ];
  }, [categories, categoryLabels, records]);

  /** 关键词命中的记录：标题 / 结论 / 分类 / 项目 / 标签任一处包含即命中 */
  const searchedRecords = useMemo(
    () => searchNotes(records, keyword, categoryLabels),
    [categoryLabels, keyword, records],
  );

  /** 当前筛选结果：先关键词，再分类 */
  const visibleRecords = useMemo(
    () =>
      categoryFilter === ''
        ? searchedRecords
        : searchedRecords.filter((record) => record.category === categoryFilter),
    [categoryFilter, searchedRecords],
  );

  /** 是否有筛选条件生效：空态文案据此区分「库是空的」与「筛掉了」 */
  const filtered = categoryFilter !== '' || keyword.trim() !== '';

  /** 计数文案：筛选命中数与总数 */
  const countText = countLabel(visibleRecords.length, records.length);

  /** 详情的开合、取正文与翻篇 */
  const activeNote = useActiveNote({ notes: visibleRecords });

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部 */
  const viewportRef = useRef<HTMLDivElement>(null);

  const position =
    activeNote.active === null
      ? undefined
      : {
          index: visibleRecords.findIndex(
            (item) => item.id === activeNote.active?.id,
          ) + 1,
          total: visibleRecords.length,
        };

  return (
    <>
      <MenuContentLayout
        fill
        stats={[
          { label: '记录', value: `${records.length} 条` },
          {
            hint: '索引由 learn-tech 的 export_index.py 生成，不是实时读记录',
            label: '索引更新',
            value: generatedAt || '—',
          },
        ]}
        title="技术笔记"
      >
        <Stack className={styles.shell} gap="sm">
          <NotesToolbar
            category={categoryFilter}
            categoryOptions={categoryOptions}
            countText={countText}
            keyword={keyword}
            loading={loading}
            onCategoryChange={setCategoryFilter}
            onKeywordChange={setKeyword}
            total={records.length}
          />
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

          <NotesTable
            categoryLabels={categoryLabels}
            error={error}
            filtered={filtered}
            loading={loading}
            onOpen={activeNote.open}
            rows={visibleRecords}
            viewportRef={viewportRef}
          />
        </Stack>
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.content}
        loading={activeNote.loading}
        notes={visibleRecords}
        onClose={activeNote.close}
        onNext={visibleRecords.length > 1 ? () => activeNote.step(1) : null}
        onOpen={activeNote.open}
        onPrevious={visibleRecords.length > 1 ? () => activeNote.step(-1) : null}
        opened={activeNote.active !== null}
        position={position}
      />
    </>
  );
};

export default TechNotes;
