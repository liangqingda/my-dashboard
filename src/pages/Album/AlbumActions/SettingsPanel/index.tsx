/**
 * 相册设置面板：分组展示、瓦片宽度、悬浮玻璃透明度、预览默认整屏、相册目录。
 *
 * 字段外观与文件页同一套（`FreePanelGroup` / `FreePanelField`）；面板只读值、只回调，
 * 持久化在 `useAlbumSettings`。分组展示是四档分段（平铺 / 类型 / 年 / 月），
 * 瓦片宽度是固定档位，悬浮玻璃透明度是连续滑块。
 */

import { Button, Group, SegmentedControl, Slider, Switch, Text } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { ALBUM_TILE_WIDTHS, GROUP_MODE_OPTIONS } from '../../constants';

import type { AlbumSettingsPanelProps } from './types';

import styles from './index.scss';

/** 瓦片宽度档位按钮：按钮只写数字，单位在字段标题里说明 */
const TILE_WIDTH_OPTIONS = ALBUM_TILE_WIDTHS.map((width) => ({
  label: String(width),
  value: String(width),
}));

/** 没选目录时展示的默认值 */
const DEFAULT_DIR_LABEL = '默认：~/Pictures';

const AlbumSettingsPanel = ({
  dir,
  groupMode,
  imageFullscreen,
  onGroupModeChange,
  onImageFullscreenChange,
  onPickDir,
  onTileWidthChange,
  onVeilOpacityChange,
  onVideoFullscreenChange,
  picking,
  tileWidth,
  veilOpacity,
  videoFullscreen,
}: AlbumSettingsPanelProps) => (
  <div className={styles.panel}>
    <FreePanelGroup title="外观">
      <FreePanelField label="分组展示" wide>
        <SegmentedControl
          data={GROUP_MODE_OPTIONS}
          fullWidth
          onChange={(value) => onGroupModeChange(value)}
          size="xs"
          value={groupMode}
        />
      </FreePanelField>
      <FreePanelField label="瓦片宽度" wide>
        <SegmentedControl
          data={TILE_WIDTH_OPTIONS}
          fullWidth
          onChange={(value) => onTileWidthChange(Number(value))}
          size="xs"
          value={String(tileWidth)}
        />
      </FreePanelField>
      <FreePanelField label="悬浮玻璃透明度" value={`${veilOpacity}%`} wide>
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

    <FreePanelGroup title="预览">
      <FreePanelField label="图片">
        <Switch
          checked={imageFullscreen}
          label="打开即全屏"
          onChange={(event) =>
            onImageFullscreenChange(event.currentTarget.checked)
          }
          size="xs"
        />
      </FreePanelField>
      <FreePanelField label="视频">
        <Switch
          checked={videoFullscreen}
          label="打开即全屏"
          onChange={(event) =>
            onVideoFullscreenChange(event.currentTarget.checked)
          }
          size="xs"
        />
      </FreePanelField>
    </FreePanelGroup>

    <FreePanelGroup title="相册目录">
      <FreePanelField label="读取位置" wide>
        <Group gap="xs" justify="space-between" wrap="nowrap">
          <FreeTruncatedText
            className={styles.dirPath}
            ellipsis="end"
            inline
            text={dir || DEFAULT_DIR_LABEL}
          />
          <Button
            loading={picking}
            onClick={onPickDir}
            size="compact-xs"
            styles={PANEL_FIELD_STYLES}
            variant="default"
          >
            选择目录
          </Button>
        </Group>
        <Text className={styles.hint}>
          递归读取该目录下的图片与视频，隐藏文件、图库包与符号链接会跳过。
        </Text>
      </FreePanelField>
    </FreePanelGroup>
  </div>
);

export default AlbumSettingsPanel;
