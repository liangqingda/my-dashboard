import {
  IconDeviceDesktop,
  IconDeviceUsb,
  IconHome,
} from '@tabler/icons-react';

import PathTrail from '@/components/panels/PathTrail';
import type { PathTrailItem } from '@/components/panels/PathTrail/types';

import { describePathRoot } from '../utils/files';

import type { DirBreadcrumbProps } from './types';

/**
 * 当前目录面包屑：根按路径自动换形态——主目录下的路径以「家」为根（用户名 + 房子图标），
 * 外接卷下的路径以该卷为根（卷名 + 移动盘图标），其余以「本机（`/`）」为根；
 * 根之下的分段逐层可点，末段是当前目录只展示。点根回到根所在的那一层。
 * 路径根与分段数据归纯函数（`describePathRoot`），排版与交互走公共 `PathTrail`
 * （与笔记页的分类路径同一份字号、间距与点击口径），这里只把路径映射成段、选根图标。
 */
const ROOT_ICONS = {
  computer: IconDeviceDesktop,
  home: IconHome,
  volume: IconDeviceUsb,
} as const;

const DirBreadcrumb = ({ currentDir, onNavigate }: DirBreadcrumbProps) => {
  const root = describePathRoot(currentDir);
  const RootIcon = ROOT_ICONS[root.kind];

  /** 段序：根在前，其后逐层；末段（当前目录）不给点击，回到它自己等于没动 */
  const items: PathTrailItem[] = currentDir
    ? [
        {
          icon: <RootIcon aria-hidden="true" size={14} />,
          key: 'root',
          label: root.label,
          onClick:
            currentDir === root.path ? undefined : () => onNavigate(root.path),
        },
        ...root.segments.map((segment, index) => ({
          key: segment.path,
          label: segment.label,
          onClick:
            index === root.segments.length - 1
              ? undefined
              : () => onNavigate(segment.path),
        })),
      ]
    : [];

  return (
    <PathTrail
      ariaLabel="当前目录路径"
      items={items}
      placeholder="未选择目录"
    />
  );
};

export default DirBreadcrumb;
