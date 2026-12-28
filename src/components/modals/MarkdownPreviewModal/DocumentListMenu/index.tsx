/**
 * 「Markdown 文件列表」按钮 + 点击弹层：header 里的一颗列表图标，点一下在按钮下方浮出
 * 打开这篇的那个页面本来有的那几篇，再点按钮 / 点外部 / Esc 收起；点某一条切过去并合上弹层，
 * 正在看的一篇高亮。
 *
 * 列哪几篇、什么顺序都来自 `documents`（组件不扫盘，不知道这些文件落在哪里）；条目排布与滚动走
 * 公共的 `PreviewItemList`，与图片列表 / 视频选集同一份。开合状态由弹窗持有，这里只回传开合与点选。
 */

import { IconFiles } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import PreviewItemList from '@/components/panels/PreviewItemList';

import type { DocumentListMenuProps } from './types';

/** 与同排图标同一档：15px 图标、sm 按钮 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.9;

/** 弹层宽度：文件名单行中间省略，hover 看全 */
const MENU_WIDTH = 260;

const DocumentListMenu = ({
  activeId,
  items,
  label = 'Markdown 文件列表',
  onChangeOpened,
  onSelect,
  opened,
  unit = '篇',
  zIndex,
}: DocumentListMenuProps) => (
  <IconPopoverButton
    active={opened}
    hint={`${label}（共 ${items.length} ${unit}）`}
    icon={<IconFiles size={ICON_SIZE} stroke={ICON_STROKE} />}
    label={label}
    offset={4}
    onChange={onChangeOpened}
    opened={opened}
    shortcut="L"
    width={MENU_WIDTH}
    zIndex={zIndex}
  >
    <PreviewItemList
      activeId={activeId}
      items={items}
      onSelect={(id) => {
        onSelect(id);
        onChangeOpened(false);
      }}
    />
  </IconPopoverButton>
);

export default DocumentListMenu;
