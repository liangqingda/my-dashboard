/**
 * 「同位置的 Markdown 列表」按钮 + 点击弹层：header 里的一颗列表图标，点一下在按钮下方浮出
 * 这一篇所处位置的全部 Markdown，再点按钮 / 点外部 / Esc 收起；点某一条切过去并合上弹层，
 * 正在看的一篇高亮。
 *
 * 位置说明与条目都来自 `documents`（组件不扫盘，不知道文件落在哪里）；条目排布与滚动走公共的
 * `PreviewItemList`，与图片列表 / 视频选集同一份。开合状态由弹窗持有，这里只回传开合与点选。
 */

import { IconFiles } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import PreviewItemList from '@/components/modals/PreviewItemList';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import type { DocumentListMenuProps } from './types';

import styles from './index.scss';

/** 与同排图标同一档：15px 图标、sm 按钮 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.9;

/** 弹层宽度：文件名单行中间省略，hover 看全 */
const MENU_WIDTH = 260;

/** 条目自带 10px 行内留白，弹层外壳只收 6px 边 */
const MENU_PADDING = 6;

const DocumentListMenu = ({
  activeId,
  items,
  location,
  onChangeOpened,
  onSelect,
  opened,
  zIndex,
}: DocumentListMenuProps) => (
  <IconPopoverButton
    active={opened}
    hint={`Markdown 文件列表（共 ${items.length} 篇）`}
    icon={<IconFiles size={ICON_SIZE} stroke={ICON_STROKE} />}
    label="Markdown 文件列表"
    offset={4}
    onChange={onChangeOpened}
    opened={opened}
    padding={MENU_PADDING}
    width={MENU_WIDTH}
    zIndex={zIndex}
  >
    {/* 位置说明：先交代「这一列是哪里的文件」，条目里就只留文件名 */}
    {location ? (
      <div className={styles.location}>
        <FreeTruncatedText
          className={styles.locationText}
          ellipsis="middle"
          text={location}
        />
      </div>
    ) : null}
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
