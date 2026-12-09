/**
 * 正文里的链接统一在浏览器新标签打开：给每个带 `href` 的 `<a>` 补 `_blank` 与 `rel`。
 *
 * 只做这一件事，所以挂在渲染链上（`constants.ts` 的 `REHYPE_PLUGINS`），不换
 * `components={{ a }}`：换渲染器等于在 `FreeMarkdown` 之外再长一套链接行为，
 * 预览与其它渲染面就会漂。写在行内 HTML 里的 `target` 也一并覆盖——口径只有一条。
 *
 * 同文档锚点（`href` 以 `#` 开头）跳过：那是弹窗里的跳转 / 子区域预览，
 * 补成新标签只会打开一张空页。没有 `href` 的 `<a>`（`<a id|name>` 锚点定义）也不动。
 *
 * 改树的方式是「有变化才复制」：链接节点换一份带 `target` 的，其余节点原样返回，
 * 正文没链接时整棵树一个对象都不新建。
 */

/** hast 里这一段够用的最小形状：只认元素名、属性与子节点 */
type HastNode = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

/** 这条链接要不要开新标签：唯独同文档锚点与空 `href` 留在本页 */
const opensInNewTab = (href: unknown): boolean =>
  typeof href === 'string' && href !== '' && !href.startsWith('#');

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
