/**
 * 技术笔记页的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 两行外观偏好：视图形态（网格 / 表格）与分组展示。
 * 网格是文件夹式浏览（领域 → 目录 → … → 笔记），`表.md` 与 `表/` 并排、互不挤占；
 * 分组对网格与表格都生效：表格按分类切一级段、再按 `study/<分类>/<目录>/…` 的层级往下分
 * （`study/database/表.md` 与 `study/database/表/…md` 并成「表」这一级段）；
 * 网格里按条目类型切成「目录 / 笔记」两段（拆分母篇压「目录」徽标的那一批）。
 *
 * 偏好由页面持有并持久化（见 `@/hooks/useGroupedPreference` 与 `@/hooks/useNotesViewMode`），
 * 这里只排字段、只回调；两行的外观与文案来自公共 `ViewModeFields`，与另外三个笔记页同一套。
 */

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
  /** 齿轮的「已设置」态认分组：网格按条目类型（目录 / 笔记）切段、表格按分类与目录层级切段 */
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
