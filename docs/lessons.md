# 常见问题经验积累

开发与自审中反复出现、工具规则兜不住、容易返工的小坑；每条直记现象与落点，处理完即补。
新条目按出现顺序追加，不展开事故复盘。

**通用判据不在本文件**：嵌套点击、hover 命中区、开合时序、折叠动画、层叠上下文、Provider 边界、
跨列对齐一律按 `best-ui-interactions` 执行；本文件只记本项目已发生的具体触发点与落点。

## 收录标准

按 `best-docs`「经验记录」一节的四问与条目形状执行，本文件只记本项目已发生的触发点与落点。
本仓点名：`eslint` / `check-structure` 等工具能拦的（命名、行数、越层、省略号归属）不记；
一次性业务决策、某页面专属规格归对应 `docs/` 或组件 `README.md`。

## 条目

| 场景 | 现象 | 修法 / 判据 |
| --- | --- | --- |
| 全局通知（`Notifications`）与置物架窗口 / 架条 | 截图成功这类提示看起来闪了一下却读不到，被窗口或架条整片盖住 | 通知走 `src/shelf/constants.ts` 的 `NOTIFICATION_Z_INDEX`（1030），必须压过窗口（1000）、架条（1010）与窗内弹层（1020）、低于二次确认（1040）；新增全站浮层先查 `src/shelf/README.md` 层级表，别在 `main.tsx` 或业务里写数字 |
| 异步内容的弹窗开窗动画 | 同一扇窗「先完整露一屏终态 → 消失成小框 → 再从图标长出」：身份按 loading 摇摆（加载中不带架窗标记、正文到位才带上），开窗动画被跑了两趟，第一趟中途 `cancel()` 后宿主重播；把闪归因于骨架 / 网速 / 等数据都不对，页面里点开的窗慢网络也不闪就是反证 | 一扇窗同一时刻只有一个身份：架窗标记（`ShelfWindowMotionContext`）跟着挂载走、不跟 loading 走，开窗动画只有 `FreeModal` 那一趟，宿主不插手第一次打开（见 `src/shelf/README.md`「第一次打开」）。骨架仍要同构、关呼吸，但它是框内内容的事，不能拿来换时序：靠「等正文就位再起动画」只会多出一趟身份切换，观感更差（判据见 `docs/ui-components.md` 的「弹窗加载态」）。排查这类问题看动画趟数（WAAPI 数量与被取消次数）而不是看骨架 |
| 点了置物架图标半天没反应 | 慢网络下点架里的图标，窗迟迟不出来；页面里点同一篇却即点即开。查下来不是取数，也不是骨架：窗的渲染器是 `loadShelfWindow` 动态 import，只在点击时才下载与求值（应用内打点：`bar-click → activate` 中间 98ms 全在这一句），而页面里那份代码早就随页面进来了 | 架里已有条目就在应用挂载时按 `kind` 预取渲染器（`prefetchShelfWindows`），点击只剩挂载；别用「图标转圈」代替——等待本身不该存在。判断这类卡顿先看「点击到组件首次渲染」之间有没有 await / import，而不是先怀疑网络取数 |
| 按名恢复一扇异步取数的窗 | 点了要等一会儿才出内容，中途骨架消失、正文区先闪一句「这篇不在仓库里」的占位：摘要列表回来才按名去取正文，两个请求串行，中间那段既不算加载也没有正文 | 按名直接取正文，别让伴随数据（列表 / 位置 / 范围）挡在前面；正文响应自带摘要，回来再补。加载态从打开那一刻亮、压到正文到位为止，不留「骨架消失但正文未到」的缝（判据见 `docs/ui-components.md` 的「弹窗加载态」） |
| 设置项是「列宽基准」而不是最终尺寸（列数按容器宽折、余量 `1fr` 均分） | 相邻档位落进同一个列数里，列宽一模一样：216 → 248 值变了、画面没变，看着像设置坏了 | 换档必须让列数变：档距要大于那一档附近的量化步长，而这个步长越往大档越大，所以档距不能等距（本项目瓦片宽度 5 档，小档跨 30px、大档跨 60px）。只换 UI 不解决，改完按「任意一档换过去列数必变」逐档验一遍 |
| 关窗落点要判断「窗里换没换过内容」 | 没换过内容的窗关掉，缩回的不是点下去的那一点（落在比按钮宽一圈的行 / 瓦片外框上）；只有换过篇时才该按现在这一条查页面那一格 | 判断依据是「开窗那一刻的那一条」与「此刻的那一条」：开窗时记下的内容键必须**在同一提交里先于开窗 effect**就位——用被动 `useEffect` 同步 ref 会读到上一趟的值（常是 `undefined`），一律被判成换过篇；改用声明在开窗 effect 之前、依赖同键的 `useLayoutEffect`。另外「淡出收场」的关闭路径不能把「此刻那一条」改写成窗挂着的图标（那是收进图标才需要的口径），否则窗口按页面口径关掉时永远判成没换过篇，切到第二条再关会缩回第一条 |
| 页面内容区右缘与标题栏按钮不齐 / 底色块顶到窗口边 | 列表行尾、表头、凹槽底比右上角那排图标缩进一截；或反过来，凹槽底一路顶到窗口边、圆角被切掉 | 滚动条不占内容宽度，让窄轨的是**停在按钮那条线上的那一层**：不带底色的滚动区让它自己吃 `--app-scroll-rail`；带底色的（示例：文件页那档凹槽底）让底色块停在对齐线上、滚动区再借这一档往外多伸出去，视口右内边距给「块内边距 + 窄轨」，滚动条才落在底色块之外。给滚动条平白留 16px 等于把内容整片往左推，不解决对齐（细则见 `docs/pages.md`「MenuContentLayout 负责什么」） |
| 浏览器整屏（Fullscreen API）里的 `Esc` | 按 `Esc` 只退全屏、弹窗还开着，像「全屏里 Esc 失效」；把全屏时的 `closeOnEscape` 关掉更坐实 | 整屏里的 `Esc` 被浏览器拿去退整屏，页面收不到 `keydown`（Keyboard Lock 除外），只能从 `fullscreenchange` 反推：仍归这一扇窗的会话、又不是自己主动 `exit`，就记一次用户 Esc（`useBrowserFullscreen` 的 `userExitTick`），外壳按同一条 Esc 口径收场；主动退出（按钮 / `F` / 收起 / 关窗）不计数 |
| 同一设置出现第二个入口（组件内设置面板之外，页面设置面板也放一份） | 各写一套读写就是这个值存了两份：改一处、另一处（以及开着的同类弹窗）都不跟，刷新后才对上，看起来像设置没生效 | 值只存一份，键、单项写入与页内广播收进 owner 的 `utils/`，第二个入口只用 owner 导出的单项 hook（读同一字段 + 听广播），页面 hook 只转一道。判据：全仓 grep 这个字段名，写入路径只能有一条 |
| 改了 `scripts/vite/` 或 `server/` 中间件 / 新增 `/api` 路由 / 给已有接口加字段，preview 下点新接口 | 新路由的 POST 回 405「不支持的请求方法」，同路径 GET 却能落到目录列表；或契约页误报「契约 v4 / 本项目 v3」、点「重新读取」一直不好使；或新加的返回字段（如 `study` 索引的 `orders`）页面永远拿不到，依赖它的切换看着「点了没反应」；dev 下正常 | preview 进程不热更新插件源码，旧进程还挂着改前的路由表 / 旧版契约常量 / 旧版索引组装逻辑；重启宿主进程（`launchctl kickstart -k gui/<uid>/com.mydashboard.preview`，KeepAlive 自动拉起），再 `curl -sk https://127.0.0.1:4173/api/<路径>` 确认新字段真在回报里。`dist/` 前端改动刷新即生效，中间件 / 插件 / 接口源码改动必须重启 preview，两者别混；前端「切了没变化」先看接口有没有那个字段，别先改组件 |
| 表格固定列铺静态行底压掉行 hover | 为固定列给 `tbody tr` 铺 `--app-bg` 静态底后悬停不再高亮：静态底特异性压过 Mantine `tr[data-hover]:hover`；同一道底也压了文件页拖拽落点 / 待拖拽行的状态底色 | 静态底保留给固定格 `inherit`，交互态借 `tr[data-hover]:hover` 更高权重让出来（`src/components/tables/FreeTable/index.scss`）；新增静态底色先比特异性，通用判据见 `best-ui-interactions`「样式作用域与覆盖优先级」 |
| 全局选择器（第三方固定类名、`data-*` 属性）写进新开的 `.scss`；或核对产物时只 grep `dist/assets/index-*.css` | 规则写完、`pnpm build` 也通过，页面上一点效果没有：`src/` 下除 `global.scss` 的 `.scss` 都被隐式 CSS Module 哈希，`.hljs-keyword` 这类固定类名对不上；只查 `index.css` 又会得出「类名 0 命中、样式没落地」，因为懒加载 chunk 的 CSS 各自一份（`MarkdownPreviewModal-*.css`、`Files-*.css`…） | 全局选择器一律写 `src/styles/global.scss`（`check-structure.mjs` 已限制该目录只允许 `global.scss` / `vendor.css`）；核产物按「这条样式属于哪个 chunk」查：`grep -l <类名> dist/assets/*.css` 找命中，再对照 `dist/index.html` / chunk 的 `import` 确认生效版本，别拿历史哈希文件当结论 |
| 几十列的宽表挤成一团、右侧列被硬裁却不出横向滚动条 | 表格已按采样内容算宽、也给了总宽 `min-width`，`ScrollArea` 也开着 `scrollbars="xy"`，但视口 `clientWidth` 等于 `scrollWidth`（实测 3466 / 3466），永远没有横向溢出；同一时刻页面可见宽只有 700 上下 | 根因在承载链的横向 flex：`min-width: auto` 让每个 item 的自动最小尺寸取内容宽，宽表把 `.content → .body → .tab → .tableWrap → 外框` 整条链一起撑到表格宽，超宽部分被页面 `overflow: hidden` 裁掉。给 `src/pages/DatabasesPostgres/index.scss` 的 `.content` 补 `min-width: 0` 即恢复。判据：量视口 `clientWidth` 与 `scrollWidth` 是否相等——相等就说明容器先被内容撑开了，别去改表格或 ScrollArea |
| 滚动区（`ScrollArea`）横向、纵向各出现两条滚动条 | 自绘条（6px，圆角）与原生 thin 条并排、错开几像素，滚动时两条一起动；不只是表格，目录树这类同样双份 | 组件库写在视口上的 `scrollbar-width: none` 落在 `@layer` 内，被 `global.scss` 无 layer 的 `* { scrollbar-width: thin }` 整条压过（无 layer 优先于 layer，跟特异性无关）；标准属性一生效，Chrome 又忽略组件库那条 `::-webkit-scrollbar { display: none }`。修法是在 `global.scss` 用 `[data-scrollarea-viewport]` 把原生条关掉。判据：量视口 `scrollbar-width` 计算值应为 `none`，看到 `thin` 就是被压回来了（口径见 `docs/ui-components.md`「滚动区滚动条口径」） |
| 改一扇窗里某个键位的去向（方括号 `[` / `]`、`←` / `→`） | 键位改完了、按得动，提示还是旧口径：header 的 `shortcutHint`、视频设置面板的速查行、tooltip 里的「（`[`）」各写一份；注释也常留在旧口径上（架窗那条写着「方括号仍留给窗内内容翻篇」，代码里 `navKeys: false` 早就把它关了），后来的人按注释改回去 | 键位去向只由 `FreeModal` 一处定：架窗按 `origin: 'shelf'` 传 `navKeys: false` + `bracketNav` / `arrowNav`（`hooks/useModalShortcuts.ts`），提示面跟着改四处——`useShelfNav` 的 `shortcutHint`、`VideoSettingsPopover` 的 `shelfRows`、`useVideoStepNav` 的 `bracketHint`、各 README / `src/shelf/README.md`；改完 grep 这个键的字符（`[`、`⌘←`）确认没有旧句子剩下 |
| 全仓改一个自造术语的英文标识符（`dock` → `shelf`）；或新名已被仓库里的另一个概念占用 | 机械替换会误伤同名技术名词：`highlight.js/lib/languages/dockerfile` 与 `ProseCode` 的语言名 `docker` 被改成 `shelferfile` / `shelfer`，只有 `pnpm lint` 的 `import/no-unresolved` 抓得住；同时 `Shelf` 早被「步进格子」（即后来的 `StepRange`）占用（`useDockShelf` / `dockStepShelf`），直接替换会得到 `useShelfShelf`，`const shelf = useShelf(...)` 还会变成自引用 | 动手前先摸三件事：目标词的**全部形态**（裸词 / 前缀 / 派生词 `docked`、`dockable`——英文正词用 `shelved`、`shelvable`）、**技术名词豁免名单**（`dockerfile`、`docker`、macOS 系统 Dock、`server/` 里指系统概念的注释）、**新名是否已被占用**（占用就先把旧概念改名，这里改成了 `StepRange` / `StepList`）。替换按「长的特例 → 派生词 → 裸词 → 中文」单向跑，跑完必须 `pnpm lint`（路径被改错只在这一条链上暴露）+ 反向 grep 残留，且 **`tests/` 要单独 grep 一遍**：`tsc` 的 include 不含 tests，导出改名漏在测试里时 typecheck / lint / build 全绿，只有 `pnpm test` 会炸；局部变量与新概念同形时会撞成自引用，替换前先改成中性名字（`stepEntries`）
| 用 `spawn` 跑系统命令、再解析它的输出（`security find-identity`、`xcodebuild -showBuildSettings` 这类） | 解析结果永远是空数组，功能静默退化（「没办过授权」「没有可用身份」）：`stdio` 只给 stderr 开了 `pipe`、stdout 是 `ignore`，而这类命令把结果打在 stdout；退出码 0、没有任何报错，看着像命令什么都没输出 | 要解析的命令两个流分开 `pipe`（`StepResult` 同时带 `stdout` 与 stderr 的 `output`）：stdout 用来解析、stderr 用来挑失败原因；解析不到时把那条命令原样在终端跑一遍，对一下两个流各自落在哪里 |
