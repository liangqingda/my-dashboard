/**
 * 英语笔记页的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 两行外观偏好：视图形态（分列看板 / 表格 / 文件夹网格）与分组展示。
 * 分组只影响看板与表格——看板按分类成列、表格按分类切段，归档的笔记自成一列 / 一段并固定排最后；
 * 切到网格时那一行自动收起（分类就是文件夹，归档的笔记在「已归档」那一格里）。
 *
 * 偏好由页面持有并持久化（见 `@/hooks/useGroupedPreference` 与 `@/hooks/useNotesViewMode`），
 * 这里只排字段、只回调；两行的外观与文案来自公共 `ViewModeFields`，与另外三个笔记页同一套。
 */

import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import ViewModeFields from '@/components/panels/ViewModeFields';
import type { ViewModeOption } from '@/components/panels/ViewModeFields/types';
import type { NotesViewMode } from '@/hooks/useNotesViewMode';

import type { NotesSettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：两行字段，标题与分段按钮排得开又不空荡 */
const PANEL_WIDTH = 288;

/** 视图形态的三档：网格是默认档，按「按文件夹翻 → 按列读 → 按行读」排 */
const VIEW_OPTIONS: ViewModeOption<NotesViewMode>[] = [
  { label: '网格', value: 'grid' },
  { label: '看板', value: 'board' },
  { label: '表格', value: 'table' },
];

const NotesSettings = ({
  grouped,
  onGroupedChange,
  onOpenChange,
  onViewChange,
  opened,
  view,
}: NotesSettingsProps) => {
  /** 齿轮的「已设置」态只认会改变看板 / 表格外观的分组：网格里这一档不生效，不该亮着 */
  const groupedActive = grouped && view !== 'grid';

  return (
    <IconPopoverButton
      active={groupedActive}
      hint={groupedActive ? '列表设置（已按分类分组）' : '列表设置'}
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

export default NotesSettings;
