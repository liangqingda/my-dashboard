/**
 * 顶栏的系统设置入口：一颗图标按钮，点开就近弹层（`IconPopoverButton`）。
 *
 * 图标用「横向调节」而不是页面设置面板那颗齿轮：顶栏是全局外观设置，页面里各有一份自己的设置，
 * 同一个齿轮摆两处会分不清点进去改的是谁。尺寸与语气也由顶栏给（见 `./types`）。
 *
 * 面板里的「选择背景」不是再开一层弹层：它先把这颗弹层收起，再打开背景选择弹窗，
 * 两层浮层不同时挂着（弹层收起点在外面点击判定也省得和弹窗遮罩抢）。
 * 设置值本身住在 `@/settings`，这里只当入口与弹窗的挂载点。
 */

import { useState } from 'react';
import { IconAdjustmentsHorizontal } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import { useSettings } from '@/settings/hooks/useSettings';

import BackgroundPickerModal from './BackgroundPickerModal';
import SettingsPanel from './SettingsPanel';
import {
  SETTINGS_PANEL_MAX_HEIGHT,
  SETTINGS_PANEL_WIDTH,
} from './constants';
import type { SystemSettingsProps } from './types';

/** 与顶栏同排图标一档的尺寸 / 线宽 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

const SystemSettings = ({
  buttonSize = 'sm',
  buttonTone = 'normal',
}: SystemSettingsProps) => {
  const { settings, update } = useSettings();
  const [panelOpened, setPanelOpened] = useState(false);
  const [pickerOpened, setPickerOpened] = useState(false);

  /** 开背景弹窗时先收起设置弹层：两层浮层不叠着，点弹窗也不会被判定成「弹层外面」 */
  const openBackgroundPicker = () => {
    setPanelOpened(false);
    setPickerOpened(true);
  };

  /** 恢复默认背景：设置里存的是「用哪张图」，撤成 `null` 就回到初始的主题底色 */
  const restoreWallpaper = () => update({ wallpaper: null });

  return (
    <>
      <IconPopoverButton
        icon={
          <IconAdjustmentsHorizontal size={ICON_SIZE} stroke={ICON_STROKE} />
        }
        label="系统设置"
        maxHeight={SETTINGS_PANEL_MAX_HEIGHT}
        onChange={setPanelOpened}
        opened={panelOpened}
        size={buttonSize}
        tone={buttonTone}
        width={SETTINGS_PANEL_WIDTH}
      >
        <SettingsPanel
          onChange={update}
          onOpenBackgroundPicker={openBackgroundPicker}
          onRestoreWallpaper={restoreWallpaper}
          settings={settings}
        />
      </IconPopoverButton>

      <BackgroundPickerModal
        onChange={(path) => update({ wallpaper: path })}
        onClose={() => setPickerOpened(false)}
        opened={pickerOpened}
        value={settings.wallpaper}
      />
    </>
  );
};

export default SystemSettings;
