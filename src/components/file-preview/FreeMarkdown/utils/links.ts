/**
 * FreeMarkdown 渲染栈的插件：外链统一在浏览器新标签打开；双链（`[[id|原文]]`）与
 * 学习笔记索引里的 `[标题](study/…/xxx.md)` 相对路径链接都解析成内部链接。
 *
 * 外链这一件只做这一件，所以挂在渲染链上（`constants.ts` 的 `REHYPE_PLUGINS`），不换
 * `components={{ a }}`：换渲染器等于在 `FreeMarkdown` 之外再长一套链接行为，
 * 预览与其它渲染面就会漂。写在行内 HTML 里的 `target` 也一并覆盖——口径只有一条。
 *
 * 同文档锚点（`href` 以 `#` 开头）与内部链接跳过：锚点是弹窗里的跳转 / 子区域预览，
 * 内部链接由预览弹窗接管点击；补成新标签只会打开一张空页。没有 `href` 的 `<a>` 也不动。
 *
 * 改树的方式是「有变化才复制」：链接节点换一份带 `target` 的，其余节点原样返回，
 * 正文没链接时整棵树一个对象都不新建。
 */

import { defaultUrlTransform, type UrlTransform } from 'react-markdown';

/** 双链链接的自定义协议前缀：内部识别用，不是可访问 URL */
export const NOTE_LINK_SCHEME = 'note://';

/**
 * 双链：`分类:slug`（字符集与记录仓库的 `ID_RE` 同一口径，slug 可以带 `/` 分子目录，
 * 例如 `database:explain/toast-storage`），`|` 后面是给读者看的原文。
 * 表格单元格里分隔符写作 `\|`，markdown 表格解析后竖线前会留下反斜杠，这里一并吞掉。
 */
const WIKILINK_RE =
  /\[\[([a-z][a-z0-9-]*:[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*)(?:\\?\|([^[\]\n]+))?\]\]/g;

/** mdast 节点的最小形状：只够拆双链，其余字段不碰 */
type MdastNode = {
  type: string;
  value?: string;
  url?: string;
  children?: MdastNode[];
  data?: { hProperties?: Record<string, unknown> };
};

/** hast 里这一段够用的最小形状：只认元素名、属性与子节点 */
type HastNode = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

/** 这些父节点里的文本不再拆双链：避免嵌进已有链接 / 代码块造成嵌套链接 */
const SKIP_PARENT_TYPES = new Set(['link', 'inlineCode', 'code']);

/** 学习笔记相对路径：`study/<领域>/<slug>.md`，目录与文件名允许中文、短横线、下划线 */
const STUDY_PATH_RE = /^(?:study|grammar)\/[A-Za-z0-9_\u4e00-\u9fff/-]+\.md$/u;

const textNode = (value: string): MdastNode => ({ type: 'text', value });

const wikilinkNode = (target: string, label?: string): MdastNode => ({
  type: 'link',
  url: `${NOTE_LINK_SCHEME}${target}`,
  data: { hProperties: { className: 'noteLink' } },
  children: [textNode(label?.trim() || target)],
});

/**
 * 学习笔记索引链接：转成双链同款内部链接，target 直接用文件相对路径；链接文字（标题）原样保留。
 * 路径含中文，URL 先编码；点击侧 `getClickedNoteTarget` 解码还原。
 */
const studyLinkNode = (path: string, children?: MdastNode[]): MdastNode => ({
  type: 'link',
  url: `${NOTE_LINK_SCHEME}${encodeURIComponent(path)}`,
  data: { hProperties: { className: 'noteLink' } },
  children: children ?? [textNode(path)],
});

/** 一段拆出来的文本：`target` 非空就是双链段（`label` 是显示文字），否则是普通文本段 */
type Segment = { value: string; target: string | null; label?: string };

/** 把一段文本按双链切成普通文本段与目标段；没有双链时只有一段普通文本 */
const splitWikilinks = (value: string): Segment[] => {
  const matches = [...value.matchAll(WIKILINK_RE)];

  if (matches.length === 0) {
    return [{ value, target: null }];
  }

  const beforeTargets = matches.flatMap((match, index) => {
    const { index: matchStart } = match;
    const previousEnd =
      index === 0 ? 0 : matches[index - 1].index + matches[index - 1][0].length;
    const plainHead =
      matchStart > previousEnd
        ? [{ value: value.slice(previousEnd, matchStart), target: null }]
        : [];

    return [...plainHead, { value: match[0], target: match[1], label: match[2] }];
  });

  const lastMatch = matches[matches.length - 1];
  const trailingStart = lastMatch.index + lastMatch[0].length;
  const trailing =
    trailingStart < value.length
      ? [{ value: value.slice(trailingStart), target: null }]
      : [];

  return [...beforeTargets, ...trailing];
};

/** 递归映射正文树：子节点照常往下走；命中文本节点就在父节点这一层替换成链接节点 */
const mapNode = (node: MdastNode): MdastNode => {
  if (node.children === undefined) {
    return node;
  }

  const children = node.children.flatMap((child) => {
    if (
      child.type === 'link' &&
      typeof child.url === 'string' &&
      STUDY_PATH_RE.test(child.url)
    ) {
      return [studyLinkNode(child.url, child.children)];
    }

    if (
      child.type === 'text' &&
      !SKIP_PARENT_TYPES.has(node.type) &&
      child.value !== undefined
    ) {
      const segments = splitWikilinks(child.value);

      if (segments.some((segment) => segment.target !== null)) {
        return segments.flatMap((segment) =>
          segment.target === null
            ? [textNode(segment.value)]
            : [wikilinkNode(segment.target, segment.label)],
        );
      }
    }

    return [mapNode(child)];
  });

  return { ...node, children };
};

/**
 * 容错规范化：显示文字被反引号包成代码的不规范双链 `[[id|`label`]]`（表格里竖杠写作 `\|`）
 * 会被 markdown 拆成相邻的开链文本、inlineCode、闭链文本，单节点正则拼不回来；这里先把反引号
 * 从双链上剥掉、规范成 `[[id|label]]`，交给 `remarkWikilinks` 拆分。只动双链语法，不改写正文。
 */
export const normalizeWikilinkBackticks = (markdown: string): string =>
  markdown.replace(
    /\[\[([a-z][a-z0-9-]*:[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*)\\?\|`([^`]+)`\]\]/g,
    '[[$1|$2]]',
  );

/** remark 插件：把正文里的 `[[id|原文]]` 拆成内部链接节点 */
export const remarkWikilinks =
  () =>
  (tree: MdastNode): MdastNode => mapNode(tree);

/** 这条链接要不要开新标签：同文档锚点、空 `href` 与双链内部链接留在本页 */
const opensInNewTab = (href: unknown): boolean =>
  typeof href === 'string' &&
  href !== '' &&
  !href.startsWith('#') &&
  !href.startsWith(NOTE_LINK_SCHEME);

/** 递归一遍树：链接补 target / rel，子节点照同一口径处理 */
const applyNewTab = (node: HastNode): HastNode => {
  const children = node.children?.map(applyNewTab);
  const isLink = node.tagName === 'a' && opensInNewTab(node.properties?.href);

  if (!isLink) {
    return children ? { ...node, children } : node;
  }

  return {
    ...node,
    properties: {
      ...node.properties,
      target: '_blank',
      rel: ['noopener', 'noreferrer'],
    },
    children,
  };
};

/** rehype 插件：由 `react-markdown` 在解析后、渲染前调用 */
export const openLinksInNewTab = () => (tree: HastNode): HastNode =>
  applyNewTab(tree);

/**
 * URL 清洗：`react-markdown` 默认只放行 `http(s)/irc(s)/mailto/xmpp` 协议，其余协议会被
 * 清空成 `href=""`；双链的 `note://` 是内部识别用的自定义协议，必须原样保留。其余 URL 仍走
 * 默认清洗，不在这里另放一套协议白名单。
 */
export const transformMarkdownUrl: UrlTransform = (url) =>
  url.startsWith(NOTE_LINK_SCHEME) ? url : defaultUrlTransform(url);
