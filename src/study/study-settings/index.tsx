/** 技术笔记和语法讲解的列表设置。两页分别持有视图和分组偏好。 */

import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import ViewModeFields from '@/components/panels/ViewModeFields';
import type { ViewModeOption } from '@/components/panels/ViewModeFields/types';

import type { StudyViewMode } from '../constants';

import type { StudySettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：两行字段，标题与分段按钮排得开又不空荡 */
const PANEL_WIDTH = 264;

/** 视图形态的两档：网格在前，也是默认档（与文件页同一顺序） */
const VIEW_OPTIONS: ViewModeOption<StudyViewMode>[] = [
  { label: '网格', value: 'grid' },
  { label: '表格', value: 'table' },
];

const StudySettings = ({
  grouped,
  onGroupedChange,
  onOpenChange,
  onViewChange,
  opened,
  view,
}: StudySettingsProps) => {
  /** 齿轮的「已设置」态认分组：网格与表格都按条目类型（目录 / 笔记）切段 */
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
        <ViewModeFields
          grouped={{ onChange: onGroupedChange, value: grouped }}
          onViewChange={onViewChange}
          view={view}
          viewOptions={VIEW_OPTIONS}
        />
      </FreePanelBody>
    </IconPopoverButton>
  );
};

export default StudySettings;
