# FreeModal

基础弹窗外壳：把 Mantine `Modal` 包成项目默认的「文档 / 详情阅读窗」长相——框体、紧凑 header、
正文工作区、全屏、翻页与计数，全站所有阅读类弹窗都基于它封装，不各自拼 `Modal`。

## 它锁了什么

- **框体**：`radius="md"`、`padding={0}`、遮罩走全站毛玻璃（`--app-glass-*` 令牌，
  `overlayTone` 分浅 / 深两档）、140ms fade；框体压一圈 `--app-line-strong` 细边与一道墨色软阴影，
  把窗从遮罩上托起来（全屏态清零边、阴影与圆角；header 那份上圆角也一起清，否则视口顶上会露出
  两只圆角）；
  **非全屏只有两档尺寸，都定在外壳里**（`frame`）：
  - `fill`（默认）：只有**从置物架图标打开的那一扇、且架条正露着**才铺满架条上方那一整块——
    上沿与左右**不留空、也不画边**（`MODAL_FILL_EDGE_GAP` 为 `0`，`.contentFill` 把上 / 左 / 右三条
    描边与四角圆角一起收掉，只留底边那条 1px 线），宽度铺到视口两侧（`.innerFill` 清掉组件库内层
    两侧的 5vw，否则 `max-width: 100%` 只能到 90vw），下沿让开「架条顶边 + 箭尖间距 + 箭头」
    （`MODAL_FILL_BOTTOM_GAP`），内层**贴着下沿摆**而不是垂直居中：框体底边到架条的距离每个窗
    都一样，内容本身矮的窗多出来的那一截落在上沿；
  - 其余都是**统一之前那一档**：上下留白同为 `MODAL_FIXED_GAP`（80px）、宽度走 `size`
    （默认 `min(1200px, 92vw)`）、框体居中、四边描边与圆角都在。`fill` 在页面里打开的、以及
    从图标打开但架条收起 / 架里空着的，都落这一档；`fixed` 与它同一套几何，只是高度随内容
    （上限同为非全屏可用高度，正文自己滚），给内容量确定、明显不多的窗（确认、短表单、快捷命令）。
  **架窗的尺寸跟着架条显隐当场变**：架条露面 → 铺满它上方那一整块，架条收起 → 退回居中旧档。
  判据 `useShelfBarShown` 与架条自己渲染时读同一份；全屏那一趟的收起 / 恢复置物架要与尺寸切换
  **落在同一次绘制**（置物架那边是 layout effect），否则退出全屏会先画一帧居中旧档再跳成铺满档，也是那一下闪。
  正文阅读窗的高度就是「视口高减去这一档的两条留白」，随视口自适应、不另设 px 硬上限；
  全屏时铺满 `100vw / 100dvh`。
  **铺满档只属于从图标打开的架窗**：页面里点开、被架窗接管的那一扇（从页面唤起）不占任何图标的位，
  是居中旧档、外观与页面弹窗一致；从图标打开的这一扇在架条露着时铺满、收起时退回居中，
  只有它多画一枚指着图标的箭头。
- **架窗底下那枚指着图标的箭头**：只有**从图标打开的**架窗画（`shelf.origin === 'shelf'` 且
  `useShelfWindowFromIcon`；页面里点开接管的那一扇不占任何图标的位，没有可指的格），全屏铺满时也不画。
  箭头由 `src/shelf/shelf-arrow` 在应用级统一渲染，换窗时沿用同一枚箭头并过渡到新位置。
  箭头读取框体实际背景色与下边框颜色，跟随主题变化。
  锚点纵向取框体布局值，横向取激活图标中心并限制在框体内。
- **配色分两层**（与页面外壳 `BasicLayout` 同一条口径，两个变量都在 `.content` 上打包下发）：
  header 与侧栏（业务侧的目录列）共用软底 `--preview-chrome`（`--app-surface-subtle`），
  正文区是画布纸 `--preview-paper`（`--app-bg`）；两层之间靠一条 `--app-line` 细线分界，
  业务弹窗不再各自挑底色。`frame="fixed"` 的小窗同样成立（没有侧栏时就是「header 一档、正文一档」）。
- **header**：紧凑版（上下内边距 6px，高度由行内最高按钮决定，约 41px），用 `.content .header`
  双类名压掉 Mantine 的 `min-height` —— 单类名会被它那套 padding / min-height 顶回来。
- **header 浮层与显隐**（`headerOverlay`）：只给媒体预览（图片 / 视频）这类「打开先看画面」
  的弹窗用——header 不再占正文上方一行，改为 absolute 浮在正文顶部（相对 `.content`，它同时充当
  定位祖先，否则浮层会爬到视口顶部、看着像全屏 header）；浮层走毛玻璃：半透明 chrome 渐变 +
  背景虚化，与播放器控制栏同一口径；隐藏时淡出上移、不接收指针事件，160ms 过渡。显隐由外壳跟指针算：
  打开即收起态，鼠标一动浮出、静止 1s 收起，指针停在 header 上不收起；
  **从暂停唤出回来（弹层关掉）时补排一次收起**：那一段没有指针活动，不补就会一直亮着，
  非得再晃一下鼠标才收；键盘唤出（`L` 开列表）没有指针可依，走 hook 的 `reveal` 当场亮出；
  `suspended` 暂停唤出（列表弹层 / 设置面板 / 二次确认开着时恒为可见）；`ignoreSelector` 圈掉
  「指针在里面活动不算唤出」的区域（如播放器控制栏）——指针一进去 header 当场收起、也不再排收起计时。
  **只有框体（`.content`）里的指针活动才算唤出**：外面那层遮罩不属于内容，非全屏时四周都是遮罩，
  在窗外挪鼠标不该把标题栏顶出来（`surfaceSelector`，外壳自己按 `MODAL_CONTENT_SELECTOR` 给）。
  两个选择器都从本组件导出（`MODAL_HEADER_SELECTOR` / `MODAL_CONTENT_SELECTOR`），业务侧要判断
  「指针在哪一层」时用它们，不要去挑 CSS module 的哈希类名。普通流 header 仍是实心 chrome 底。
- **header 里的按钮**：返回、翻页、全屏、收架与关闭都走 `FreeIconAction`（`size="sm"`、语气恒为 `normal`、
  tip 与 `aria-label` 同句，键位提示走 `tooltipLabel`），**外壳不自维护图标按钮样式**。
  组件库原生关闭按钮一律关掉（`withCloseButton={false}`），X 由 `CloseAction` 统一画在行尾。
- **header 的顺序与间距**：（可选）返回 → **组间竖线** → 翻页与计数 → 标题 → `headerActions` → **组间竖线** → `headerSecondary`
  → `headerTail` → **组间竖线** → `headerFixedLeading` → 收架按钮 → `headerFixedTail` → **全屏** → 竖线 → **X**。
  **全屏固定在整排最右**（只隔着关闭前那条分界）：窗口形态里最常用的一颗，所有弹窗同一位置；
  X 永远在最后一个位置，所有弹窗一致；`headerFixedTail` 落在**固定操作那一组里**，与收架按钮之间不另画竖线。
  `back` 只在叠在父弹窗之上的那一层给（见 props），位置固定在最左；返回与翻页是两件事
  （离开这一层 / 在这一层里翻），所以中间隔着竖线；没有翻页组时不画这条线。
  `headerActions` 里的按钮**彼此固定 8px 间距**（`.actions` 的 `gap: 8px`）：这是全站弹窗 header 操作的统一口径，
  业务侧直接铺自己的图标按钮，不要再包一层窄 gap 的 `Group` 去覆盖它。标题与右侧操作组之间恒留 20px
  （`.titleGap`），标题单行不换行、放不下才省略（hover 看全名），宽度再窄也压不到按钮上。
  三条竖线：一条分「第一组操作 / 第二组（`headerSecondary` 那一组，`headerTail` 也归它）」，
  一条分「页面定制操作 / 外壳固定操作（收录 + 全屏）」，一条分「操作区 / 关闭」；
  相邻两边有一边没内容（或没有关闭按钮）时那条不画，免得留孤线。
  **竖线只是分组的暗示**：12px 高——比 15px 的图标还短一截、远低于 22px 的按钮，
  `align-self: center` 与整排按钮同轴居中，两侧各留 4px（叠上 8px 的 gap 即各 12px）。
  **几何与颜色全站一份**，都在 `@/components/buttons/GroupDivider`：常规 header 取弱描线
  `--app-line`；图片 / 视频这种压在画面上的浮层 header（`headerOverlayOnMedia`）用
  `isOnMedia` 切到玻璃浅边 `--app-glass-edge`（浅 14% / 暗 10% 白）——深墨绿在画面上看不见，
  白线压在深色虚化画面上本来就比墨绿压在浅 chrome 上显眼，浮层这份不叠透明度（同样是「弱化、
  只作暗示」）。不许另写竖线的高度 / 间距，也别把它加到与按钮等高、调回实色——那就读成一颗按钮、
  或者一条把 header 劈两半的白杠。
  **自定义操作里要再分小组时用 `HeaderDivider/`**：它就是这条壳内竖线（固定按 `isOnMedia` 出线色），
  业务把几簇动作拼进 `headerActions`、在簇之间放它；判据是「一屏要三组以上动作、每组都要被线围住」，
  外壳的两个插槽只够两组。哪一簇不在时，连它前头那条一起不画。
- **收起到置物架 / 从置物架移除**（`shelf`）：只有传了描述符的阅读类弹窗才画这颗按钮，且固定排在 X 左边。
  判据是**窗里正在显示的那一条在不在架里**（`contentShelved`，口径按描述符 `id`），与窗挂在哪颗
  图标上无关：已收录时图标是 `IconWindowOff`、文案「从置物架移除」，点它只摘这一颗图标、窗不关；
  未收录时图标是 `IconWindowMinimize`，文案固定「加入置物架」：点一下只加条目、窗留在原地继续用（不关窗）。
  `disabled` 时置灰但保留位置。
  `useShelfMinimize` 负责「量框体 → 交给 Provider 编排动画」（收起那一档）、点图标恢复的登记与移除；
  登记里带 `origin`（页面弹窗 / 架窗）与 `dismiss`：同一内容改由架窗显示时，Provider 调 `dismiss` 把页面那扇
  就地收掉（不跑飞入、不动条目），同一内容只留一扇；`origin` 让恢复时挑对那一扇——点图标收起找架窗，
  接管找页面弹窗，两扇 id 相同时不会拿错。
  **单键 `M` 与这颗横线按钮同一动作**：已收录 -> 从置物架移除，未收录 -> 加入 / 收进并关闭（按系统设置），
  音视频窗也一样（静音只有播放器控制栏的音量按钮）。`origin: 'shelf'`
  再收起只回架、不执行 `onClose`，否则页面状态会留一半。**页面里点开接管的架窗例外**
  （`openedFrom: 'page'`）：它按页面口径关掉——框体缩回打开点（换过篇就是现在这一条那一格）、实例卸载、落回列表，
  条目留在架里但不进停泊表（`src/shelf/README.md`），关完就是回到页面而不是回到置物架。
  **页面弹窗只有置物架里已有当前内容那条**（口径按描述符 `id`）才算收录，Esc / 遮罩 / 行尾 X
  才按「关闭这一窗、条目留着」收场（页面状态按 `onMinimize` 口径；空格另按 `closeOnSpace` / `spaceAction`）；
  未收录的页面弹窗照常 `onClose`。
  收起动画的落点按**打开点**（换过篇才是现在这一条那一格），不飞向图标（见下面「开合动画」）。
  **归属**（窗挂在哪颗图标上，owner = `windowOwnerId`）只由开窗 / 装回内容决定，翻篇不改挂：
  横线「从置物架移除」摘的就是它挂着的那颗；展开时 Esc / 遮罩 / 行尾 X 缩回的是**窗里正显示的那颗**
  （在架里时），不在架里才先收成条目再缩回新图标。移除之后窗不跟着关：架里还有别的条目就切到下一项，
  只剩这一条才淡出收场。**页面里点开接管的架窗**与**收录后的页面弹窗**都只摘图标、窗留在原地、
  内容不换（`src/shelf/README.md`）。
  收录判断（`canRemove`）按 owner：架里还有它挂着的那颗就算已收录，翻篇不改变结论；
  条目的快照始终不动。
  **翻到置物架外时空格先装回自己那条**（与点那颗 hover 态的图标同口径，见 `src/shelf/README.md`），
  不收起、也不按 `spaceAction: 'close'` 真关；窗自己带空格去向设置的（视频预览）传
  `restoreOwnerOnSpace: false`，仍按设置走。
  **引用层（`shelf.reference`，架窗里临时看另一篇、header 带返回）不参与收录**：不画收架按钮、
  `M` 不动作，Esc / 遮罩 / 空格 / 行尾 X 只收掉这一层（回到下面那篇）。少了这一位，
  关闭会按「窗里正显示的那条不在架里」把被引用那篇收成新条目。
  `surfaceId` 同时是开合动画找框体的根节点 id：窗内翻篇后 `id` 跟着内容换，根节点仍按它。
  `data-shelf-surface` **只在 `opened` 时挂**：关掉的弹窗
  只卸载内容框、根节点还留在 DOM 里，空壳带着标记会让下一次开窗先量到空壳、开合动画被跳过。
  描述符从挂载起就是同一份、不随 `loading` 变：它一变，根节点的架窗标记与动画归属就跟着翻一次，
  同一扇窗会被当成两扇、开窗动画重播。正文加载中只是不许收起，用 `disabled` 表达。
  描述符契约与哪些弹窗不接见 `src/shelf/README.md`。

- **键盘口径统一在这里**（`hooks/useModalShortcuts`），业务弹窗不各自补快捷键：
  - `Esc`：与最小化图标同一口径——已收录的弹窗先收回置物架，未收录的 X / `onClose`；传了 `onRequestEscape`
    就改走这一套监听——先执行它、这一下不关窗（窗内还有一层模式时先退模式，如图片预览的裁剪态）。
    **浏览器整屏里这一下 Esc 收不到 keydown**（被浏览器拿去退整屏了），所以业务把
    `useBrowserFullscreen` 的 `userExitTick` 交给 `fullscreen.userExitTick`，外壳按同一个 Esc 口径收场：
    有 `onRequestEscape` 先执行它，否则 `closeOnEscape` 时关窗；按钮 / `F` / 收起 / 关窗这些主动退出不进计数。
    整屏因此不再单独改变 Esc 的意思：有内层模式 / 浮层在吃 Esc 时让位，其余一样按上面的口径收场；
  - **空格**：已收录时**收回置物架**（`onDismiss`，条目保留），否则按 `closeOnSpace` 关窗；传了
    `media.onTogglePlay` 时改为播放 / 暂停，不关窗；传了 `spaceAction: 'close'` 时改走 `onSpaceClose`
    （与行尾 X 同一口径：关闭这一窗，条目留着）。**窗内翻到置物架外时例外**：先装回这一窗自己的
    内容（与点那颗 hover 态的图标同口径），不收架、不真关；**这条只属于点图标打开的窗**——
    页面里点开接管的窗（`fromIcon` 为假）没有图标归属，翻到架外就是普通翻篇、空格照它自己的
    去向走；`restoreOwnerOnSpace: false` 的窗（视频预览）也不吃这条，空格仍按它自己的设置走。都会 `preventDefault` 掉浏览器「空格 = 点击
    当前焦点按钮」——焦点常留在 header 图标上，不拦的话按空格会莫名翻到下一条 / 切了全屏；
    `closeOnSpace` 默认跟随 `closeOnEscape`；
  - **`[` / `【` 上一个；`]` / `】` 下一个**：有 `nav`、未禁用、且 `navKeys` 没关时。
    **点图标打开的置物架恢复窗传 `navKeys: false` + `bracketNav`**：方括号不翻内容，改走
    `bracketNav` 与 `←` / `→` 同一条路切置物架条目（那类窗的内容翻篇只剩选集，视频在
    `arrowMode: nav` 时还有控制栏箭头）；方向键被媒体占去时方括号照样切。
    页面里点开、由架窗接管的窗不算架窗口径（`openedFrom: 'page'`），方括号照常翻
    页面这份内容；
  - **`←` / `→`**：传了 `onSeek` 就整组交给它（视频快进 / 后退），压过翻篇与「切置物架条目」——
    这类窗的翻篇只剩方括号；没给 `onSeek` 的置物架窗口才用方向键切
    置物架条目（`arrowNav`，全屏里也照旧）；普通弹窗默认同方括号翻篇；页面里点开接管的架窗与普通弹窗同一口径
    （方向键翻内容，切架条目仍走 `⌘←` / `⌘→`）。视频预览按「播放中 / 全屏」动态给 `onSeek`，
    所以架窗里暂停时方向键仍归切架条目；
  - **`F`**：切换全屏（给了 `fullscreen.onToggle` 就生效；`showToggle: false` 只是不在外壳画按钮，快捷键仍保留）；
  - **`M` 切置物架**（能收架的窗）：已收录 -> 从置物架移除、未收录 -> 加入，与 header 横线同一动作；
    音视频窗同样吃这个键（静音只剩播放器控制栏的音量按钮），业务 `extraKeys` 里写了 `M` 时更优先；
  - **`L` 开合内容列表**：三扇预览弹窗（Markdown / 图片 / 视频）的「这一窗有哪几条」都在同一层就近弹层里，
    键位与 tooltip 标注一起收回这里；弹层与开合状态仍归调用方，外壳只把按键转成一次开合动作。
    **先亮 chrome 再开列表**（`anchoredInHeader`）：列表锚在 header 里那颗按钮上，header 收起时整条上移，
    按那个位置算出来的弹层会浮高一整条——所以 header 藏着时先 `reveal` 把它滑下来、
    等它落位（`HEADER_REVEAL_DURATION`，这段里冻住它的显隐）再开；header 亮着就直接开。
    等落位的这段里再按一下当作取消，关窗时待发的那一下一起清掉（`useDeferredListToggle`，
    视频的控制栏那层走同一个 hook）；
  - **`Enter` 截图**：传了 `onCapture` 时触发（视频预览截当前帧）；还没解出画面等
    由调用方自己判断，外壳只把按键转成一个回调；
  - **`C` 复制**：传了 `copy` 时把那段文本写进剪贴板，并给一条成功 / 失败提示（走固定通知 id）；
  - **`Delete` / `Backspace` 删除**：传了 `onRequestDelete` 时触发它（调用方只打开二次确认层，
    不在这里直接删）。两个键都认：macOS 键盘上印着 delete 的那颗发出来的就是 `Backspace`；
  - **业务自己的单键**：传 `extraKeys`（键名小写 → 动作）挂进这一套监听，只在本窗开着时生效；
    业务弹窗要加一个快捷键就传它，不要自己 `addEventListener`（否则会和 Esc / 空格两套抢键）。
  - **叠层让位**：上面压着一层标了 `topLayer` 的窗（确认层）时，底下这扇窗的 Esc、空格、
    整套快捷键与焦点陷阱一起收掉——一次按键只关最上面那层。判据在 `hooks/useModalLayerGate`，
    新增一处叠层只要给上层标 `topLayer`，底下不用再各传一套 `!confirming`。
  放行口径：带 ⌘ / Ctrl / Alt 的组合键不拦、正在输入（输入框 / 可编辑区）不拦、按住连发不算；
  翻页、方向键、全屏、列表开合、面板显隐、截图、复制与删除可由 `shortcutsEnabled` 整组收掉（加载中、窗内浮层 / 上层浮层开着时），
  收掉时**连空格一起收**——这些状态下不该还能翻页、收架，底下的播放器也不该还在响应播放 / 暂停。
  置物架窗口压在这一层上时，`FreeModal` 还会把快捷键与焦点陷阱让给顶层，避免两扇窗同时按 `F`
  去请求浏览器 Fullscreen API。例外：挂在架窗宿主子树里的二层弹窗（宿主里弹出的二次确认等）
  属于前台这扇架窗，不因背后有架窗而退居背景，快捷键与焦点陷阱照常生效；
  它们自己上面再压一层确认时，仍按上一条「叠层让位」把键让给那一层。
  复制与删除的键位收在外壳：同一操作只要有两扇弹窗都要用，键位就必须只有一份（留在一处就会出现
  「这边能用、那边不能用」）；具体复制什么、删除时怎么确认仍归调用方。
- **初始焦点**：内容最前面固定放一个 `FocusTrap.InitialFocus`（`data-autofocus` 隐藏节点，
  `tabindex=-1` 且全局样式不给它画焦点环）。焦点陷阱先落它，而不是第一颗 header 图标——
  否则弹窗一开「上一条」就被聚焦，之后按任何键那颗按钮都会亮出主色焦点环；用户按 Tab
  才进入真实控件序列。业务弹窗不要再自己放第二个。
- **正文区**：`.body` 是 flex 纵向容器（`flex: 1 1 auto; min-height: 0`），正文自己决定怎么滚
  （`ScrollArea` 或整块不滚）；全屏由调用方持有状态（正文排版要用），这里只画按钮。
- **正文区右下角的「回到顶部」**：正文（`fill` 档的正文节点，或 `fixed` 档自己滚的 `.body`）
  滚过约半屏后，框体右下角浮出一颗回到顶部按钮，点一下把刚才滚的那个容器直接收回顶部。
  作用域只认这一扇窗框体内的滚动——页面、别的弹窗、置物架窗口滚都不算，弹窗关着也不挂；
  按钮只在 `opened` 时挂，关掉即卸载，重开从「没滚过」重新算；换篇 / 换块把正文节点重挂时，
  旧容器一离开文档就先把按钮收回。外观走 `FreeIconAction` 的 `floating` 档（玻璃底 + 描边 + 软影），
  不在业务弹窗里另抄一份。日志、说明这类「内容摆在一屏里、footer 还有按钮」的窗传 `backToTop={false}`：
  那颗按钮会压住 footer 的按钮，而这里本来也没有要收回顶部的阅读量（工具页的运行日志就是这一档）。

## 开合动画

全站弹窗的开合只有一份（`hooks/useModalSurfaceMotion` + `hooks/useModalMotion`）：打开时从用户
点的那一点由小长到大，关闭时缩回**同一个打开点**（换过篇才改按现在这一条那一格）。置物架窗口（`origin: 'shelf'`）不接这一层——那扇窗的开合
由 Provider 按图标做，见 `src/shelf/README.md`。

- **打开点**是应用级单例记录（`@/utils/pointer-origin`），`main.tsx` 启动时装监听：`pointerdown`
  捕获阶段记下最近点击的可点目标（`button` / `a` / `[role="button"]` / `[data-motion-anchor]`），
  键盘 `click`（`detail === 0`）回退到聚焦元素；超过 500ms 视为过期。业务侧打开弹窗不传 ref，
  也不在调用点各记一份。
- **几何与置物架同一套**：算式在 `@/utils/motion-geometry`（`shiftBetweenRects`），中心位移 +
  取较小一维等比缩放，起点缩到 `MODAL_MIN_ORIGIN_SCALE` 为止。
- **关闭先动画、后 `onClose`**：`requestClose` 播 220ms 反向动画，播完才调 `onClose`，所以
  `onClose` 比动画晚一拍生效——业务侧「关窗即清数据 / 组件 `return null`」的写法不用改，动画
  期间框体与内容都还活着（视频仍是活画面）；同一轮里重复关闭只认第一次。
- **架窗的关闭不在这里播**：`origin: 'shelf'` 的那一扇，收起回图标 / 淡出关窗都由
  `ShelfWindowHost` 按框体播，`requestClose` 直接把 `onClose` 交回去；否则会先缩回点击点、
  再被宿主缩一次，看着像闪了两趟。
- **不叠组件库过渡**：框体 `transitionProps` 的 `duration` / `exitDuration` 归零，动画全由 WAAPI
  直接作用在 `section[role="dialog"]` 上，只动 transform / opacity、不动布局；遮罩由这一层做
  160ms 淡入，退出时与框体同步淡出（组件库那边只留 `fade` 名字、时长归零）。
- **关闭落点分两种**：**没换过篇**就精确缩回点下去的那一点（`pointer-origin`，点的是行里的按钮就回按钮）；
  **窗里换过篇**才改成按现在这一条现查：`@/utils/content-anchor` 的
  `resolveCloseAnchorRect(origin, switchedContentKey)`（`switchedContentKey` 只在换过时给，取描述符
  `shelf.id` 的内容键）去找页面上标了 `data-content-anchor` 的瓦片 / 行，找不到仍退回打开点。
  所以翻过篇再关，缩回的是现在这一条的那一格，不是最初点开的那一格。架里已有同一条时，关闭只刷新
  那条（条目留在架里、图标不闪）。header 的「收起到置物架」与单键 `M` 只加条目、都不飞也不关窗
  （「搬去置物架」那一趟是窗自己收进动作的事，这颗按钮不碰）。
  落点编排在 `hooks/useModalClosePlan.ts`。
- **置物架窗也走这一层**：架窗（`ShelfWindowMotionContext` 为 `self`）与页面弹窗跑的是同一趟动画，
  从点击的图标长出来；宿主只在架内换窗（整屏滑动）与收起回图标时接管，这时 context 传 `host`。
  `host` 接管只针对顶层架窗自己的框体（`origin: 'shelf'`）：挂在宿主子树里的二层弹窗
  宿主从不摆它的几何，上下文是 `host` 也始终自播，否则换窗 / 接管那趟关闭会整段跳过缩回动画。
  全屏（`fullscreen.active`，含浏览器整屏）不做几何位移、只淡入淡出——这条**只决定开窗这一趟**：
  窗开着时切进 / 切出全屏不重播开窗动画（否则框体先缩回 header 上那颗全屏按钮再长回来，
  就是切换全屏时那一下闪），判据在 `useModalMotion` 里走 ref 读、不进 effect 依赖；
  `prefers-reduced-motion: reduce` 全部即时。
- **第一帧就打开的窗也要动画**：架窗冷唤起时整扇窗是「挂着就开着」的，组件库把内容框装进 DOM
  是在挂载后的 effect 里，本组件的布局阶段还查不到它——开窗动画会整段被跳过、框体以终态直接露出。
  `hooks/useModalMotion.ts` 的 `watchForContent` 因此盯住 DOM，等框体出现（回调在绘制前跑完）
  再把它接进同一趟动画，观感与页面里打开完全一致。
- **复用实例再打开**：收架不卸载的窗（见 `src/shelf/README.md`）会带着上一趟收窗的 WAAPI 终态回来——
  框体的 `transform` / `opacity`、遮罩的 `opacity: 0` 都是 `fill: both` 停在原地。`animateEnter`
  起手先取消这些动画并清掉内联值，再播开窗；`prefers-reduced-motion` 直接放行的路径也因此不会
  停在半透明的收窗终态上。
- **根节点标记**：`data-motion-surface` 一直挂着，查找时挑「还挂着内容框」的根节点；它的 id 只认
  「窗自己」（`surfaceId` → 置物架窗口自己的条目 → 实例 id），**不跟 `shelf.id`（当前内容那条）走**，
  否则翻篇一换内容就重播一遍开窗动画。`data-shelf-surface` 仍只在开着时挂（置物架那边按它认框体）。

## 它不管什么

- 标题文案、翻页数据与范围（`nav.index / total / onPrevious / onNext` 由调用方算）；
- 每个按钮的组件与能力（复制、筛选、字号、编辑流程、删除按钮都由调用方塞进对应插槽）；
  外壳只管**键位**：复制复制什么、删除时怎么确认仍归调用方（`copy.text` 与 `onRequestDelete`）；
- 正文内容与其滚动方式；
- 全屏的初始尺寸（用下面的 `useModalFullscreen` 才定得下来，不传 `fullscreen` 就没有全屏按钮）。

## props

| prop | 说明 |
| --- | --- |
| `opened` / `onClose` | 开合。已收录（页面弹窗按当前内容的条目、架窗按它挂着的图标）的弹窗 **Esc / 遮罩 / 行尾 X 先关闭这一窗**（条目保留、快照刷新；架窗缩回窗里正显示的那颗图标，页面弹窗按 `onMinimize` 口径收场，没给就 `onClose`）；空格另按 `closeOnSpace` / `spaceAction`（`dismiss` 收起、`close` 与 X 同口径），**内容翻到置物架外时先装回自己那条**（不收架、不真关）。移除归 header 横线：已收录时它写「从置物架移除」，只摘图标、窗不关。未收录的弹窗 X / Esc / 遮罩走 `onClose`。两条关闭动画都缩回打开点（换过篇按现在这一条那一格；页面没标 / 滚出视口仍退回打开点），只有 header 的「收起到置物架」那一档飞向图标 |
| `keepMounted` | 关掉时把内容留在 DOM、不卸载（只给置物架「收架不卸载」的窗用，见 `src/shelf/README.md`）。隐藏走 `display-none` 那一档而不是 React `Activity`：`Activity` 会停掉子树 effect，「收起时暂停视频」这条就跑了；键盘、焦点、锁滚动仍按 `opened` 停用 |
| `beforeMinimize` | 收起前先做的动作（可异步）：全屏 / 网页全屏先退出，完成后再量落点；置物架恢复窗因此总能回到普通尺寸 |
| `title` | header 标题（`ReactNode`），通常是文件名 / 条目名 |
| `nav` | `FreeModalNav`：`index`（从 1 起）、`total`、`onPrevious` / `onNext`（到头传 `null` 置灰）、`previousLabel` / `nextLabel`、`shortcutHint`（只进 tooltip）、`disabled`（整组禁用，如编辑中） |
| `back` | `FreeModalBack`：`{ label, hint, onClick }`；`label` 进 `aria-label`、`hint` 进 tooltip（动作有额外后果时写它，别另弹通知）；给了就在 header 最左（翻页之前、一条竖线隔开）画「返回上一层」。`onClick` 不给时与行尾 X 同一口径——收掉这一层、底下那层还留着；返回的是另一扇窗时由调用方给动作。显示与否由调用方定：没有上一级时就落到「与 X 同效」那一档 |
| `headerActions` | 第一组操作（阅读类：复制、筛选、刷新…） |
| `headerTail` | 页面定制操作的末尾位（通常是删除）；`headerSecondary` 在时它归第二组（排在组间竖线之后、全屏之前） |
| `headerFixedLeading` | 固定操作组的开头位：排在组间竖线右边、收架左边，**与收架 / 隔空投送 / 全屏同一组**（相邻两颗之间不画竖线）。每扇预览都有的入口（如 Markdown 文件列表、图片列表）传这里，别塞进 `headerActions`——那一组在竖线左边 |
| `headerFixedTail` | 固定操作组的中段位：排在收架按钮右边、全屏左边，**与收架 / 全屏同一组**（中间不画竖线）。要贴着窗口形态那几颗的动作传这里（如预览弹窗的隔空投送），别塞进 `headerActions`——那一组在竖线左边 |
| `headerSecondary` | 第二组页面定制操作（如编辑流程）：与 `headerActions` 之间画一条组间竖线、自成一组，在全屏之前 |
| `headerOverlay` | `FreeModalHeaderOverlay`；传了就把 header 改成毛玻璃浮层并接管显隐（打开即收起、隐藏时不接收指针事件；收起只影响外观，不卸载按钮）。鼠标一动浮出、静止 1s 收起、指针停在 header 上不收起；`suspended` 暂停唤出并恒为可见，`ignoreSelector` 圈掉不算唤出的区域（如播放器控制栏，指针一进去就当场收起）；只有落在框体（`.content`）里的指针活动才算唤出，遮罩上不动 header |
| `overlayTone` | 遮罩色调：`light`（默认）给普通弹窗，`dark` 给图片 / 视频这类要靠深底看画面的预览；两档的虚化与饱和同一套，只换底色 |
| `media` | `{ onTogglePlay }`；传了之后空格切播放 / 暂停、不再关窗；外壳不占 `M`（那是切置物架），静音走播放器控制栏的音量按钮 |
| `tipDark` | 可选。header 内按钮、标题与计数固定取媒体浮层浅字档（连同 tip 深底浅字），不随主题反转；媒体预览压在画面上的提示与控件用 |
| `zIndex` | 层级，默认走组件库的弹窗档；要压在另一扇已打开的弹窗之上时显式抬高（二次确认层由 `ConfirmModal` 默认给 `1040`） |
| `surfaceId` | 开合动画找框体用的根节点 id（置物架与弹窗动画共用一份）：正文还在加载、还不能收进置物架时也要让开合动画认得到窗的根节点；给了 `shelf` 就默认沿用 `shelf.surfaceId`（窗自己的条目）/ `shelf.id`（当前内容那条） |
| `onCapture` | `Enter` 的动作（视频预览截当前帧）；不传则该键不动作 |
| `listToggle` | `{ onToggle, anchoredInHeader? }`：`L` 开合调用方那层「内容列表」（Markdown 文件列表 / 图片列表 / 视频选集）。键位归外壳，弹层与开合状态归调用方；不传则该键不动作。`anchoredInHeader` 表示弹层锚在浮层 header 的按钮上（图片列表）：header 藏着时外壳先浮出 header、落位后再 `onToggle`，不传则只管按键（视频选集在控制栏里，由视频自己先亮控制栏） |
| `onSeek` | `(direction: 'backward' \| 'forward') => void`；传了之后 `←` / `→` 一律交给它（视频快进 / 后退），压过翻篇与切置物架条目；普通窗的翻篇只剩 `[` / `]`；点图标打开的 `origin: 'shelf'` 窗不翻内容——`[` / `]` 与 `←` / `→` 同一条路切置物架条目（外壳按 `origin: 'shelf'` 且不是页面唤起传 `navKeys: false` + `bracketNav`）。按当下状态给 / 不给即可（视频预览只在播放中或全屏时给），`⌘←` / `⌘→` 任何时候都能切架窗口 |
| `fullscreen` | `{ active, onToggle?, showToggle?, reportActive?, userExitTick? }`；不传则没有全屏外观与按钮。`showToggle` 默认 `true`，传 `false` 只收掉 header 按钮；`onToggle` 给了的话 `F` 键照常生效（进编辑这类不该换尺寸的场景，回调与按钮都不给）。`reportActive` 单独上报置物架全屏态，默认跟随 `active`，业务自管铺满时用。`userExitTick` 给浏览器整屏用：整屏里 Esc 被浏览器吞掉，业务把 `useBrowserFullscreen` 的计数原样交进来，外壳按 Esc 同一口径收场（见上面键盘那节） |
| `copy` | `{ text, message }`；传了就有 `C` 复制键（`text` 进剪贴板，`message` 是成功提示），与 header 的复制按钮同一口径 |
| `onRequestDelete` | 传了就有 `Delete` / `Backspace` 删除键；只应打开二次确认层，不直接删 |
| `onRequestEscape` | 传了就把 `Esc` 交给它（只执行动作、这一下不关窗）：窗内还有一层模式时用，如图片预览先退裁剪 |
| `extraKeys` | 业务自己的单键动作（`{ c: 开合收藏面板 }` 这类，键名小写）；只在本窗开着时生效，业务侧不自己监听 keydown |
| `closeButton` | 是否显示关闭按钮，默认显示（编辑态这类「关不掉」的场景传 `false`） |
| `closeOnClickOutside` | 普通弹窗点遮罩是否关窗，默认 `true`。已收录的弹窗不看这一项：遮罩只负责收进置物架；未收录时仍按这一项正常关闭，绝不误收 |
| `closeOnEscape` / `closeOnSpace` / `spaceAction` / `restoreOwnerOnSpace` / `trapFocus` | Esc 是否关窗、空格是否允许收起 / 关窗（默认跟随 `closeOnEscape`）；`spaceAction` 定空格关闭的口径（`dismiss` 收回置物架 / `close` 与 X 同一口径：关闭这一窗、条目留着），内容翻到置物架外时两者都先装回自己那条；`restoreOwnerOnSpace` 默认 `true`，自己带空格去向设置的窗（视频预览）传 `false`、空格仍按设置走；窗内浮层 / 裁剪这类模式开着时由调用方关掉（叠在别的弹窗上面的确认层另由 `topLayer` 自动让位）；`trapFocus` 是否锁焦点，默认 `true` |
| `shortcutsEnabled` | 默认 `true`；加载中、窗内浮层开着时传 `false`，一次收掉翻页、方向键、`F` 全屏、`M` 切置物架、`L` 列表、`S` 面板、`C` 复制与删除键（空格也一并收；只关窗的 `closeOnSpace` 另把关） |
| `topLayer` | 默认 `false`；本窗叠在别的弹窗上面且永远在最上面（确认层）时传 `true`：开着期间其它 `FreeModal` 的 Esc、空格、快捷键与焦点陷阱自动让位，一次按键只关这一层。叠层下方不用再各写一遍 `!confirming` 口径 |
| `frame` / `size` / `centered` / `closeLabel` | `frame` 定非全屏框体的档位：`fill`（默认）只有从置物架图标打开、且架条露着时才铺满架条上方，其余（页面里打开的、架条收起时的架窗）都是居中旧档；`fixed` 是固定尺寸小窗，宽度走 `size`（默认 `min(1200px, 92vw)`）、高度随内容。`size` 与 `centered` 在铺满档之外都参与（铺满时贴下沿摆、宽度铺到视口两侧）；`closeLabel` 是关闭按钮的 `aria-label` |
| `contentClassName` / `bodyClassName` / `innerClassName` | 只加增量类名，复制框体 / header 样式不算；`innerClassName` 加在 Mantine 内层定位容器上（全屏时清两侧 5vw 内边距用） |

## 全屏状态：`hooks/useModalFullscreen`

这里管的是「框体放大到视口」的阅读全屏；视频预览的**整块屏幕全屏**走浏览器 Fullscreen API，
状态来自 `@/hooks/useBrowserFullscreen`，但**按钮仍用本组件的 `fullscreen` 插槽**（header 里
与收架同一组那颗，`F` 同一档），控制栏只留网页全屏——两种全屏各一颗入口，位置全站统一。


```ts
// 页面预览按全站「打开即全屏」每次打开重置，手动切换只属于这一次：
const { fullscreen, toggle } = useModalFullscreen({
  defaultActive: settings.markdownFullscreen,
  opened,
});
// 没有全站开关的弹窗固定从普通尺寸开始：
const { fullscreen, toggle } = useModalFullscreen({
  defaultActive: false,
  opened,
});
// 架窗里只当一次打开会话：
const { fullscreen, toggle } = useModalFullscreen({ session: true, opened });
```

- **全屏不进 localStorage**：进 / 退都只是当下的动作，记下来只会在下次打开时给一个意料之外的
  尺寸；各业务弹窗的命名空间（`<页面标识>:<组件>`，拼法见 `docs/shared-utils.md` 的「存储键的命名」）
  里只放字号、目录收起这类「怎么看」的阅读偏好；
- **`defaultActive` 是每次打开的初始尺寸**：页面弹窗跟全站「打开即全屏」走（主预览），
  没有对应开关的（记录详情）固定 `false`；不给 `defaultActive` 等同于 `false`；
- **常驻挂载的弹窗必须传 `opened`**：关了再开按初始口径重来，这一次切到的尺寸不会留到下一次；
  不传按「一直开着」算，只在挂载时取一次初始值；
- **置物架恢复窗传 `session: true`**：全屏改读这一扇窗的会话态 `windowFullscreen`（初始值由置物架
  按全站设置定好），窗内换一条内容时由置物架把会话带过去；收起 / 关窗后重开按置物架口径重新来；
- 状态由调用方持有，用来参与正文排版；`Esc` 永远关弹窗（连带退出全屏），不是切全屏。
  浏览器整屏（`useBrowserFullscreen`）里这一下 Esc 被浏览器自己拿去退整屏、页面收不到 keydown，
  所以那两种预览把 `userExitTick` 交回外壳，退掉整屏后仍按 Esc 口径收场。

## 两种框体档位

- `frame="fill"`（默认）：内容会随数据长到多大说不准的阅读 / 详情 / 媒体窗用这一档。**从置物架
  图标打开的那一扇、且架条露着时才铺满**架条上方那一整块；页面里打开的、以及架条收起时的架窗，
  都是居中旧档（上下各 80px、宽度走 `size`、四边描边与圆角都在）；
- `frame="fixed"`：固定尺寸小窗，宽度走 `size`、高度随内容（上限同为非全屏可用高度）、
  正文自己滚（`.body` 自带 `overflow-y: auto` 与左右内边距），给说明、短表单、快捷命令这类
  内容量确定、明显不多的窗。

判据：**内容会随数据长到多大说不准的，一律 `fill`**；只有「内容量本来就少、按内容高度摆就够」
的才用 `fixed`。档位属于这类窗，不属于打开它的地方——同一个业务组件在页面与置物架两个宿主里
挑同一档；铺满只跟「是不是从置物架图标打开、架条露没露着」有关。

`ConfirmModal`（二次确认）就是基于 `frame="fixed"` 这一档封的通用业务组件：说明块 +
可选额外内容 + 取消 / 确认，业务侧不再各自拼确认框。

## 基于它封装的业务弹窗

- `MarkdownPreviewModal`：文件列表 → `headerFixedLeading`、`DocumentActions`（内部再分「文档段 | 阅读段」
  两截）→ `headerActions`、编辑流程 → `headerSecondary`、删除 → `headerTail`、隔空投送 → `headerFixedTail`
  （与全屏 / 收架同组）、翻篇 → `nav`；
- `Review/RecordDetailModal`：记录详情，`nav` 传上一条 / 下一条，正文用 `ScrollArea` + `.paper` 留白。

业务弹窗不回头直连 `Modal`、不复制框体 / header 样式；需要新插槽时先加在本组件，哪怕只有一处用
（同一类形态全站只该有一套，第二处出现时两处一起往这里靠）。
