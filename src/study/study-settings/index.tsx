/**
 * 技术笔记与语法讲解的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 两组偏好：
 * - 外观：视图形态（网格 / 表格）与分组展示（公共 `ViewModeFields`）；
 * - 排序：列表顺序（更新时间新 / 旧在前、标题两个方向、目录顺序），
 *   网格的文件夹顺序与表格的行顺序读同一档（见 `FreeSelectField`）。
 *
 * 偏好由页面持有并持久化（`@/hooks/useGroupedPreference`、`@/hooks/useNotesViewMode`、
 * `@/hooks/useStoredState`），这里只排字段、只回调。
 */

import { Stack } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreeSelectField from '@/components/fields/FreeSelectField';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import ViewModeFields from '@/components/panels/ViewModeFields';
import type { ViewModeOption } from '@/components/panels/ViewModeFields/types';

import { STUDY_LIST_SORT_OPTIONS, type StudyViewMode } from '../constants';
import type { StudyListSort } from '../types';

import type { StudySettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：两组字段，标题与分段按钮 / 下拉排得开又不空荡 */
const PANEL_WIDTH = 264;

/** 视图形态的两档：网格在前，也是默认档（与文件页同一顺序） */
const VIEW_OPTIONS: ViewModeOption<StudyViewMode>[] = [
  { label: '网格', value: 'grid' },
  { label: '表格', value: 'table' },
];

/** 下拉里只放档名 */
const SORT_SELECT_DATA = STUDY_LIST_SORT_OPTIONS.map(({ label, value }) => ({
  label,
  value,
}));

const StudySettings = ({
  grouped,
  listSort,
  onGroupedChange,
  onListSortChange,
  onOpenChange,
  onViewChange,
  opened,
  view,
}: StudySettingsProps) => {
  /** 齿轮的「已生效」态认分组：网格与表格都按条目类型（目录 / 文件夹 / 笔记）切段 */
  const groupedActive = grouped;

  return (
    <IconPopoverButton
      active={groupedActive}
      hint={groupedActive ? '列表设置（已分组）' : '列表设置'}
      icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
      label="列表设置"
      onChange={onOpenChange}
      opened={opened}
      width={PANEL_WIDTH}
    >
      <FreePanelBody>
        <Stack gap="sm">
          <ViewModeFields
            grouped={{ onChange: onGroupedChange, value: grouped }}
            onViewChange={onViewChange}
            view={view}
            viewOptions={VIEW_OPTIONS}
          />
          <FreePanelGroup title="排序">
            <FreeSelectField
              data={SORT_SELECT_DATA}
              label="列表顺序"
              onChange={(value) => onListSortChange(value as StudyListSort)}
              value={listSort}
            />
          </FreePanelGroup>
        </Stack>
      </FreePanelBody>
    </IconPopoverButton>
  );
};

export default StudySettings;
