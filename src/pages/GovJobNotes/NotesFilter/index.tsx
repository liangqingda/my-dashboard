/**
 * 公考列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 复习状态下拉 + 类型复选 + 分类复选，改动即时生效、不用点「应用」。
 * 面板本身无状态：条件由页面持有并持久化（见 `hooks/useNotesFilter`）。
 */

import { useCallback, useState } from 'react';
import { Divider, Group, Stack, UnstyledButton } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeChoice from '@/components/fields/FreeChoice';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeSelectField from '@/components/fields/FreeSelectField';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';
import { useScrollEdge } from '@/hooks/useScrollEdge';

import { DUE_SELECT_DATA } from '../constants';
import type { GovJobDue, GovJobKind } from '../types';
import { KIND_LABELS } from '../utils/notes';

import type { NotesFilterProps } from './types';

import styles from './index.scss';

const KINDS: readonly GovJobKind[] = ['note', 'error', 'practice'];

/** 「全部」行的文案：一个都没勾时就是不按这一项筛 */
const ALL_KINDS_LABEL = '全部类型';
const ALL_CATEGORIES_LABEL = '全部分类';

const NotesFilter = ({
  categories,
  categoryKeys,
  kinds,
  due,
  keyword,
  onCategoryKeysChange,
  onKindsChange,
  onDueChange,
  onKeywordChange,
  onReset,
}: NotesFilterProps) => {
  /** 内容区节点：面板晚一帧挂载，回调 ref 挂上后 setState 触发 effect 重跑判定 */
  const [bodyElement, setBodyElement] = useState<HTMLDivElement | null>(null);
  const attachBody = useCallback((node: HTMLDivElement | null) => {
    setBodyElement(node);
  }, []);
  /** 内容区是否还没滚到底：没到底时底栏的实线上边框换成向上软影 */
  const canScrollDown = useScrollEdge(bodyElement);

  const selectedCategories = new Set(categoryKeys);
  const selectedKinds = new Set(kinds);

  /** 没勾 = 全是「全部」；勾满也是全部，但勾选框状态要区分「主动勾满」与「没勾」 */
  const allKindsSelected =
    kinds.length === 0 || KINDS.every((kind) => selectedKinds.has(kind));
  const someKindsSelected = kinds.length > 0 && !allKindsSelected;

  const allCategoriesSelected =
    categoryKeys.length === 0 ||
    (categories.length > 0 &&
      categories.every(({ key }) => selectedCategories.has(key)));
  const someCategoriesSelected =
    categoryKeys.length > 0 && !allCategoriesSelected;

  const active =
    keyword.trim() !== '' || categoryKeys.length > 0 || kinds.length > 0 || due !== 'all';

  /** 勾 / 取消某一类：已在清单里就摘掉，不在就补上 */
  const pickCategory = (key: string) => {
    onCategoryKeysChange(
      selectedCategories.has(key)
        ? categoryKeys.filter((item) => item !== key)
        : [...categoryKeys, key],
    );
  };

  /** 点「全部分类」：已勾满（或没勾）就清空，否则勾上清单里所有分类 */
  const pickAllCategories = () => {
    onCategoryKeysChange(
      allCategoriesSelected ? [] : categories.map(({ key }) => key),
    );
  };

  /** 勾 / 取消某一类型 */
  const pickKind = (kind: GovJobKind) => {
    onKindsChange(
      selectedKinds.has(kind)
        ? kinds.filter((item) => item !== kind)
        : [...kinds, kind],
    );
  };

  /** 点「全部类型」：勾满（或没勾）就清空，否则三种全勾上 */
  const pickAllKinds = () => {
    onKindsChange(allKindsSelected ? [] : [...KINDS]);
  };

  return (
    <Stack className={styles.shell} gap={0}>
      {/* 滚动区自己是面板的 flex 子项：内容超高时由它收缩并出滚动条 */}
      <Stack className={styles.scroller} gap={0} ref={attachBody}>
        <FreePanelBody>
          <Stack gap="sm">
            <FreeSearchInput
              ariaLabel="关键词"
              autoFocus
              clearLabel="清空关键词"
              label="关键词"
              onChange={onKeywordChange}
              placeholder="标题、摘要、标签、分类里搜"
              styles={PANEL_FIELD_STYLES}
              value={keyword}
            />

            <FreeSelectField
              data={DUE_SELECT_DATA}
              label="下次复习"
              onChange={(value) => onDueChange(value as GovJobDue)}
              value={due}
            />

            <Stack gap={2}>
              <UnstyledButton className={styles.row} onClick={pickAllKinds}>
                <Group gap="xs" wrap="nowrap">
                  {/* 标记只是这一行的指示位：热区与文字归整行，所以走裸档 */}
                  <FreeChoice
                    checked={allKindsSelected}
                    control="checkbox"
                    indeterminate={someKindsSelected}
                    readOnly
                  />
                  <span>{ALL_KINDS_LABEL}</span>
                </Group>
              </UnstyledButton>

              {KINDS.map((kind) => (
                <UnstyledButton
                  className={styles.row}
                  key={kind}
                  onClick={() => pickKind(kind)}
                >
                  <Group gap="xs" wrap="nowrap">
                    <FreeChoice
                      checked={selectedKinds.has(kind)}
                      control="checkbox"
                      readOnly
                    />
                    <span>{KIND_LABELS[kind]}</span>
                  </Group>
                </UnstyledButton>
              ))}
            </Stack>

            <Divider my={2} size="xs" />

            <Stack gap={2}>
              <UnstyledButton className={styles.row} onClick={pickAllCategories}>
                <Group gap="xs" wrap="nowrap">
                  <FreeChoice
                    checked={allCategoriesSelected}
                    control="checkbox"
                    indeterminate={someCategoriesSelected}
                    readOnly
                  />
                  <span>{ALL_CATEGORIES_LABEL}</span>
                </Group>
              </UnstyledButton>

              {categories.map((category) => (
                <UnstyledButton
                  className={styles.row}
                  key={category.key}
                  onClick={() => pickCategory(category.key)}
                >
                  <Group gap="xs" wrap="nowrap">
                    <FreeChoice
                      checked={selectedCategories.has(category.key)}
                      control="checkbox"
                      readOnly
                    />
                    <span>
                      {category.icon ? `${category.icon} ` : ''}
                      {category.name}
                    </span>
                  </Group>
                </UnstyledButton>
              ))}
            </Stack>
          </Stack>
        </FreePanelBody>
      </Stack>

      {/* 底部重置：固定在面板底部，不随内容滚动 */}
      <FreePanelFooter
        className={styles.footer}
        disabled={!active}
        onReset={onReset}
        scrolling={canScrollDown}
      />
    </Stack>
  );
};

export default NotesFilter;
