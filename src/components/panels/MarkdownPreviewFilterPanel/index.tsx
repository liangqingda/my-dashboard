/**
 * 预览弹窗里的正文筛选面板：关键词一档 + 范围一档下拉，改动即时生效。
 *
 * 面板本身无状态：条件由页面持有并持久化（换一篇、刷新页面仍保留），
 * 范围有哪些档也由页面给（英语笔记是「讲解 / 习题 / 错题」，公考是「某个小节」，
 * 技术 / 学习 / 文件页是当前正文的 `##` 小节）。
 *
 * 范围只剩「全部内容」一项时（这份文档没有可分的节）不摆一个点了也不变的下拉，
 * 只留关键词一档。
 *
 * 关键词输入框挂回车导航：Enter 下一个命中、Shift+Enter 上一个，由弹窗层给的
 * `navigation` 滚动定位；当前 / 总数在输入框下方一行给出，零命中显示「无匹配」。
 */

import type { KeyboardEvent } from 'react';
import { Stack } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeSelectField from '@/components/fields/FreeSelectField';
import type { MarkdownFilterNavigation } from '@/components/modals/MarkdownPreviewModal';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';

import type { MarkdownPreviewFilterPanelProps } from './types';

/** 命中计数文案：无关键词不显示；有词但零命中显示「无匹配」 */
const resolveMatchHint = (
  navigation: MarkdownFilterNavigation | null,
  keyword: string,
): string => {
  if (!navigation || keyword.trim() === '') {
    return '';
  }

  if (navigation.total === 0) {
    return '无匹配';
  }

  return `${navigation.current + 1} / ${navigation.total}`;
};

const MarkdownPreviewFilterPanel = ({
  active,
  keyword,
  navigation,
  onKeywordChange,
  onReset,
  onScopeChange,
  placeholder,
  scope,
  scopeData,
  scopeLabel = '筛选范围',
}: MarkdownPreviewFilterPanelProps) => {
  const matchHint = resolveMatchHint(navigation, keyword);

  /** Enter 下一个、Shift+Enter 上一个；没有可切换的命中时不动作 */
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || !navigation || navigation.total === 0) {
      return;
    }

    event.preventDefault();

    if (event.shiftKey) {
      navigation.prev();
    } else {
      navigation.next();
    }
  };

  return (
    <Stack gap={0}>
      <FreePanelBody>
        <Stack gap="sm">
          <FreeSearchInput
            ariaLabel="关键词"
            autoFocus
            clearLabel="清空关键词"
            description={matchHint === '' ? undefined : matchHint}
            label="关键词"
            onChange={onKeywordChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            styles={PANEL_FIELD_STYLES}
            value={keyword}
          />
          {scopeData.length > 1 ? (
            <FreeSelectField
              data={scopeData}
              label={scopeLabel}
              onChange={onScopeChange}
              value={scope}
            />
          ) : null}
        </Stack>
      </FreePanelBody>
      <FreePanelFooter disabled={!active} onReset={onReset} />
    </Stack>
  );
};

export default MarkdownPreviewFilterPanel;
