/**
 * 笔记页设置面板里的「外观」两行：视图形态（网格 / 表格 / 看板）与分组展示。
 *
 * 各笔记页的列表设置面板都摆这两行，档位文案与排列只在这里改一次：形态用分段按钮一眼可切，
 * 分组仍是「平铺 / 分组」两档（与文件页同一口径）。分组对网格与表格同时生效，
 * 两档都按条目类型（笔记 / 目录 / 错题 / 已归档 …）切成可折叠段；
 * 文件夹自成「文件夹」段（网格）或文件夹行（表格），段序由页面用 `pinnedGroupKeys` 调。
 * 给不给这一行由页面决定（`grouped` 不传即没有）。
 */

import { SegmentedControl } from '@mantine/core';

import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';

import type { ViewModeFieldsProps } from './types';

/** 分组展示的两档：平铺为默认，分组按条目类型切段（网格与表格同一套） */
const GROUPED_OPTIONS = [
  { label: '平铺', value: 'flat' },
  { label: '分组', value: 'grouped' },
];

const ViewModeFields = <View extends string>({
  grouped,
  onViewChange,
  view,
  viewOptions,
}: ViewModeFieldsProps<View>) => (
  <FreePanelGroup title="外观">
    <FreePanelField label="视图形态">
      <SegmentedControl
        data={viewOptions}
        fullWidth
        onChange={(value) => onViewChange(value)}
        size="xs"
        value={view}
      />
    </FreePanelField>

    {grouped === undefined ? null : (
      <FreePanelField label="分组展示">
        <SegmentedControl
          data={GROUPED_OPTIONS}
          fullWidth
          onChange={(value) => grouped.onChange(value === 'grouped')}
          size="xs"
          value={grouped.value ? 'grouped' : 'flat'}
        />
      </FreePanelField>
    )}
  </FreePanelGroup>
);

export default ViewModeFields;
