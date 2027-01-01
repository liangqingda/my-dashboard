# MenuContentLayout：菜单页骨架

菜单页只有这一层骨架：`BasicLayout`（应用外壳）→ `MenuContentLayout`（菜单页骨架）→ 页面自己。
什么时候该提一层 layout、什么情形不该提，判据写在 [`docs/pages.md`](../../../docs/pages.md)「什么时候该提一层 layout」；
本文件只锁这一层自己负责什么、页面能给它什么。

1. 标题通过 `title` prop 传入（`ReactNode`）。标题样式固定在组件内（Mantine `Title order={2}`
   加统一字距），页面**不得**再自己写 `<Title>`、字号、字重。
2. 内容区内边距固定 `14px 12px`（横向值取全局令牌 `--app-page-pad-x`，纵向留成本地
   `--page-pad-y`；两者同时挂成 `--page-pad-x` / `--page-pad-y` 自定义属性：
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
   `calc(100dvh - var(--app-shell-header-offset, var(--app-header-height)))` 计算，页面不要自己写高度或 `100dvh`。
   顶栏实际高度由组件库按 rem 折算（根字号是 `clamp(14px, … , 18px)`，大屏约 17.3px，顶栏因此 47.5px），
   `--app-header-height` 那档写死的 44px 会短 3~4px——差出来的这一截把文档顶得比窗口高，
   页面级滚动条就常驻；所以基准取 AppShell 自己的 `--app-shell-header-offset`（全屏时归零）。
   判断只看这一条；只是内容偏多、页面本身要随内容滚动的，不传 `fill`（示例：服务页）。
4. 页面在左侧立一块**固定**面板（示例：文件页的待拖拽区）时传 `leadingInset`：外壳给正文（含标题行）
   加一条 `padding-left`，让开的宽度就是 `--page-lead-width`（面板宽度，定义在 `.page` 上）——
   面板自己 `position: fixed` 立在侧栏右缘，盖住的全是让出来的空位，正文不被压住；
   侧栏开合只挪面板自己，正文相对侧栏的位置不变，不会先跳一下再回来。
   面板宽、贴哪条边都由页面自己定，外壳只管让位；`fill` 页面里面板自己算 `calc(100dvh - var(--app-header-height))`
   的高度。让位是**布尔开关**，不传插槽：面板照旧挂在 `children` 里，跟页面同一棵子树。
5. **标题整块本身是刷新入口**：`UnstyledButton` 包住标题文字，与右侧图标按钮同一个 `refresh`，
   悬停 / 聚焦只把文字染主色、不铺底色，Tab 聚焦后 Enter / 空格同样触发；
   页面不要再自己给标题另挂点击。
   没有可重新读取的数据的页面传 `refreshable={false}`（现只有置物架页）：不画刷新那颗、标题退回纯文字、
   `R` 不动作——点下去只会弹「无需刷新」的按钮等于一个假入口，不如不给。
   标题右侧固定内置两个图标按钮：「刷新当前页面」（点下图标原地旋转并置 `aria-busy`，等页面通过
   `onPageRefresh` 订阅的取数结束再提示：成功「已刷新」、失败「刷新失败」、页面没有订阅刷新则「无需刷新」；
   **不要给这个按钮加 `loading`**——Mantine 会把图标换成小 Loader 并把按钮按 disabled 压暗，看起来像按钮没了）与「全屏 / 退出全屏」。
   两个按钮各挂一条快捷键：`R` 刷新、`F` 切换全屏（大小写都认，tooltip 末尾标注键位）；
   按键落点不在本页容器内（预览弹窗等浮层接管焦点）时放行，避免与浮层快捷键双触发。
   全屏状态按当前路由记在 localStorage
   （键为 `<页面标识>:fullscreen`，如 `english-review-notes:fullscreen`，拼法见 `docs/shared-utils.md` 的
   「存储键的命名」；各菜单页各自记住自己上次是否全屏），刷新页面重新
   进入后保持；只把页面根元素 `position: fixed` 铺满视口（覆盖顶栏与侧栏）来放大展示空间，
   页面内部结构与内容**不换一套**；再点一次、按 `F` 或全屏时按 Esc 退出（Esc 退出同时写回存储）。
   **页面不要再自己造这两个按钮，也不要在页面里写全屏逻辑**。
   页面内部某个部分要跟着全屏换一套排布时，读外壳导出的 `usePageFullscreen()`；**不要自己去读那份存储**
   ——它只在挂载时读一次，按按钮改了状态不会跟着变，页面会停在按下去之前的形态上。
   注意 Provider 只包在 `children` 里：页面组件本体是外壳的**父级**，在页面顶层读只会拿到默认的 `false`
   （全屏后仍按非全屏走）；得由页面里作为 `children` 挂进去的那一层读完再往下传。
   全屏页面根是 `position: fixed` 且带 `z-index`，构成一个层叠上下文：页面内部要压在弹窗之上的浮层
   （示例：文件页的拖拽影像、飞行动画）得用 `<Portal>` 挂到文档级，写再高的 `z-index` 留在页面里也不管用。刷新时的加载占位
   `src/components/feedback/PageLoading` 按同一份存储（`@/utils/page-fullscreen`）提前判断：目标页是全屏
   就先铺满视口盖住外壳，避免页面 chunk 尚未挂载时先闪一下非全屏界面。
6. 页面自己的操作按钮通过 `actions` prop 传入，排在上述两个内置按钮之前；有页面按钮时，
   它们与内置按钮之间由外壳加一条 `GroupDivider` 组间竖线。按钮组件就近放在该页面目录下
   （`src/pages/<Page>/<Button>/`）。（示例：服务页的快捷命令入口；只对列表内某一行有意义的操作
   不进标题栏，挂在那一行自己的操作位上，如 agent 行的重启 / 重连。）
7. **页面筛选项一律收进标题栏的筛选图标弹层**：列表 / 知识库页面的状态、分类、类型、关键词等筛选项，
   挂在 `actions` 里的 `FilterButton`（筛选图标）弹层中；不在正文顶部再铺一行外露筛选行
   （分段控件 + 下拉 + 搜索框排成一排）。面板本身无状态：条件由页面持有，面板只展示与回传；面板骨架走
   公共壳 `FreePanelBody` + 字段（`FreePanelField` / `FreeSelectField` / `FreeSearchInput` /
   `FreeCheckList`）+ `FreePanelFooter` 重置，筛什么由页面定。筛选入口同时挂 `onToggleFilter`
   （`S` 键开合，见下一条）；`FilterButton` 的 `active` 由页面判定「有没有条件生效」，生效时图标点亮、
   面板「重置」才可点。预览弹窗内部的正文筛选（`MarkdownPreviewFilterPanel`）是另一套，不算页面列表筛选。
   - **面板字段顺序**：关键词搜索固定第一档（打开即 `autoFocus` 直接打字），其余条件按状态 / 时间范围 /
     分类依次往下排，不把关键词压在面板底部。
   - **分类筛选一律多选**：走 `FreeCheckList` 全选行三态清单，勾满等于不按分类筛、全取消筛成空列表；
     不用单选 `Select` 下拉做分类过滤。
8. 页面可选再挂快捷键回调：`onToggleFilter`（`S` 开合页面筛选面板）、
   `onToggleFavorites`（`C` 开合收藏面板）、`onNavigateParent`（`⌘↑` 回上一级目录）、
   `onEscape` / `onSpace`（收掉页面自己的临时状态；示例：文件页取消批量拖拽）；
   不传对应回调则该键不动作、也不拦默认行为。键位监听只在布局层 hook 里，业务页面不自写 `keydown`。
   页面要是把「自己认的键位」展示在设置面板里，清单收在页面自己的常量里并由面板直接读那一份
   （示例：文件页 `FILES_SHORTCUTS`，`FilesActions/SettingsPanel` 的「快捷键」组）——改键位必须同改，
   别在面板里另写一份文案。
9. 标题右侧的一组指标通过 `stats` 传入（示例：文件页的「存储 13.78 GB 可用 ｜ 内存 2.35 / 8 GB ｜
   交换 3.02 / 4 GB 已用 ｜ 压缩 2.05 GB ｜ 压力 中」）：每条是 `{ label, value, hint? }`，
   页面只按数据拼指标数组；标签的细描边小标签、悬停标签弹的解释（`hint`，光标切 `help`）、
   数值的弱化墨色（`--app-ink-soft` 再稀释一档）、条间 `GroupDivider` 竖线与单值放不下时的尾部省略都由外壳统一
   （`FreeTruncatedText` / `Tooltip`），页面不要给这段内容再写样式，也不要另挂提示。
   标签只写名字，口径与常见错认写进 `hint`，不往标题行铺长句；要放进按钮或徽标请走 `actions`。
   指标里想表达「某一档筛选开着」用 `onToggle` + `active`（整条成为可点按钮），不要自己拼开关。
10. 标题右侧还能再挂一组**勾选项** `checks`（示例：置物架页的「全部展开」）：与 `stats` 同一行、
    同一档小字，排在指标之后、条间同样一条 `GroupDivider`。每条是 `{ label, checked, indeterminate?, onChange, hint?, disabled? }`，
    三档勾选态由页面按自己的状态算（全都开 → 选中、开了一部分 → 半选、全收起 → 未选），
    外壳只把新状态回传给 `onChange`，摊平还是收齐归页面。外观、热区与 `hint` 的 tooltip 走全站
    那一份 `FreeChoice`（`control="checkbox"`，`size="xs"`），页面不要自己拼 `Checkbox`。
    勾选 / 半选 / 未选的取色在本布局的 `index.scss`（`.check`）里压一档：组件库默认是
    「白底细框 + 主色实底白勾」，白底摆在灰绿标题行里像贴了张白纸、勾上又是一枚绿块；
    这里框底跟着这一行的面走（不铺白），未勾只留一圈与标签描边同档的细线，勾上 / 半选
    换成同档浅线色实底 + 墨色勾——只改这一处的取色，`FreeChoice` 自己的形态与别处分档取色不动。
    它表达的是「开合到哪一档」，不是一组选项里勾了哪些——需要「开 / 关立即生效」的开关仍用 `Switch`。
11. **下钻层级提现到地址栏 query**：本地文件页的所在目录、笔记 / 知识库页的分类层级都写进 URL，
    刷新 / 复制链接 / 新标签页能回到同一层。**打开的弹窗不进地址栏**（见下文）。
    - 层级走 `useTrailWithUrl(root, 'path', storageKey?)`（`CollectionGrid/hooks/useTrailUrl`），键链以 URL 为唯一持有处、
      编解码收口在 `@/utils/route-query`。传入 `storageKey` 时叠加一层本地兜底：地址栏没带该参数（从菜单
      重新进入、query 被清空）时挂载读一次 localStorage 里上次停留的层级，回来还停在原目录；层级变更同时
      写回本地，**地址栏带进来的层级也写**（置物架页段头这类直达链接不能只在当次生效，否则本地兜底还停在
      上次钻得更深的一层，离开再从菜单进这一页就退回旧位置）。地址栏一旦带了参数一律以地址栏为准，
      本地值只在挂载时兜底一次——与文件页「缺 dir → 本地记住的目录」同口径。
    - 层级下钻一律走默认 `push`（浏览器后退可逐层回退）：集合页分类层级与文件页目录同一条口径。
      文件页 `dir` 是当前目录的**唯一来源**——切目录（`openDir`）先 push 地址栏、取数由目录变化驱动，
      前进 / 后退 / 手改地址栏都跟着取数；落定时把地址栏 `replace` 成服务端扫描到的真实路径。
      地址栏缺 `dir` 时兜底顺序是「本地记住的目录 → 收藏第一条 → 主目录」，只在挂载时定一次；回主目录
      写占位值 `~`（`HOME_QUERY_VALUE`，真实路径要等中间件解析，`~` 不是合法绝对路径不会撞名），落定后换成真实路径。
      目录打不开（路径不在、盘已拔出）时把地址栏 `replace` 回上一个能打开的目录，不留一个打不开的链接。
    - **打开的弹窗 / 预览 / 详情只留内存态**：文件页三扇预览（图片 / 视频 / Markdown）、笔记页主预览、
      知识库详情、公考条目打开的那条记录都不写地址栏，也不做刷新 / 深链恢复——刷新后回到列表，链接分享出去
      只还原到层级（配合同一份 query 里的筛选）。双链引用层同理。置物架收起再打开靠 storage 里的快照恢复，
      与地址栏无关。视图形态、分组开关这类展示偏好仍留 localStorage，不进 URL。
    - **列表筛选条件也进 URL**，与下钻层级同一份 query：关键词 `q`、分类 `c`、时间范围 `r`、
      指定日期 `d`、复习状态 `u`、类型 `k`、文件类型 `t`、知识库状态 `s`（参数名一律压到一个字母，
      地址栏里真正占地方的是条件值）。缺省档不写参数；
      分类「一个都不勾」用 `*` 占位，与「没写参数 = 全选」区分开，避免刷新后把筛空悄悄还原成全部。
      改动一律 `replace`（敲关键词不攒历史栈），读写收口在 `@/hooks/useUrlFilterParam` 与
      `@/hooks/useUrlCategoryFilter`，编解码在 `@/utils/filter-query`；筛选不再落 localStorage。
    - **最小编码**：query 值只转义会截断参数或改变语义的字符（`% & = # ? + ,` 与空白、控制字符），
      `/`、`:`、`*`、中文一律原样保留——`encodeURIComponent` 那种整段编码会把文件页 `/Users/…/orm`
      的每个斜杠写成 `%2F`、层级键 `backend/orm` 写成 `backend%2Form`，链接白长三成且不可读。
      键链靠 `,` 分段：`encodeTrailKeys` 只拼裸逗号链、不预编码，危险字符由
      `buildQueryUrl` 统一编一次；`decodeTrailKeys` 先整串解一次码再按裸 `,` 切
      （先切后解会把被编成 `%2C` 的分隔符漏掉，整段链并成一个键）。链上的键本身不含裸 `,`。
      写地址栏一律走 `buildQueryUrl` 手工拼装：只替换目标参数、其余参数按 URL 上原来的写法原样带上，
      不用 `URLSearchParams.toString()`（它会把整份 query 重编一遍）。
      读参数取 URL 原值（`readRawQueryParam`）再自己解一次码（`decodeQueryValue`），
      codec 拿到的也是原值——先 `searchParams.get` 解一遍、再由 codec 解一遍是双解码。
    - **输入框筛选不随输入随搜**：关键词先落草稿（`@/hooks/useSearchDraft`），回车、焦点离开输入框
      或点清空才把条件提交出去；打字中途列表不重排。输入法组词中的回车只是上屏、不算提交
      （`FreeSearchInput` 用 `isImeComposing` 挡掉）。分类 / 范围 / 状态这类点选档位仍然即时生效。
      唯一例外是预览正文筛选：它本身就是「边输边数命中、Enter 跳下一个」，不套草稿口径。
    - 历史坑：`setSearchParams` 只接收 query 初始化值（对象 / `URLSearchParams` / 查询串），不能把带 pathname
      的整段 href 传进去——前导路径会被当成裸参数键编码进 query。现在这批写地址栏的地方已全部改成
      `useLocation` + `useNavigate` + `buildQueryUrl`，仓里不再用 `setSearchParams`。
