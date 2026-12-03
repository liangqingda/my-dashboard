# 菜单页与布局

侧边栏菜单项对应的页面必须套 `src/layouts/MenuContentLayout`，**新增菜单页同样适用**。
哪些页面算菜单页由 `Sidebar` 的 `navItems` 决定（见下文「校验机制」），不在文档里维护名单。
非菜单页（如 404）不受此约束。

## 侧栏分组

同一类页面收在可展开分组下（示例：「英语」下有「笔记」`/english/notes` 与「知识库」`/english/knowledge-base`）：

- 分组项（`NavGroupItem`）**不写 `to`**：它本身不是页面，写了 `to` 会被菜单页校验当成一条解析不到的路径
  直接报错；点击落点取第一个子项的 `to`，也就是点父项默认进这一组的第一个页面。
- 只有子项（`NavLinkItem`）写 `to: '…'` 字面量并落到 `<Route>`，校验据此推断页面目录。
- 分组默认展开，子项直接可见；右侧箭头是独立的开合按钮，可单独收起 / 再展开（展开状态不持久化）。

## 侧栏交互与外观

菜单行与预览弹窗的标题目录（`OutlineNav`）共用同一套行级状态：hover 走主色最浅一档、选中用重一档
并带左侧 2px 主色标线，展开 / 收起图标同为 120ms 淡色；令牌是 `src/styles/global.scss` 的
`--app-nav-row-*`，两处只消费、不各写一份底色与阴影。分组子项内缩一段并带一条 `--app-line`
引导线；分组行是「主区链接 + 右侧箭头按钮」两段：主区按链接语义（键盘可 Tab、Enter 进入第一个子页），
箭头是真按钮（可 Tab，`aria-expanded` 报开合）。

侧栏列宽固定为 184px（`SIDEBAR_DEFAULT_WIDTH`，与 AppShell `navbar.width` 同一档），**不支持拖拽改宽**。
展开态右边缘是收起热区（公共件 `PanelCollapseHandle`），点一下收成 52px 的图标轨（`SIDEBAR_RAIL_WIDTH`）：
标签、子项与 NavLink 的 body 占位节点隐藏，行内只留居中的顶层图标；收起态（图标轨 / 悬停浮层）顶部留一颗
还原按钮，固定展开后才隐藏。带二级菜单的分组默认全部展开，点父项进第一个子页，右侧箭头单独管开合。
指针停在轨道上时，导航以浮层临时铺回全宽、压在内容之上（Chrome 式悬停展开），指针离开即缩回；是否允许整栏
悬停由全局设置 `sidebarHoverExpand` 开关。关掉整栏悬停后改为单项 hover：叶子项浮出自身，分组浮出父项一行
（同样点入第一个子页）加上挂在引导线下的子项，层级与侧栏一致。
收起状态存 `app:sidebar`（应用级、不分页面，常量见 `src/layouts/BasicLayout/constants.ts`）。收起时正文
左内边距按轨宽让位，右侧补同宽让居中的 `max-width` 内容在整窗里保持对称；展开态右侧不加。窄屏（< `sm`）
侧栏是抽屉：收起按钮隐藏、收起偏好不生效，宽度交还 AppShell 的抽屉规则。展开 / 收起 / 浮层宽度直接写
AppShell 根元素的 `--app-shell-navbar-width` / `--app-shell-navbar-offset`（正文左内边距跟着走；
浮层展开时正文仍只让轨宽）。

## 页面目录、路由与菜单标题

三样东西指向同一个页面：`src/pages/<Page>/` 的目录名、`<Route path>` 的路由、`Sidebar` 的菜单
标题。**动其中之一，就把三处一次改齐**——校验脚本从导航项 `to` 反推页面目录（见下文「校验机制」），
路由改了目录没改会直接失败；标题改了而目录、路由还停在旧语义，则是校验看不见的半截改名。
非菜单页（404 这类）不参与分组段规则，目录自己说得清即可。

**`src/pages` 下平铺，一个页面一个目录**：`src/pages/<Page>/index.tsx` + `index.scss`。
分组不做成父目录（不建 `pages/English/Notes`），而是写进目录名前缀——分组关系只体现在侧栏与路由上。
页面目录里的子组件 / `hooks/` / `utils/` 是这一页的内部结构，不算另一个页面，也不各自成为菜单项。

**目录名 = `<分组><角色>` 两段 PascalCase。**

| 规则 | 说明 |
| --- | --- |
| 分组段与侧栏分组同名 | `English` ↔「英语」，脱离侧栏看目录也知道归哪一组 |
| 角色段是页面职责的名词 | `EnglishNotes`（笔记）、`EnglishKnowledgeBase`（知识库）；不用动词、不写缩写 |
| 分组只有一页时省掉分组段 | `Services` 这类单页分组不硬加前缀 |
| 泛名不许单独用 | `Notes`、`Review`、`Detail` 在 `pages/` 平铺里看不出归属和职责；一个分组从第二页起必须带分组段 |
| 一个目录只服务一个菜单页 | 不拿分组名占坑（`English` 不是「英语笔记」的合法目录名），第二个页面另开目录 |
| 页面之间可以共用视觉件，但不能互相 import | 分组标题、悬浮玻璃层这类跨页件上提到 `src/components`；调用方只从公共层取 |

**路由 = `/<分组 kebab-case>/<角色 kebab-case>`，角色段与目录的角色段同词根。**
`EnglishNotes` ↔ `/english/notes`，`EnglishKnowledgeBase` ↔ `/english/knowledge-base`。
不按菜单标题直译：中文名换一个英文说法就有好几种拼法（「知识库」可写 knowledge-base / review /
library），定一个就一直用它，别两套并存。

**菜单标题 = 用户视角的中文短名**（「笔记」「知识库」），不受目录名约束：目录名求「开发时能定位」，
标题求「用户能看懂」，但两者语义必须指向同一件事（目录写 `KnowledgeBase`、路由写 `/review`
就是拆成两个东西了）。

改名按这个顺序走完，缺一步就是半截改名：`git mv` 目录 → `App.tsx` 的 lazy import 与 `<Route>`
→ `Sidebar` 的 `key` / `to` → 全仓 grep 旧路径（`docs/`、页面 README、脚本注释）。旧路由直接删除，
**不留 `Navigate` 重定向**：本项目单人本地自用，历史收藏 404 可接受。

## MenuContentLayout 负责什么

1. 标题通过 `title` prop 传入（`ReactNode`）。标题样式固定在组件内（Mantine `Title order={2}`
   加统一字距），页面**不得**再自己写 `<Title>`、字号、字重。
2. 内容区内边距固定 `14px 12px`（同时留成 `--page-pad-y` / `--page-pad-x` 两个自定义属性：
   页面里要贴到页面边缘的部分用自己的负外边距抵掉它，别在页面里再抄一遍这两个值），标题与内容的
   间距、纵向排列由组件负责。页面 `index.scss`
   **不得**定义 `.page` 选择器，也不得设置页面级 `padding` / `height`。

   **内容区内部滚动的右缘与标题栏右侧按钮对齐**：`fill` 页面里滚的列表 / 表格 / 看板，右侧只让出
   一道**滚动条窄轨**（`--app-scroll-rail`，外壳按 `--page-pad-x` 递给内容区），滚动条浮在这道窄轨上、
   贴着窗口右缘。内容（以及铺在它下面那层底色块）的右缘因此落在页面右内边距那条竖线上，与标题栏按钮
   同一条边；滚动条不占内容宽度，也不再出现「内容比按钮缩进 16px」。
   - `ScrollArea`：根节点用自己的负右边距吃掉窄轨（`margin-inline-end: calc(-1 * var(--app-scroll-rail))`），
     再给 `styles.viewport` 的 `paddingInlineEnd` 同一档；**不要传 `offsetScrollbars`**（它按 `scrollbarSize`
     写死的让位会压过这个内边距，把内容推回 16px 外）。
   - 滚动区自己带底色时（示例：文件页网格那档凹槽底），让窄轨的换成**底色块**而不是底色块里的滚动区：
     底色块停在按钮那条线上、四角圆角才留得出来，滚动区（`ScrollArea` 根）再借 `--app-scroll-rail`
     多伸出一道，滚动条落在这道轨上、在底色块之外；视口右内边距给「底色块内边距 + 窄轨」
     （`calc(var(--app-scroll-rail) + <块内边距>)`），内容左右才等宽。反过来把底色块也顶到窗口边，
     圆角会被窗口切掉、整块看着像贴边。
   - 原生 `overflow` 容器：同样负右边距吃掉窄轨，`padding-right` 给
     `calc(var(--app-scroll-rail) - var(--app-scrollbar-size))`（窄轨里减掉滚动条那一格，内容才停在
     对齐线上），再用 `scrollbar-gutter: stable` 把这一格常留着，行分隔线不随滚动条忽隐忽现左右抖
     （示例：英语看板的列内滚动）。
   - 弹窗 / 编辑器内部的滚动区不在菜单页里，`--app-scroll-rail` 为 `0`，仍按 `--app-scroll-gap`（16px）
     让位，由 `global.scss` 的 `[data-offset-scrollbars]` 规则统一给；整页滚动（不传 `fill` 的页面）的
     窗口滚动条让位是同一档 `--app-scroll-gap`。
3. **整页高度固定占满视口、只有内部子区域滚动**的页面传 `fill`，高度由组件按
   `calc(100dvh - var(--app-header-height))` 计算，页面不要自己写高度或 `100dvh`。
   判断只看这一条；只是内容偏多、页面本身要随内容滚动的，不传 `fill`（示例：服务页）。
4. 标题右侧固定内置两个图标按钮：「刷新当前页面」（点下图标原地旋转并置 `aria-busy`，等页面通过
   `onPageRefresh` 订阅的取数结束再提示：成功「已刷新」、失败「刷新失败」、页面没有订阅刷新则「无需刷新」；
   **不要给这个按钮加 `loading`**——Mantine 会把图标换成小 Loader 并把按钮按 disabled 压暗，看起来像按钮没了）与「全屏 / 退出全屏」。
   两个按钮各挂一条快捷键：`R` 刷新、`F` 切换全屏（大小写都认，tooltip 末尾标注键位）；
   按键落点不在本页容器内（预览弹窗等浮层接管焦点）时放行，避免与浮层快捷键双触发。
   全屏状态按当前路由记在 localStorage
   （键为 `<页面标识>:fullscreen`，如 `english-notes:fullscreen`，拼法见 `docs/shared-utils.md` 的
   「存储键的命名」；各菜单页各自记住自己上次是否全屏），刷新页面重新
   进入后保持；只把页面根元素 `position: fixed` 铺满视口（覆盖顶栏与侧栏）来放大展示空间，
   页面内部结构与内容**不换一套**；再点一次、按 `F` 或全屏时按 Esc 退出（Esc 退出同时写回存储）。
   **页面不要再自己造这两个按钮，也不要在页面里写全屏逻辑**。
   页面内部某个部分要跟着全屏改形态（示例：文件页的待拖拽区平时盖住侧栏，全屏时改为就地占内容区
   一列、把列表挤到右边），读外壳导出的 `usePageFullscreen()`；**不要自己去读那份存储**——它只在挂载时
   读一次，按按钮改了状态不会跟着变，页面会停在按下去之前的形态上。
   读它的组件必须是**作为 `children` 挂进外壳的那一层**（示例：`FilesWorkspace`）：Provider 包在
   `children` 外边，页面组件本体是 Provider 的父级，在那里读只会拿到默认的 `false`（全屏后仍是非全屏形态）。
   全屏页面根是 `position: fixed` 且带 `z-index`，构成一个层叠上下文：页面内部要压在弹窗之上的浮层
   （示例：文件页的拖拽影像、飞行动画）得用 `<Portal>` 挂到文档级，写再高的 `z-index` 留在页面里也不管用。刷新时的加载占位
   `src/components/feedback/PageLoading` 按同一份存储（`@/utils/page-fullscreen`）提前判断：目标页是全屏
   就先铺满视口盖住外壳，避免页面 chunk 尚未挂载时先闪一下非全屏界面。
5. 页面自己的操作按钮通过 `actions` prop 传入，排在上述两个内置按钮之前；有页面按钮时，
   它们与内置按钮之间由外壳加一条竖向分割线。按钮组件就近放在该页面目录下
   （`src/pages/<Page>/<Button>/`）。（示例：服务页的「重启 agent」。）
6. 页面可选再挂快捷键回调：`onToggleFilter`（`S` 开合页面筛选面板）、
   `onToggleFavorites`（`C` 开合收藏面板）、`onNavigateParent`（`⌘↑` 回上一级目录）、
   `onEscape` / `onSpace`（收掉页面自己的临时状态；示例：文件页取消批量拖拽）；
   不传对应回调则该键不动作、也不拦默认行为。键位监听只在布局层 hook 里，业务页面不自写 `keydown`。
   页面要是把「自己认的键位」展示在设置面板里，清单收在页面自己的常量里并由面板直接读那一份
   （示例：文件页 `FILES_SHORTCUTS`，`FilesActions/SettingsPanel` 的「快捷键」组）——改键位必须同改，
   别在面板里另写一份文案。
7. 标题右侧的一组指标通过 `stats` 传入（示例：文件页的「存储 13.78 GB 可用 ｜ 内存 2.35 / 8 GB ｜
   交换 3.02 / 4 GB 已用 ｜ 压缩 2.05 GB ｜ 压力 中」）：每条是 `{ label, value, hint? }`，
   页面只按数据拼指标数组；标签的细描边小标签、悬停标签弹的解释（`hint`，光标切 `help`）、
   数值的弱化墨色（`--app-ink-soft` 再稀释一档）、条间竖向分割线与单值放不下时的尾部省略都由外壳统一
   （`FreeTruncatedText` / `Tooltip`），页面不要给这段内容再写样式，也不要另挂提示。
   标签只写名字，口径与常见错认写进 `hint`，不往标题行铺长句；要放进按钮或徽标请走 `actions`。

## 页面呈现

页面默认只展示文件名、标题这类索引信息；正文细节交给预览层（`MarkdownPreviewModal`，见
`src/components/modals/MarkdownPreviewModal/README.md`），视频交给视频预览层
（`VideoPreviewModal`）、图片交给图片预览层（`ImagePreviewModal`），不要把全文平铺在页面上，也不要在页面里自己接播放器。页面本身只做数据拼装与状态编排。

**列表数据已经整份在客户端时，就整份渲染**：不再做「首屏 N 行 + 滚动追加」，那只是把已经到手的
数据藏起来，还要多养一套量视口高度、追加行数、详情补渲染的逻辑。只有渲染量真成了瓶颈（上千行）
才考虑虚拟滚动，而不是用假分页掩盖。换筛选条件时把滚动位置拉回顶部、关掉详情，从新结果的第一条看起。
（示例：知识库摘要首屏一次取到，几百条、gzip 几十 KB。）

整份渲染只管 DOM 与交互不缺；**逐条的媒体不跟着整份常驻**——缩略图离屏要卸载、按瓦片档位取图，
单条成本与硬红线的口径见 `docs/memory.md`。

列表的关键词搜索只过滤**已经取到本页的摘要字段**，敲字即时生效；不要为此回服务端重查，也别为了
能搜正文把每条的正文一起拉下来——搜索是导航，不是全文检索。哪些字段算「摘要字段」由该页的
摘要结构决定（示例：标题 / 分类标题 / 记录 ID）。

## 新增一个菜单页

1. 在 `src/layouts/Sidebar/index.tsx` 的 `navItems` 里加导航项；
2. 在 `src/App.tsx` 加 `<Route>`，指向 `src/pages/<Page>/index.tsx`；
3. 页面用 `MenuContentLayout` 包住内容，只做数据拼装与状态编排；
4. 页面目录需要 `index.scss`（哪怕只是注释——结构检查要求两者成对）。

顺序不能反：先有导航项与路由，页面才自动纳入校验。

## 校验机制（`scripts/check-structure.mjs` 的 `checkMenuPages`）

「哪些页面算菜单页」不靠手工白名单：脚本从 `Sidebar` 的 `navItems` 取路径，经 `App.tsx` 的
`<Route>` 解析到 `src/pages/<Dir>`，解析不到的页面自动跳过；某条侧边栏路径解析不到目录时
检查直接报错。因此新增页只要「加导航项 + 加路由」就会自动纳入，漏登记不会静默放过。

检查内容：页面是否用了 `<MenuContentLayout>`、`index.scss` 是否残留 `.page` 选择器。
由 `pnpm lint` 执行，不合规直接失败。
