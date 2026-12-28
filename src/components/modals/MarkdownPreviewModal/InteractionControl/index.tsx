/**
 * 「文档内交互方式」的图标按钮：点一下在图标下方弹出两组与「点一下会怎样」有关的设置。
 * 按钮在每篇 Markdown 预览里常驻；面板分组仍按正文内容渲染——
 * 两类内容都没有时给一句空态提示，不留一块空白。
 *
 * 字段都走公共的 `FreeSelectField`（标题在上、下拉在下），
 * 与筛选面板是同一套外观与同一条「下拉不进门户」的规矩——都收在那一个组件里，
 * 这里只给选项与分组。
 *
 * 分组头单独一套样式（`index.scss` 的 `groupTitle` 等）：11px 淡色小标签 + 主色竖标 + 右侧横线，
 * 与字段标题（组件库默认字号、正文墨色）明显分开两档——两者同档时读起来像并列的四个字段。
 *
 * 两组偏好（都是跨篇记住的阅读偏好，写在 localStorage）：
 * 1. 同文档锚点（`[文字](#锚点)`）：点锚点之后滚过去 / 弹窗读那一节；子区域预览能前后切到哪些锚点；
 * 2. 折叠块（`<details>`，各类讲解 / 演示 / 原文块）：点标题之后原地展开 / 弹窗读。
 *    只有一个折叠块里真有内容时这一组才有意义，所以文档里没有折叠块时整组不渲染。
 *
 * 「切换范围」只在弹窗预览档下生效：原地展开 / 跳过去不切入子预览，前后切换谈不上，
 * 这一档下拉置灰，避免读者误以为范围选择会作用在原地展开上。
 *
 * 正文两类内容都没有时按钮整体置灰：弹层只剩一句空态，不该再露主色激活态。
 *
 * 值怎么存归弹窗（`useAnchorLinkBehavior` / `useAnchorNavScope` / `useDetailsBlockBehavior`），
 * 这里只管按钮外观、弹层开合与把选中的值递上去。
 */

import { Box, Group, Stack, Text } from '@mantine/core';
import { IconHandClick } from '@tabler/icons-react';

import FreePanelBody from '@/components/panels/FreePanelBody';
import FreeSelectField from '@/components/fields/FreeSelectField';
import IconPopoverButton from '@/components/buttons/IconPopoverButton';

import type {
  AnchorLinkBehavior,
  AnchorNavScope,
  DetailsBlockBehavior,
  DetailsNavScope,
  InteractionControlProps,
} from '../types';
import {
  ANCHOR_LINK_BEHAVIORS,
  ANCHOR_NAV_SCOPES,
  DETAILS_BLOCK_BEHAVIORS,
  DETAILS_NAV_SCOPES,
} from '../constants';

import styles from './index.scss';

/** 与标题栏其它图标同档的图标尺寸 / 线宽 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.9;

/** 弹层宽度：与筛选面板同宽（272），两组字段都排得开 */
const DROPDOWN_WIDTH = 272;

/** 两档锚点行为：档名给下拉 */
const ANCHOR_BEHAVIOR_OPTIONS: Record<AnchorLinkBehavior, { label: string }> = {
  jump: { label: '跳转到锚点' },
  modal: { label: '弹窗打开该区块' },
};

/** 两种切换口径：同上，档名进下拉 */
const SCOPE_OPTIONS: Record<AnchorNavScope, { label: string }> = {
  all: { label: '切换全文所有锚点' },
  section: { label: '只切换同一处锚点' },
};

/** 两档折叠块行为：原地展开保留浏览器默认，弹窗预览把这一段单独读 */
const DETAILS_BEHAVIOR_OPTIONS: Record<DetailsBlockBehavior, { label: string }> = {
  expand: { label: '原地展开' },
  modal: { label: '弹窗预览' },
};

/** 两种折叠块切换口径：档名进下拉 */
const DETAILS_SCOPE_OPTIONS: Record<DetailsNavScope, { label: string }> = {
  all: { label: '切换全文所有折叠块' },
  section: { label: '只切换同一小节' },
};

/** 选项顺序与枚举一致，值只有一份来源（`constants.ts`） */
const ANCHOR_BEHAVIOR_DATA = ANCHOR_LINK_BEHAVIORS.map((behavior) => ({
  label: ANCHOR_BEHAVIOR_OPTIONS[behavior].label,
  value: behavior,
}));

const SCOPE_DATA = ANCHOR_NAV_SCOPES.map((scope) => ({
  label: SCOPE_OPTIONS[scope].label,
  value: scope,
}));

const DETAILS_BEHAVIOR_DATA = DETAILS_BLOCK_BEHAVIORS.map((behavior) => ({
  label: DETAILS_BEHAVIOR_OPTIONS[behavior].label,
  value: behavior,
}));

const DETAILS_SCOPE_DATA = DETAILS_NAV_SCOPES.map((scope) => ({
  label: DETAILS_SCOPE_OPTIONS[scope].label,
  value: scope,
}));

const InteractionControl = ({
  anchorBehavior,
  anchorScope,
  detailsBehavior,
  detailsScope,
  hasAnchorLinks,
  hasDetailBlocks,
  onAnchorBehaviorChange,
  onAnchorScopeChange,
  onChange,
  onDetailsBehaviorChange,
  onDetailsScopeChange,
  opened,
  zIndex,
}: InteractionControlProps) => {
  /**
   * 下拉给回来的是档名文本，先对回枚举里的那一档再上报：
   * 对不上（数据与选项漂了）就当没点，不把不合法的值写进阅读偏好。
   */
  const pickValue = <Value extends string>(
    data: readonly { label: string; value: Value }[],
    value: string,
    report: (next: Value) => void,
  ) => {
    const option = data.find((item) => item.value === value);

    if (option) {
      report(option.value);
    }
  };

  /** 正文里有没有锚点或折叠块：两类都没有时按钮置灰，弹层只给一句空态 */
  const hasContent = hasAnchorLinks || hasDetailBlocks;
  /** 有一组真按「弹窗预览」走时图标换主色，与筛选生效同一个表达；空态禁用时不算生效 */
  const active = hasContent && (anchorBehavior === 'modal' || detailsBehavior === 'modal');
  /** 范围口径只在「弹窗预览」这一档下才有意义：原地展开 / 跳过去时不切入子预览，前后切换谈不上 */
  const anchorScopeDisabled = anchorBehavior !== 'modal';
  const detailsScopeDisabled = detailsBehavior !== 'modal';

  /** 空态下提示文案落在按钮 tooltip 上，不再画一层主色激活态 */
  let buttonHint = '文档内交互方式';

  if (!hasContent) {
    buttonHint = '这篇正文没有可设置的锚点或折叠块';
  } else if (active) {
    buttonHint = '文档内交互方式（有弹窗预览）';
  }

  return (
    <IconPopoverButton
      active={active}
      disabled={!hasContent}
      hint={buttonHint}
      icon={<IconHandClick size={ICON_SIZE} stroke={ICON_STROKE} />}
      label="文档内交互方式"
      onChange={onChange}
      opened={opened}
      width={DROPDOWN_WIDTH}
      zIndex={zIndex}
    >
      <FreePanelBody>
        {hasContent ? (
          <Stack gap={16}>
            {hasAnchorLinks ? (
              <Stack gap={8}>
                <Group gap={6} wrap="nowrap">
                  <Box className={styles.groupMark} />
                  <Text className={styles.groupTitle}>同文档锚点</Text>
                  <Box className={styles.groupRule} />
                </Group>
                <FreeSelectField
                  data={ANCHOR_BEHAVIOR_DATA}
                  label="点锚点之后"
                  onChange={(value) =>
                    pickValue(ANCHOR_BEHAVIOR_DATA, value, onAnchorBehaviorChange)
                  }
                  value={anchorBehavior}
                />
                <FreeSelectField
                  data={SCOPE_DATA}
                  disabled={anchorScopeDisabled}
                  hint={anchorScopeDisabled ? '先把「点锚点之后」改成弹窗打开该区块' : undefined}
                  label="区块预览切换范围"
                  onChange={(value) =>
                    pickValue(SCOPE_DATA, value, onAnchorScopeChange)
                  }
                  value={anchorScope}
                />
              </Stack>
            ) : null}
            {hasDetailBlocks ? (
              <Stack gap={8}>
                <Group gap={6} wrap="nowrap">
                  <Box className={styles.groupMark} />
                  <Text className={styles.groupTitle}>折叠块</Text>
                  <Box className={styles.groupRule} />
                </Group>
                <FreeSelectField
                  data={DETAILS_BEHAVIOR_DATA}
                  label="点标题之后"
                  onChange={(value) =>
                    pickValue(DETAILS_BEHAVIOR_DATA, value, onDetailsBehaviorChange)
                  }
                  value={detailsBehavior}
                />
                <FreeSelectField
                  data={DETAILS_SCOPE_DATA}
                  disabled={detailsScopeDisabled}
                  hint={detailsScopeDisabled ? '先把「点标题之后」改成弹窗预览' : undefined}
                  label="折叠块预览切换范围"
                  onChange={(value) =>
                    pickValue(DETAILS_SCOPE_DATA, value, onDetailsScopeChange)
                  }
                  value={detailsScope}
                />
              </Stack>
            ) : null}
          </Stack>
        ) : (
          <Text c="dimmed" size="sm">
            这篇正文没有可设置的锚点或折叠块。
          </Text>
        )}
      </FreePanelBody>
    </IconPopoverButton>
  );
};

export default InteractionControl;
