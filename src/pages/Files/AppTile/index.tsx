import { memo } from 'react';

import TileVeil from '@/components/feedback/TileVeil';
import GridTile from '@/components/panels/GridTile';

import AppIcon from '../AppIcon';
import EntryTileActions from '../EntryTileActions';
import { tileIconSize } from '../utils/tile-metrics';

import type { AppTileProps } from './types';

import styles from './index.scss';

/**
 * 网格里的一条应用：真实图标居上（取不到时回落通用应用图标），
 * 显示名与「应用 / 系统应用」副文案排在下方；hover 时右上角浮出卸载按钮。
 * 点瓦片本体交给系统 `open` 启动应用；启动请求进行中再点不重复拉起。
 * 应用不可拖拽、也不给改名——移动 .app 会让 Launchpad 与系统登记失效。
 * 系统自带应用（符号链接指向 `/System`）只展示与打开、不给卸载入口。
 * 瓦片外壳走公共 `GridTile`（不套 16:10 图源盒：应用图标本身就带尺寸），这里只给图标、文案与打开动作。
 * 名称最多两行，超出做尾部省略：瓦片宽度会在静止状态下变（设置面板调），尾部省略按当下宽度现量，
 * 宽度调小后不会涨成三、四行。
 */
const describeMeta = (launching: boolean, system: boolean): string => {
  if (launching) {
    return '正在打开…';
  }

  return system ? '系统应用' : '应用';
};

const AppTile = memo(
  ({ app, launching, onOpen, onRequestUninstall, tipOff = false }: AppTileProps) => (
    <GridTile
      actions={
        <EntryTileActions
          entry={app}
          onRequestDelete={onRequestUninstall}
        />
      }
      ariaLabel={`打开 ${app.name}`}
      disabled={launching}
      label={app.name}
      media={<AppIcon app={app} className={styles.icon} size={tileIconSize()} />}
      mediaBox="none"
      meta={describeMeta(launching, app.system)}
      onOpen={onOpen}
      overlay={<TileVeil />}
      tipOff={tipOff}
    />
  ),
);

export default AppTile;
