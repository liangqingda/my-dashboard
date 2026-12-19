/**
 * 笔记页设置面板里的「外观」两行：视图形态（网格 / 表格 / 看板）与分组展示。
 *
 * 各笔记页的列表设置面板都摆这两行，档位文案与排列只在这里改一次：形态用分段按钮一眼可切，
 * 分组仍是「平铺 / 分组」两档（与文件页同一口径）。网格视图下分组那一行自动收起——
 * 文件夹本身就是分类，再摆一个「分组」只会让人以为网格也能切段。
 */

import { SegmentedControl } from '@mantine/core';

import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';

import type { ViewModeFieldsProps } from './types';

/** 分组展示的两档文案：平铺为默认，分组按分类切段 */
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

    {grouped !== undefined && view !== 'grid' ? (
      <FreePanelField label="分组展示">
        <SegmentedControl
          data={GROUPED_OPTIONS}
          fullWidth
          onChange={(value) => grouped.onChange(value === 'grouped')}
          size="xs"
          value={grouped.value ? 'grouped' : 'flat'}
        />
      </FreePanelField>
    ) : null}
  </FreePanelGroup>
);

export default ViewModeFields;
