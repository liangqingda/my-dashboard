# FreeMarkdown

全站唯一的 **Markdown 渲染层**：把 Markdown 原文渲染成节点。它只负责「渲染成什么样」，
排版、目录、筛选、编辑、弹窗外壳都归调用方。

## 它锁了什么

- **渲染栈**：`react-markdown` + `remark-gfm`（表格、任务列表、删除线）+ `rehype-raw`（行内 HTML）
  + 自己的代码着色步骤（`utils/syntax-highlight.ts`，引擎用 `lowlight`），插件表在 `constants.ts` 里
  固定一份引用，别处不再各自配一套；
- **只按内容重解析**：组件吃 `markdown` 一个字符串并 `memo`，同一份内容重复渲染直接复用上次结果
  （长文档整篇解析要几十毫秒）；调用方不必再包 `useMemo`，也不要为了「优化」把原文切成段分别渲染。

## 它不管什么

- **排版与样式**：不输出 `className`、不带 `.prose`；正文容器、字号、行高由调用方给
  （`MarkdownPreviewModal` 的 `.prose` 就是这种用法）；
- **目录、筛选、编辑、锚点跳转**：都要原文之外的语义，留在调用方（预览弹窗、编辑器）；
- **弹窗外壳**：要开窗阅读走 `MarkdownPreviewModal`，不自己拿 `FreeMarkdown` 拼 `FreeModal`。

## 链接：外链新标签打开，双链内部接管

正文里每个带 `href` 的 `<a>` 都由渲染链补上 `target="_blank"` 与 `rel="noopener noreferrer"`
（`utils.ts` 的 `openLinksInNewTab`，排在 `rehypeRaw` 之后，行内 HTML 里的链接也算）。
所以点资料链接、相对路径都不会把 dashboard 自己导航走；写在行内 HTML 里的 `target` 一并覆盖，
口径只有这一条，各调用方不用再各自处理链接点击。

双链 `[[分类:slug|原文]]`（`utils.ts` 的 `remarkWikilinks`）会被拆成 `note://` 内部链接：它不是可访问 URL，
不补新标签、不改地址栏，点击由预览弹窗按记录 id 交回调用方打开对应笔记；解析与命中都归调用方，
渲染层不认识笔记记录集。链接文字取 `|` 后面那段原文（没写就退回显示记录 id），表格单元格里的 `\|`
同样认——markdown 表格解析后竖线前可能留下反斜杠，正则一并吞掉，读者看到的还是原文。

学习笔记目录里的标准相对链接 `[标题](study/…/xxx.md)` 和 `[标题](grammar/…/xxx.md)`（`utils.ts` 同一个 `remarkWikilinks`）也转成
`note://` 内部链接：target 用文件相对路径，链接文字（标题）原样保留，点击由学习笔记预览弹窗按路径命中；
其余相对路径（`../`、`./`）仍按外链在新标签打开。
显示文字被反引号包成代码的不规范写法 `[[id|\`原文\`]]`（表格里竖杠写作 `\|`）会被 markdown 拆成
「开链文本 + inlineCode + 闭链文本」三个节点，单节点正则拼不回来；渲染前先用
`normalizeWikilinkBackticks` 把反引号从双链上剥掉、规范成 `[[id|原文]]`，再交给拆分插件，读者仍只看到原文。

跳过的链接：`href` 以 `#` 开头的同文档锚点（弹窗里的跳转 / 子区域预览，开新标签只会得到一张空页）、
`note://` 双链内部链接、没有 `href` 的 `<a id|name>` 锚点定义。

## 代码块着色

围栏带语言（`language-ts` 这类）的代码块由 `utils/syntax-highlight.ts` 拆成 highlight.js 的 token 类名
（`hljs-keyword`、`hljs-string`…）。颜色不在渲染层：`src/styles/global.scss` 按类名取
`--app-code-*` 令牌，浅暗两套同源。

- **引擎用 `lowlight`，不用 `rehype-highlight`**：后者把 highlight.js 的 `common`（37 门语言）静态打进
  产物，传 `languages` 只在运行时换注册表，`common` 照旧进包——预览弹窗那个 chunk 会被顶过 500 kB
  的告警线。自己挂 lowlight 后，产物里只有 `utils/syntax-highlight.ts` 列出的那十几门。
- **只认登记过的语言**：没写语言、或写了 `go` / `lua` 这类没登记的，原样输出，不开自动识别——纯文本块
  不该被猜成某门语言整块染色。加一门语言：import 它的 grammar，按规范名加进 `CODE_LANGUAGES`，
  `js` / `ts` / `sh` / `yml` 这些短写由 grammar 自带的 aliases 认。
- **认不认识只暴露一个判断**：`isCodeLanguageRegistered(token)`。渲染层要显示「未支持着色」这类提示时问它，
  不自己列一份语言名单——名单只在这里有一份。
- 行内 HTML 手写的代码块同样要写 `class="language-…"` 才着色。

## props

见 `index.tsx` 的 `FreeMarkdownProps`：

| prop | 说明 |
| --- | --- |
| `markdown` | 原文（唯一必传） |
| `components?` | 调用方补的节点覆盖（表格排版、代码块框体这类渲染之外的排版增量）；渲染栈（插件表）仍锁在本组件。覆盖对象要在模块级定义成常量：`memo` 浅比较 props，内联对象每次都是新身份，会冲掉缓存（本项目的合成点在 `MarkdownPreviewModal/utils/prose-components.ts`） |

## 边界

- 只读不改：组件不改写原文、不注入段落标记，要做高亮 / 锚点这类后处理时在渲染后的 DOM 上做
  （`MarkdownPreviewModal` 的 `useKeywordHighlight` 就是这种口径）；
- 不接第二套渲染器：页面里不要再直连 `react-markdown`，插件差异会让同一篇文档在两处长成两个样子。
