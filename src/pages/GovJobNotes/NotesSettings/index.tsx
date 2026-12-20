/**
 * 公考页的列表设置：header 那颗齿轮图标 + 就近弹层，视图形态一行、网格下多一行分组展示。
 *
 * 看板（按科目分列）/ 表格平铺 / 文件夹网格三档，与另外四个笔记页同一套面板。
 * 「分组展示」只在网格形态下露出：网格里按条目类型（知识点 / 错题 / 练习记录）切成可折叠段；
 * 看板本来就按科目分列、表格平铺且带类型列，这两档没有分段这回事，字段直接不渲染。
 *
 * 偏好由页面持有并持久化（见 `@/hooks/useNotesViewMode` 与 `@/hooks/useGroupedPreference`），
 * 这里只排字段、只回调。
 */

import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import ViewModeFields from '@/components/panels/ViewModeFields';
import type { ViewModeOption } from '@/components/panels/ViewModeFields/types';

import type { GovJobViewMode } from '../constants';

import type { NotesSettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：分组那一行只在网格下出现，宽度按两行字段留足 */
const PANEL_WIDTH = 264;

/** 视图形态的三档：看板是默认档，网格排最后（从「按列读」到「按文件夹翻」由密到疏） */
const VIEW_OPTIONS: ViewModeOption<GovJobViewMode>[] = [
  { label: '看板', value: 'board' },
  { label: '表格', value: 'table' },
  { label: '网格', value: 'grid' },
];

const NotesSettings = ({
  grouped,
  onGroupedChange,
  onOpenChange,
  onViewChange,
  opened,
  view,
}: NotesSettingsProps) => {
  /** 分组只对网格生效：看板 / 表格不摆这一行，免得看起来像能切段 */
  const gridGrouped = view === 'grid';

  return (
    <IconPopoverButton
      active={gridGrouped && grouped}
      hint={
        gridGrouped && grouped ? '列表设置（网格已按类型分组）' : '列表设置'
      }
      icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
      label="列表设置"
      onChange={onOpenChange}
      opened={opened}
      width={PANEL_WIDTH}
    >
      <FreePanelBody>
        <ViewModeFields
          grouped={
            gridGrouped
              ? { onChange: onGroupedChange, value: grouped }
              : undefined
          }
          onViewChange={onViewChange}
          view={view}
          viewOptions={VIEW_OPTIONS}
        />
      </FreePanelBody>
    </IconPopoverButton>
  );
};

export default NotesSettings;
