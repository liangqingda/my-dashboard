/**
 * 正文里的代码块：一条 head（语言角标 + 折行开关 + 复制）、行号槽、代码本体、超长时的折叠条。
 * 折行开关只在代码盒横向装不下时才出现，一屏读得完就不留这颗按钮。
 *
 * `FreeMarkdown` 只渲染节点，这里通过它的 `components` 覆盖 `pre`——拿到 `pre` 的 children
 * （也就是那个 `code` 元素）后自己组织外框：行号要从文本里数出来，复制按钮要拿到原文，
 * 折叠要按行数判断，这些都不是纯 CSS 能表达的排版。
 *
 * 语言识别与着色仍是渲染栈的事（`FreeMarkdown/utils/syntax-highlight.ts`）：这里只读 `code`
 * 上的 `language-*` 类做角标，不参与着色，也不重复判断哪些语言登记过。
 */

import type { CSSProperties, ComponentType, ReactNode } from 'react';
import { isValidElement, useLayoutEffect, useRef, useState } from 'react';
import { Button, Group } from '@mantine/core';
import { IconChevronDown, IconChevronUp, IconTextWrap } from '@tabler/icons-react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { cx } from '@/utils/cx';

import { readNodeText } from '../utils/node-text';

import {
  COLLAPSE_CODE_LABEL,
  COLLAPSE_LINE_LIMIT,
  COPY_CODE_LABEL,
  EXPAND_CODE_LABEL,
  LINE_NUMBER_MIN_LINES,
  UNWRAP_CODE_LABEL,
  UNSUPPORTED_LANGUAGE_HINT,
  WRAP_CODE_LABEL,
} from './constants';
import { codeBlockLabel, countCodeLines, lineNumberText, readLanguageToken } from './utils';

import styles from './index.scss';

/** 折叠时留出的高度：`COLLAPSE_LINE_LIMIT` 行 + 上下各 12px 内边距；`lh` 按 `pre` 自己的行高算 */
const COLLAPSED_MAX_HEIGHT = `calc(${COLLAPSE_LINE_LIMIT}lh + 24px)`;

/**
 * 折叠条的 hover 与分组段体的展开条同一档：代码块底就是 `--app-code-bg`（`--app-surface-subtle`），
 * 所以取那档面上的中性浅底，不用 `subtle` 自带的主色 light，也不用偏白的 default-hover。
 * 这条只能行内给——组件库把 `--button-*` 写在元素的行内样式上，类选择器压不过。
 */
const TOGGLE_STYLE = {
  '--button-hover': 'var(--app-surface-subtle-hover)',
} as CSSProperties;

/** `code` 元素上用得着的两个字段：语言在 `className` 的 `language-*` 里，原文是 children */
type CodeElementProps = {
  className?: string;
  children?: ReactNode;
};

const ProseCode = ({ children }: { children?: ReactNode }) => {
  const [expanded, setExpanded] = useState(false);
  const [wrapped, setWrapped] = useState(false);
  /** 代码盒是否横向装不下：折行开关只在真有长行溢出时才挂，一屏读得完就不留这颗按钮 */
  const [overflowing, setOverflowing] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const edgeRef = useRef<HTMLDivElement | null>(null);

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
  /** 折行开关的出现条件：未折行时按有没有横向溢出；已经折行就保留「取消换行」入口，不让它点完折行后消失 */
  const showWrapToggle = wrapped || overflowing;

  /**
   * 横向溢出判定 + 左右边缘影：判定一起在这一趟 effect 里算，避免挂两套观察。
   * 边缘影只读写 DOM 属性（`data-ping-left` / `data-ping-right`），不进 state、滚动中不触发重渲染；
   * 是否溢出进 state——未折行时折行开关的出现条件要靠它；折行档下开关是「取消换行」入口，只要进过折行就一直留着。
   * 容器与内容尺寸变化（折行切换、取数补排、着色把节点补回来、窗口缩放）由 ResizeObserver + MutationObserver 重算。
   */
  useLayoutEffect(() => {
    const scrollEl = scrollRef.current;
    const edgeEl = edgeRef.current;

    if (scrollEl === null) {
      return undefined;
    }

    let frame = 0;

    const sync = () => {
      const maxScroll = scrollEl.scrollWidth - scrollEl.clientWidth;

      edgeEl?.toggleAttribute('data-ping-left', scrollEl.scrollLeft > 1);
      edgeEl?.toggleAttribute(
        'data-ping-right',
        maxScroll > 1 && scrollEl.scrollLeft < maxScroll - 1,
      );
      setOverflowing((current) => {
        const next = maxScroll > 1;

        return current === next ? current : next;
      });
    };

    const schedule = () => {
      if (frame !== 0) {
        return;
      }

      frame = requestAnimationFrame(() => {
        frame = 0;
        sync();
      });
    };

    sync();
    scrollEl.addEventListener('scroll', schedule, { passive: true });

    const observer = new ResizeObserver(schedule);
    const codeEl = scrollEl.firstElementChild;

    observer.observe(scrollEl);

    if (codeEl !== null) {
      observer.observe(codeEl);
    }

    // 着色（hljs）在挂载后异步回灌 / 换 class，文本宽度跟着变，节点列表也要看一眼
    const mutationObserver = new MutationObserver(schedule);

    mutationObserver.observe(scrollEl, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    window.addEventListener('resize', schedule);

    return () => {
      scrollEl.removeEventListener('scroll', schedule);
      observer.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', schedule);

      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
    };
  }, [wrapped]);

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
        <Group gap={8} wrap="nowrap">
          {showWrapToggle ? (
            <FreeIconAction
              label={wrapped ? UNWRAP_CODE_LABEL : WRAP_CODE_LABEL}
              onClick={() => {
                setWrapped((value) => !value);
              }}
              size="xs"
              tone={wrapped ? 'accent' : 'normal'}
            >
              <IconTextWrap size={14} stroke={1.9} />
            </FreeIconAction>
          ) : null}
          <CopyIconButton iconSize={14} label={COPY_CODE_LABEL} size="xs" text={text} />
        </Group>
      </Group>

      <div className={styles.body}>
        <pre className={cx(collapsed && styles.collapsed)} style={collapsedStyle}>
          {lineCount >= LINE_NUMBER_MIN_LINES ? (
            <span aria-hidden className={styles.gutter} data-code-chrome="">
              {lineNumberText(lineCount)}
            </span>
          ) : null}
          <div className={styles.scrollWrap} ref={edgeRef}>
            <div
              className={cx(styles.codeScroll, wrapped && styles.wrapped)}
              ref={scrollRef}
            >
              {codeProps === null ? (
                children
              ) : (
                <code className={codeProps.className}>{codeProps.children}</code>
              )}
            </div>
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
          style={TOGGLE_STYLE}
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
