/**
 * 正文里的代码块：一条 head（语言角标 + 复制）、行号槽、代码本体、超长时的折叠条。
 *
 * `FreeMarkdown` 只渲染节点，这里通过它的 `components` 覆盖 `pre`——拿到 `pre` 的 children
 * （也就是那个 `code` 元素）后自己组织外框：行号要从文本里数出来，复制按钮要拿到原文，
 * 折叠要按行数判断，这些都不是纯 CSS 能表达的排版。
 *
 * 语言识别与着色仍是渲染栈的事（`FreeMarkdown/utils/syntax-highlight.ts`）：这里只读 `code`
 * 上的 `language-*` 类做角标，不参与着色，也不重复判断哪些语言登记过。
 */

import type { CSSProperties, ComponentType, ReactNode } from 'react';
import { isValidElement, useState } from 'react';
import { Button, Group } from '@mantine/core';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import { cx } from '@/utils/cx';

import { readNodeText } from '../utils/node-text';

import {
  COLLAPSE_CODE_LABEL,
  COLLAPSE_LINE_LIMIT,
  COPY_CODE_LABEL,
  EXPAND_CODE_LABEL,
  LINE_NUMBER_MIN_LINES,
  UNSUPPORTED_LANGUAGE_HINT,
} from './constants';
import { codeBlockLabel, countCodeLines, lineNumberText, readLanguageToken } from './utils';

import styles from './index.scss';

/** 折叠时留出的高度：`COLLAPSE_LINE_LIMIT` 行 + 上下各 12px 内边距；`lh` 按 `pre` 自己的行高算 */
const COLLAPSED_MAX_HEIGHT = `calc(${COLLAPSE_LINE_LIMIT}lh + 24px)`;

/** `code` 元素上用得着的两个字段：语言在 `className` 的 `language-*` 里，原文是 children */
type CodeElementProps = {
  className?: string;
  children?: ReactNode;
};

const ProseCode = ({ children }: { children?: ReactNode }) => {
  const [expanded, setExpanded] = useState(false);

  const codeElement = isValidElement(children) ? children : null;
  const codeProps =
    codeElement === null ? null : (codeElement.props as CodeElementProps);
  const language = readLanguageToken(codeProps?.className);
  /** 行内 HTML 里没有 `code` 的 `pre`（`<pre>原文</pre>`）照旧取 `pre` 自己的 children */
  const text = readNodeText(codeProps === null ? children : codeProps.children);
  const lineCount = countCodeLines(text);
  const { label, unsupported } = codeBlockLabel(language);

  const collapsible = lineCount > COLLAPSE_LINE_LIMIT;
  const collapsed = collapsible && !expanded;
  const collapsedStyle: CSSProperties | undefined = collapsed
    ? { maxHeight: COLLAPSED_MAX_HEIGHT }
    : undefined;

  return (
    <figure className={styles.block}>
      {/* head / 行号槽是框体的一部分，不参与正文关键词打标（见 `utils/highlight.ts` 的跳过名单） */}
      <Group
        className={styles.head}
        data-code-chrome=""
        gap={8}
        justify="space-between"
        wrap="nowrap"
      >
        <span className={styles.language}>
          {label}
          {unsupported ? (
            <span className={styles.unsupported}>{UNSUPPORTED_LANGUAGE_HINT}</span>
          ) : null}
        </span>
        <CopyIconButton iconSize={14} label={COPY_CODE_LABEL} size="xs" text={text} />
      </Group>

      <div className={styles.body}>
        <pre className={cx(collapsed && styles.collapsed)} style={collapsedStyle}>
          {lineCount >= LINE_NUMBER_MIN_LINES ? (
            <span aria-hidden className={styles.gutter} data-code-chrome="">
              {lineNumberText(lineCount)}
            </span>
          ) : null}
          <div className={styles.codeScroll}>
            {codeProps === null ? (
              children
            ) : (
              <code className={codeProps.className}>{codeProps.children}</code>
            )}
          </div>
        </pre>
        {collapsed ? <span aria-hidden className={styles.fade} /> : null}
      </div>

      {collapsible ? (
        <Button
          aria-expanded={expanded}
          className={styles.toggle}
          fullWidth
          leftSection={
            expanded ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
          }
          onClick={() => {
            setExpanded((value) => !value);
          }}
          size="compact-xs"
          variant="subtle"
        >
          {expanded ? COLLAPSE_CODE_LABEL : `${EXPAND_CODE_LABEL}（共 ${lineCount} 行）`}
        </Button>
      ) : null}
    </figure>
  );
};

/** 传给 `FreeMarkdown` 的节点覆盖：模块级常量，身份稳定，memo 不被冲掉 */
export const proseCodeComponents: {
  pre: ComponentType<{ children?: ReactNode }>;
} = {
  pre: ProseCode,
};
