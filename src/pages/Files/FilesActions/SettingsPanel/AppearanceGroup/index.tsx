/**
 * 设置面板的外观组：视图形态、分组展示、瓦片宽度（仅网格）、悬浮玻璃透明度。
 * 字段外观走 `FreePanelGroup` / `FreePanelField`，本组件只排字段与取值范围。
 *
 * 「瓦片宽度」只在网格形态下露出：表格视图没有瓦片，改了当场看不到效果。
 * 它是固定档位，所以用与「视图形态」同一种分段按钮逐档点：档距按「一列的量化步长」
 * 随档位放宽（见 `@/utils/tile-width` 的 `TILE_WIDTHS`），点一下就看得到瓦片变大 / 变小；
 * 连续滑块与等距细档都会有一段「拖了 / 点了没变化」的区间。
 * 档位值只写在按钮上、靠选中态表示当前档，标题行不再重复一遍当前值。
 * 悬浮玻璃透明度仍是连续值，继续用滑块，数值只放在字段标题行（`label={null}`），气泡不挡手。
 */

import { SegmentedControl, Slider } from '@mantine/core';

import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import { TILE_WIDTHS } from '@/utils/tile-width';

import type { FilesViewMode } from '../../../types';

import type { AppearanceGroupProps } from './types';

/** 展示形态的两档文案 */
const VIEW_MODE_OPTIONS = [
  { label: '网格', value: 'grid' },
  { label: '表格', value: 'table' },
];

/** 分组展示的两档文案：平铺为默认，分组按类型切段 */
const GROUPED_OPTIONS = [
  { label: '平铺', value: 'off' },
  { label: '分组', value: 'on' },
];

/** 瓦片宽度的档位按钮：档位来自 `TILE_WIDTHS`，按钮只写数字，单位在字段标题里说明 */
const TILE_WIDTH_OPTIONS = TILE_WIDTHS.map((width) => ({
  label: String(width),
  value: String(width),
}));

const AppearanceGroup = ({
  grouped,
  onGroupedChange,
  onTileWidthChange,
  onVeilOpacityChange,
  onViewModeChange,
  tileWidth,
  veilOpacity,
  view,
}: AppearanceGroupProps) => (
  <FreePanelGroup title="外观">
    <FreePanelField label="视图形态">
      <SegmentedControl
        data={VIEW_MODE_OPTIONS}
        fullWidth
        onChange={(value) => onViewModeChange(value as FilesViewMode)}
        size="xs"
        value={view}
      />
    </FreePanelField>
    <FreePanelField label="分组展示">
      <SegmentedControl
        data={GROUPED_OPTIONS}
        fullWidth
        onChange={(value) => onGroupedChange(value === 'on')}
        size="xs"
        value={grouped ? 'on' : 'off'}
      />
    </FreePanelField>
    {view === 'grid' ? (
      <FreePanelField label="瓦片宽度" wide>
        <SegmentedControl
          data={TILE_WIDTH_OPTIONS}
          fullWidth
          onChange={(value) => onTileWidthChange(Number(value))}
          size="xs"
          value={String(tileWidth)}
        />
      </FreePanelField>
    ) : null}
    <FreePanelField label="悬浮玻璃透明度" value={`${veilOpacity}%`} wide>
      {/* 数值只在标题行里给：气泡一拖就浮出来会挡手，这里彻底关掉（传 null 后 hover / 拖拽 / 聚焦都不渲染） */}
      <Slider
        label={null}
        max={100}
        min={0}
        onChange={onVeilOpacityChange}
        size="xs"
        step={5}
        value={veilOpacity}
      />
    </FreePanelField>
  </FreePanelGroup>
);

export default AppearanceGroup;
