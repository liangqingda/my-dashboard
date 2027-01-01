# Files

文件浏览页：按 macOS 目录网格展示本机指定目录下的子文件夹、应用包与文件，不限文件类型。

## 页面编排

- **取数与状态**：目录读取 `useFilesDir`；筛选 / 视图形态 / 分组折叠 / 类型过滤 / 导航各有专属 hook；设置持久化 `useFilesSettings`。
- **地址栏**：`dir` 是当前目录的唯一来源（切目录 push、取数由目录变化驱动、前进后退与手改地址栏同一条路）；
  打开哪一扇预览只留内存态，不写地址栏，刷新后回到同一目录的列表。
- **列表**：`FilesEntries` → `DirectoryGrid` / `FilesTable`；待拖拽区（`PendingTray`）立在侧栏右缘、由外壳按 `leadingInset` 给正文让位，拖拽影像与飞行动画由 `FilesDragLayers` 走 `<Portal>`。
- **浮层**：`FilesOverlays` 下分业务弹窗 `FilesModals` 与预览层 `FilesPreviewLayers`；安全锁 `FilesLockGate` 挡在正文之前。
- **拖拽**：`useFilesDrag` 按设置分叉到「弹窗挑目标」（`useDragMove` 会话）与「直接拖到文件夹」（`useDirectMove`）两套；待拖拽区状态归 `useDragPending`。

## 标题栏指标

`MenuContentLayout` 的 `stats` 由 `utils/space-stats.ts` 的 `describeSpaceStats` 拼出来：每个数值单独占一条、
标签写明它在哪一层，悬停标签解释口径（文案收在 `constants.ts` 的 `SPACE_STAT_HINTS`）。

| 标签 | 数值 | 说的是哪一层 | 读不到时 |
| --- | --- | --- | --- |
| 存储 | 启动卷剩余 | 硬盘容量（卷），不是内存 | 整条不出现 |
| 内存 | 可用 / 总量 | RAM；可用 = 空闲 + 不活跃 + 推测页 | 整条不出现 |
| 交换 | 已用 / 总量 | SSD 上的 swapfile，只有不活跃页落盘 | 不出现 |
| 压缩 | 体积 | RAM 内的压缩页 | 不出现 |
| 压力 | 低 / 中 / 高 | 可用占比分档（≥40% 低、≥15% 中） | 始终有 |
| 外接盘 … | 该卷剩余 | 当前目录所在的外接卷 | 不在外接卷上时不出现 |

取数由中间件 `server/files/files-memory.ts` 收口（`vm_stat` 的可用页 / 压缩页 + `sysctl -n vm.swapusage`），
页面只消费归一化后的 `MemorySpace`。**「交换」不等于「硬盘内存 / 硬盘当内存」**：这是最容易认错的一条，
解释挂在「交换」标签的悬停提示上，改口径时别把这句删掉。

## 主要交互口径

- 点文件夹进下一层，面包屑回退，`⌘↑` 回上一级；可收藏常用目录，收藏面板点选直达。
- 网格瓦片宽度在设置面板「瓦片宽度」里按档位点（5 档：120 / 150 / 180 / 240 / 300，默认 180）：它是列宽基准，列数按内容区宽度折、列宽均分铺满（右侧不留空带）；档距随档位放宽（小档 30px、大档 60px），保证常见窗口下相邻档相差一列、点了就看得到变化；应用目录仍走定宽 132，不随设置变化。
- 拖起条目开移动弹窗（设置可改直接拖）；目标自己在待拖拽区时那一格是禁用落点。
- `⌘` + 点击＝按打开走（文件夹进下一层、图片 / 视频 / Markdown 进预览、文本类文件交给 VSCode），
  攒批到一半也能跳出去；没有打开动作的文件（pdf / 压缩包这类）`⌘` 不给额外语义，与普通点击一致。
  `Shift` + 点击连选；待拖拽区已非空时普通点击＝加入 / 移除条目，整批搬走归待拖拽区底部按钮。
- 「加入 / 移出待拖拽区」那颗**两套视图都有**（网格 hover 浮出、表格站在操作列里）：不用按修饰键就能把这一条
  收进这一批，再点一次撤出；加入从条目原位（表格取那一行）飞进待拖拽区。待拖拽区非空时两种视图都只留这一颗
  按钮（重命名 / 删除等不跟着浮出），点行 / 点瓦片本身就是加入或移除。
- 点视频在弹窗播放（设置可交外部播放器），点图片同形预览；翻篇与列表点选基于当前目录同类列表。
  视频另有一颗「用外部播放器打开」的操作按钮（图标就是播放器自己，绕开弹窗直接外部打开）：
  网格 hover 组、表格操作列里都有，同属 `EntryTileActions`，按钮不往媒体旁边跑。
  打开时先把网格那张缩略图挂成 `<video poster>` 摆出来，首帧解出来之前不是黑底转圈。
- 点 Markdown 打开内置 `MarkdownPreviewModal`：正文单篇读取（iCloud 占位先下回本地），翻篇基于当前目录的
  Markdown 列表；这一扇不接置物架（`shelvable={false}`），只做阅读，不给编辑 / 删除入口。
  header 带筛选：只有关键词一档，条件按文件页记一份（`files:preview-keyword`），
  与列表自己的名称筛选互不相干。
- 文本类文件（源码 / 配置 / 纯文本 / 日志等，列表摘要里的 `editorOpenable`）点一下交给 VSCode；
  指针停上去先提示「点击通过 VSCode 打开」。判断只看扩展名 / 文件名，不在表内的（PDF、Office、
  压缩包、媒体等）维持普通展示，不假装能用编辑器打开。
- 文件夹瓦片 hover 另有「用 VSCode 打开」「在访达中打开」两颗（表格行站在操作列里，同属
  `EntryTileActions`）：前者把整层作为工作目录挂进 VSCode 窗口，后者交给系统 `open` 落到访达；
  走的是中间件同一条路径校验（文件夹必须是存在的绝对路径），结果各给一条提示。
- 条目该有哪几颗动作按钮只由 `EntryTileActions` 按 `entry` 派生一份（网格瓦片与表格行都只是它，见该组件 `README.md`），
  两套视图只决定「入口形态」（hover 浮出 / 站常态可见）与「这一页做不做」（给不给回调），不再各自判分类。
- 图片 / 视频的置物架按钮两套视图都有（网格 hover 在瓦片上、表格站在操作列里），按条目状态换去向：
  这条预览已在架里就是「从置物架移除」，点它直接删条目，不做回飞动画；未收录才是「加入置物架」。
  命中判断读 `shelvedMediaPaths`，移除时按加入时用的同一套条目 id 找回那一条。
  表格行整行是 `<tr>`，拷成飞入浮块会散架，起飞点取名称格的 `data-shelf-source`。
- 两扇媒体预览各有一颗「加入 / 移出待拖拽区」（图片在 header、视频在控制栏；两处都排在设置类按钮之前——图片在墙纸右边、视频在设置左边），
  看大图 / 看视频时不用回网格按修饰键点，也能把当前这条收进这一批、或再点一次撤出去。
  已在里面时亮成强调色。动的时候待拖拽区不浮出来（它比预览弹窗高一层，露出来会压住画面），
  只弹一条 `notifications` 提示「已加入共几项 / 已移出剩几项」；关掉预览面板才出现。
  攒批与搬走仍归 `useDragPending` / 移动弹窗。
- 图片预览 header 可进裁剪：保存按设置「替换源文件」或另存到所选目录下的 `<文件名> - 裁剪/`
  目录（未选目录时回落源文件同级；文件名 `<文件名> - N.<扩展名>`，N 递增）；写盘与刷新目录由
  `useImagePreview` 收口，接口契约见下面「图片裁剪」。
- 应用出卸载按钮（网格 hover 浮出、表格站在操作列里），二次确认列出残留后删整包并清理缓存 / 配置 / 数据；
  系统自带应用只展示与打开，两套视图都不给卸载入口。

## 边界与坑

- 目录读取走 Vite 中间件，仅开发模式可用；写操作同受此限。
- 列表外壳（`FilesEntries` 的 `.area`）与网格凹槽（`.frame`）都不裁角、不吞窄轨：网格视图的凹槽停在
  页面右内边距这条线上，由里面的滚动区借 `--app-scroll-rail` 多伸出一道，滚动条落在凹槽外面；表格视图的
  裁角与窄轨归 `FreeTable`。把凹槽顶到窗口边会让圆角被切、背景贴边（窄轨口径见
  `docs/pages.md`「MenuContentLayout 负责什么」）。
- 安全锁密码原样存 localStorage，无哈希、无强度校验，是本机单机防君子性质，不是加密存储。
- 条目数量整份在客户端，不做分页 / 虚拟滚动；不做后台定时轮询，只在进页面、重新可见 / 聚焦、手动刷新时取数。
- 瓦片缩略图按 `useThumbImage` + `utils/thumb-slots` 限流（同时最多 2 条在途，且只排进了视口的瓦片）：
  缩略图是后端现转的，一个要近一秒，十几片瓦片一起发会把浏览器到本机的 6 条连接占满，
  这时打开视频就得排队；其余 4 条连接留给媒体与大文件请求。
- 新增条目动作先在对应 hook 收口请求态与文案，页面只做数据拼装与状态编排；组件 / hook 规格写各自目录的 `README.md`。

## 本机文件能力：服务端、写盘与媒体接口

这一节是文件能力的前后端契约（接口清单、写盘口径、媒体与磁盘动作），页面编排见上面几节。
`server/files` 的模块与页面按同一份规格走，改动时以这里为准。

跨文件系统移动遇到 `EXDEV` 时，先复制到目标目录内的临时目录，再排他重命名发布。
发布成功后删除源条目。复制或发布失败时保留源条目并清理临时副本。
源删除失败时保留目标副本并提示检查两处内容。复制期间请勿修改源条目。

删除接口只接受非空绝对路径，空值和相对路径在解析前拒绝。目录不限仓库，读盘与写操作都走 Vite 中间件。

| 文件 | 职责 |
| --- | --- |
| `server/files/files.ts` | 路由壳：`GET /api/files`（未带 `dir` 回落主目录）、`GET /api/files?dir=…`、`GET /api/files/content?path=…`（视频按 Range 流式读）、`GET /api/files/image?path=…`（图片字节；浏览器解不了的 HEIC / HEIF / TIFF 转 JPEG）、`GET /api/files/thumb?path=…`（图片 / 视频缩略图，网格用）、`GET /api/files/video-apps`（能播视频的本机应用）、`GET /api/files/app-icon?path=…`（应用图标 PNG）、`GET /api/files/app-residue?path=…`（卸载残留清单）、`GET /api/files/markdown?path=…`（读一篇 Markdown 正文，供内置预览）、`POST /api/files/open-app`（打开应用包）、`POST /api/files/pick-dir`（系统目录选择框）、`POST /api/files/new-folder`、`POST /api/files/rename`、`POST /api/files/move`、`POST /api/files/delete`、`POST /api/files/open`（交给外部播放器）、`POST /api/files/open-editor`（body `{ path, kind? }`：用 VSCode 打开文本文件，`kind: 'folder'` 时把文件夹作为工作目录）、`POST /api/files/open-folder`（body `{ path }`：在访达中打开文件夹）、`POST /api/files/uninstall-app`、`POST /api/files/eject`（body `{ dir, killPids? }`：推出当前目录所在的外接盘，返回 `{ result }`）、`POST /api/files/capture`（视频帧截图写目录，缺省桌面）、`POST /api/files/crop`（body `{ path, dataUrl, mode, dir? }`：保存图片裁剪结果）、`POST /api/files/wallpaper`（body `{ path }`：把一张本机图片设为桌面墙纸）、`POST /api/files/airdrop`（body `{ targets }`：把一批文件递进系统 AirDrop 面板，回 `{ count }`），错误归类成 HTTP 状态码 |
| `server/files/files-store.ts` | 路径校验、条目归类、应用包从文件夹里分出来单独成列、文件夹直属条目计数与直属图片数、内含分类摘要与「直属是否含应用包」，供类型筛选过滤文件夹、文件归类（视频 / PDF / Markdown / App / 其它）标记、可交给 VSCode 打开的文本类标记（`editorOpenable`）、选择器脚本拼装，以及新建 / 重命名 / 移动 / 删除的写盘与冲突拒绝、错误文案与错误码收口；文件摘要带 `cloudPlaceholder`（iCloud 云端占位） |
| `server/files/files-cloud.ts` | iCloud 云端占位识别（按 `stat.blocks === 0` 判定）与按需下载：`brctl download` 触发 CloudDocs 拉取后轮询块占用直到落地，超时抛错；图片预览与缩略图取数前先确保本地已落地 |
| `server/files/files-handles.ts` | 本进程的读流登记表：`openTrackedStream` 打开即登记、`close` 自动销号，`releaseStreamsUnder` 在推出外接盘前把这一卷下的读流全部销毁并等它们真的关掉。读流生命周期只跟一次响应走，**不在模块里缓存句柄**——缓存一条流等于把整块盘的寿命绑在页面停留时长上 |
| `server/files/files-picker.ts` | 原生目录选择框：首次把一段 Swift `NSOpenPanel` 源码编进 `node_modules/.cache`，服务启动时后台预热，之后每次选择只起小二进制；编译 / 运行不可用时回落 `osascript` |
| `server/files/files-apps.ts` | 应用包识别（`.app` 目录与指向它的符号链接）、Info.plist 解析（`plutil`）、残留推导（用户级与系统级）、打开（校验 `.app` 后交给系统 `open`）、卸载（先退应用再删整包与残留，权限不足时弹一次授权窗补删） |
| `server/files/files-app-icons.ts` | 应用图标按需抽取：从包内 `Contents/Resources` 找 `.icns`，`sips` 转成 PNG，按「包路径 + 修改时间」缓存在临时目录 |
| `server/files/files-video-apps.ts` | 能播视频的应用清单：扫 `/Applications`、`/System/Applications` 与 `~/Applications` 顶层的 `.app`，读 `Info.plist` 的 `CFBundleDocumentTypes`，声明了视频统一类型标识（或视频扩展名）的才算，按应用名去重；再剔掉 `EXCLUDED_VIDEO_APPS` 里那批「顺带能放视频、但不是播放器」的应用（网盘 / 阅读 / 聊天 / 音乐 / 系统 QuickTime） |
| `server/files/files-thumbs.ts` | 列表缩略图：图片用 `sips` 按请求档位（128 / 256 / 384 / 512，缺省 512）缩成 JPEG、视频用 `qlmanage` 抽 QuickLook 一帧再转 JPEG，按「路径 + 体积 + 修改时间 + 档位」缓存在临时目录，转码并发上限 2；转不出来的返回 null，前端回落分类图标 |
| `server/files/files-wallpaper.ts` | 桌面墙纸：编译一次原生 Swift 助手（缓存在 `node_modules/.cache`），把 `Index.plist` 里所有桌面空间 / 屏幕的 `Desktop` 选项换成这张图（`Idle` 不动，写前备份成 `Index.plist.dashboard.bak`），再重启 `WallpaperAgent` 让桌面刷新（它只在启动时读配置）；编译器缺失时提示装 Xcode 命令行工具 |
| `server/files/files-airdrop.ts` | 隔空投送：编一次原生 Swift 助手（缓存在 `node_modules/.cache`）并**常驻**——服务启动就起好，之后每次点按钮只往它的 stdin 写一行路径，用 `NSSharingService(named: .sendViaAirDrop)` 把文件递进系统 AirDrop 面板（挑设备 / 进度 / 结果都归系统）；助手按行回执 `ready` / `shown` / `busy` / `unsupported`，接口等到 `shown` 才回包，面板还开着时再点回 `EBUSY`；stdin 关掉即收工，另有看门狗盯父进程（服务被强杀也不留孤儿）。入参认绝对路径与「记录仓库 + 相对路径」两种（按 `english-notes` / `english-grammar` / `tech` / `gov-job` 各仓库根解析），只收常规文件、一次最多 20 份，非 darwin 回 `ENOTSUP` |
| `server/files/xml-plist.ts` | Apple 的 XML plist 小解析器（对象 / 数组 / 字符串 / 数字 / 布尔 / base64 `<data>`）；服务 mobile asset 清单这类带二进制块的 plist——这种文件 `plutil -convert json` 直接报错 |
| `server/files/files-open.ts` | 外部打开：按「指定应用 → IINA → 系统默认」逐级回落，`open -a <app>` 成功即返回实际用上的应用名；只认 VSCode 的 `openFileInVSCode` / `openFolderInVSCode`（正式版 → Insiders，都找不到就报错，不回落播放器 / 系统默认），以及把文件夹交给系统 `open` 落到访达的 `openFolderInFinder`；三者的路径校验（绝对路径、存在、文件 / 文件夹类型对得上）走同一份 `resolveOpenablePath` |
| `server/files/files-markdown.ts` | 内置 Markdown 预览的取数：只收绝对路径的 `.md` / `.markdown` 常规文件，超过 8 MB 按 `EFBIG` 拒收（413，提示改用编辑器）；iCloud 占位先触发下载再整篇读回 |
| `server/files/files-media.ts` | 媒体侧只读 / 写盘：视频路径校验与 MIME、`Range` 解析、读流，以及把 PNG 截图写进指定目录（缺省桌面；文件名取本地时间，重名追加序号） |
| `server/files/files-durations.ts` | 视频时长：只用编译一次的 AVFoundation 助手批量读（路径从 stdin 按 NUL 喂、按序号回毫秒），助手编不出来回落 `mdls` 的 Spotlight 时长，都读不到记 null；按「路径 + 体积 + 修改时间」缓存在进程内，供网格瓦片显示 `1:58:20` |
| `server/files/files-space.ts` | 卷空间只读侧：解析 `df -kP` 的挂载点与可用块数、按 `/Volumes/` 前缀判定外接卷、拼出 `DirSpace` |
| `server/files/files-volume.ts` | 推出外接盘：释放本进程读流 + `sync` → `diskutil eject`（**从不带 `force`**）；失败时用 `lsof +D` 列占用者，按请求里的 `killPids` 结束同用户、非系统关键进程后重试，系统进程与别的用户进程只列不杀 |

- **列表不读文件内容**：列表接口只下发名称 / 路径 / 大小 / 修改时间等摘要；视频内容在点开预览时按需通过 `content` 接口流式读取（不再整份塞进 JSON），Markdown 在打开内置预览时通过 `markdown` 接口单篇读取。读回来的 md 正文按路径记在页面层（`utils/markdown-cache.ts`，公共 `@/utils/content-cache`，20 篇 / 10 分钟）：打开命中就直接上屏、**不再补请求**，删除时摘掉那一项，想拿最新内容用弹窗 header 的刷新按钮；
- **本机能力**由 [宿主探测](../../../docs/local-capability.md) 决定。dev 和 preview 共用文件接口，纯静态托管不支持本地目录，也不产出目录快照。
- **路径校验**：`~` 展开为用户主目录，其余必须是绝对路径；相对路径拒收，避免拼到进程 cwd 上读到意料之外的位置；隐藏条目（点开头）跳过；
- **打开应用**：点网格里的应用瓦片把路径交给 `POST /api/files/open-app`，中间件校验是 `.app` 目录后调系统 `open`（等同 Finder 里双击）；启动请求在跑时不重复拉起，失败弹通知。
- **应用包**：名字以 `.app` 结尾、且实际是目录（含符号链接）的条目单独进 `listing.apps`，不再当文件夹：列表中显示为一条应用（真实图标 + 「应用 / 系统应用」），也不参与文件夹条目计数与分类扫描——包里动辄几千个文件，既拖慢列表、分类也没有意义。普通符号链接仍跳过；符号链接到 `/System`、`/usr` 等只读路径的应用标记 `system: true`，只展示、不给卸载入口；打开 `/Applications` 时额外并入 `/System/Applications` 的应用并按名字去重——Finder 的「应用程序」本来就同时显示这两处，页面只读单个目录会漏掉系统自带应用（图书、备忘录等）；
- **应用图标**：`app-icon` 只接受 `.app` 路径，图标文件必须落在该包自己的 `Contents/Resources` 内；转码失败或只有 `Assets.car` 时回 204（前端回落通用应用图标、控制台不刷 404），不影响条目；
- **卸载**：`app-residue` 先按 bundle id 与显示名精确推导残留（Application Support / Caches / Preferences / Saved Application State / Logs / Cookies / HTTPStorages / WebKit / Containers / Application Scripts / Group Containers / LaunchAgents 与对应的 `/Library` 系统级路径），只返回真实存在的条目；确认弹窗逐条列出后才允许 `uninstall-app`。卸载时先尽力退出应用，再删整包与全部残留；普通删除遇到 `EACCES` / `EPERM` 时用一次 `osascript` 管理员授权补删（会弹 macOS 密码窗），用户取消就按「未删除」如实返回，不假装删干净；
- **目录选择**：`pick-dir` 优先走原生 `NSOpenPanel` 小工具——首次把一段 Swift 源码编进 `node_modules/.cache`，服务启动时后台预热，之后点按钮几乎即时弹出；编译 / 运行不可用时回落到原来的 `osascript` `choose folder`。body 里的当前目录作为默认位置，返回 POSIX 路径；用户取消按 `cancelled` 收口，不报错；前端在选择框等待期间把按钮置为 loading（「正在打开目录选择框」）；
- **新建文件夹**：`new-folder` 在当前目录落一个默认名「未命名文件夹」的空目录，重名依次追加 `2、3…`，不覆盖已有文件夹；前端拿到后打开改名弹窗（取消保留条目，不删除）；
- **重命名 / 移动**：`rename` 改一条条目名字，`move` 把文件或文件夹移入目标文件夹；通过 Python 3 调用系统排他重命名（macOS `renamex_np`、Linux `renameat2`），同名条目含失效软链均返回 409；系统不支持时终止操作，禁止回退到覆盖式移动；文件夹不能移动到它自身或其子文件夹内；条目名拒收空名、路径分隔符、`.` `..` 与点开头的隐藏名；前端文件夹与文件统一在弹窗多行文本域改名，打开即聚焦并全选原名，回车保存、Shift+回车换行，空名或未改动时保存按钮禁用；应用不给改名 / 拖拽入口（移动或改名 `.app` 会让 Launchpad 与系统登记失效）；
- **删除**：`delete` 删除一条条目，文件夹连同内部全部内容递归删除、文件直接删除，均不可恢复；前端 hover 文件夹 / 文件瓦片浮出重命名 / 删除按钮，删除先走 `ConfirmModal` 二次确认，弹窗与成功通知按文件夹 / 文件分别出文案；
- **收藏目录**：收藏列表是页面偏好，存 localStorage（不经中间件、不写盘），条目为 `{ path, name, pinned }`，整行点击直达；从没打开过目录时默认打开收藏里的第一条（固定项在前），推出外接盘后也回到这条；内置收藏（`DEFAULT_FAVORITES`）按「一次性投放」补齐：挂载时只看「投放记录（键 `files:favorites-seeded`）里没有、列表里也没有」的条目补进去，补完就把路径记进投放记录——所以有旧列表的老用户也会拿到新加的条目，而用户自己删掉后不会再长回来。目前只有一条：已固定的「系统应用程序」（`/Applications`）——macOS 主目录里也可能有同名 `Applications`（Chrome 应用快捷方式之类），打开后者看不到应用包，投放避免走错。已取消的内置收藏（`RETIRED_FAVORITE_PATHS`，曾经投放过「系统墙纸」）在同一趟里从旧列表剔掉。之后其余条目照旧可取消固定、拖动排序或移除。固定项恒排在最前、不显示移除按钮，未固定项尾部一颗固定图标（固定实心 / 未固定描边，不上强调色）与移除按钮，图标自己吞冒泡；固定组与未固定组之间用一条分割线隔开；所有条目可拖拽排序，拖动只改非固定组内的先后；条目两行展示目录名与完整路径，路径过长省略、hover 显示全文；「收藏 / 取消当前目录」整宽按钮排在列表下方；
- **路径根**：面包屑第一段按当前目录自动选根——`/Users/<用户>` 起为「主目录」（主目录图标、显示用户名）、`/Volumes/<卷>` 起为该卷（移动盘图标）、其余为「本机」（桌面图标、回 `/`）；根可点击直回根路径，根之后的分段按当前路径逐段呈现；
- **加载态**：硬刷新进页时 `loading` 从 `true` 起步，首帧就是骨架 / 遮罩而不是空列表或引导文案；首次进页 / 切目录取数期间列表整块盖一层 `LoadingMask`（毛玻璃遮罩 + 居中转圈，原有内容留在下面、滚动暂不可用），首次取到结果前仍是骨架；点文件夹时先在目标瓦片 / 表格行上出「正在打开…」与 mini loader，该条目暂不可点，这次取数结束即恢复，不常驻；
- **排序**：所有条目（文件夹、应用包、各类文件）统一按**最后修改时间**倒序（新的在前），
  同一时刻按名称升序；类型不参与先后，网格与表格共用同一条序列（`toFilesRows`）；
  直接拖到文件夹时，移动进度结束后统一刷新列表，届时按最新修改时间重新排序；
  中间件的 `updatedMs` 是排序用的毫秒值，`updatedAt` 是同一份时间的 ISO 文本，读不到时记 0 排在最后；
- **分组展示**：设置面板里可开「按类型分组排列」（默认分组，偏好存 localStorage，键 `grouped-display`，显式关过才记住关；表格分组时段头吸顶，滚到表头下沿停住）；开启后网格与表格都按「文件夹 / 应用 / 视频 / 图片 / PDF / Markdown / 其它」切成纵向分段，每段一条分组标题（`GroupHeader`，段外壳是公共 `GroupSections`，笔记页网格共用这一份），空组不出现；**段与段的先后按各段内最新修改时间倒序**，段内沿用统一的时间倒序；标题整行可点折叠收起（网格带高度过渡，表格收起即隐藏该段），网格与表格的折叠状态存在
`localStorage`（键由 `constants.ts` 的 `GROUP_COLLAPSE_STORAGE_KEY` 拼，两档共用一份，刷新后保持；
某一类条目全没了就把它的段键从存储里清掉）；网格段体固定最多摊 4 行，摊不下的下一行由渐隐压住，再给一条「展开（共 N 项）」（公共 `GroupTiles`，笔记页集合网格同用这一份）；分组只是呈现层排布，不改筛选与排序口径；
- **计数口径**：`itemCount` 数直属条目（文件夹 + 文件 + 应用包），不递归子目录，文件页瓦片按它显示「N 个项目」；`imageEntryCount` 数背景弹窗可见条目（直属图片 + 含图直属子目录），弹窗按它计数，不把视频、文档等其它类型计入；单条条目读不到就跳过，不影响同级其它条目；
- **筛选**：前端在已取到本页的摘要上做两档过滤——名称关键词（大小写不敏感子串匹配，过滤文件与应用）与分类勾选（视频 / 图片 / PDF / Markdown / App / 其它，默认全选）：勾了哪类就显示哪类，文件按自身分类、应用按「App」这一档、文件夹按内含分类，空文件夹（直属条目数为 0）不含分类、不参与分类筛选，始终展示；勾了 App 时另列**直属含应用包**的文件夹（`hasApps`，如 `/` 下的 `Applications`、`System` 能点进去），`/Applications` 与 `/System/Applications` 即使扫描没标出 `hasApps` 也按应用目录露出（兜住权限 / 缓存异常）；只有包里深层才有的 app 不算；「全部」与分类列表用一条分割线隔开：「全部」是复选框（全勾选中、部分勾选半选、一个没勾未选，点它全选 / 全清），可同时勾多类。只勾「App」时会自动切到收藏里的「系统应用程序」目录（已在 `/Applications` 不重复打开）。类型勾选与名称关键词都进地址栏 query（`t` / `q`，全选与空关键词不写参数），刷新、复制链接回到同一份筛选；
- **文件夹分类摘要**：`listing.folders[].categories` 给出文件夹内出现过的分类（含深层），中间件按「先浅后深、找齐各档即停」扫描，累计 2000 个条目或 6 层为止，超出预算的深层内容不保证计入；应用包按一条 `app` 分类计入、不再往包里扫；另有 `hasApps` 只表示**直属子项**里有应用包。两者只服务于筛选时决定文件夹露不露出，不是精确的全树统计；
- **类型图标**：后端按扩展名归类，前端按分类换图标（视频与图片上蓝色，其余弱色）；视频帧封面抽取是单独任务。
- **视频预览与截图**：`content` 接口只认视频扩展名（分类表与列表共用同一份），占位视频同样先触发下载到本机再开流，并按 `Range` 回 206
  （浏览器靠它跳转与续播），没有 `Range` 时整份返回；响应带 `Cache-Control: private, max-age=600`
  与 `ETag` / `Last-Modified`（由体积与修改时间算出，文件一变即失效），同一片子重复打开、
  来回 seek 与翻篇回看都能命中浏览器缓存；不带 `Range` 的请求命中 `If-None-Match` 时回 304；`capture` 只接受 PNG data URL，写到 body 里的
  `dir`（缺省 `~/Desktop`），文件名为 `YYYY-MM-DD HH:mm:ss.png`，同一秒重名依次追加 ` (2)`、` (3)`，
  不覆盖已有截图。
- **预览默认全屏**：全站设置里的 Markdown / 图片 / 视频三项「打开即全屏」决定页面预览打开时是否直接铺满
  （图片、视频走 `useBrowserFullscreen` 的 `autoEnter`，Markdown 走 `useModalFullscreen` 的 `defaultActive`）；
  置物架恢复窗不跟（始终从普通尺寸出来）；浏览器拿不到用户手势时静默停在这个尺寸，`F` 仍可手动切换。
- **图片预览**：`GET /api/files/image?path=` 整份返回图片字节（不做 Range），只认图片扩展名
  （分类表里 `image` 那一档，不收 `.svg`），`Cache-Control: no-store`、支持 `HEAD`；
  浏览器直接把它塞进 `<img src>`，前端通过 `ImagePreviewModal` 消费。
  iCloud 云端占位文件先由后端触发下载到本机再读字节；预览期间舞台显示「正在从 iCloud 下载…」，
  真正解码失败才回落「这张图片无法显示」。
  `content` / `image` / `capture` / `audio` / `crop` 五个接口均依赖本机能力。
- **图片裁剪**：图片预览 header 的裁剪图标进入裁剪态，前端按选框从已加载的 `<img>` 重新编码成
  PNG / JPEG / WebP（与源扩展名一致），再调 `POST /api/files/crop`（body `{ path, dataUrl, mode, dir? }`，
  上限 80MB）。`mode: 'replace'` 先写同目录临时文件再 `rename` 原子覆盖源文件（不是先删再写，
  失败时源文件仍是原样）；`mode: 'copy'` 写到 `dir`（未传回落源文件同级）下的
  `<文件名> - 裁剪/` 目录，文件名 `<文件名> - N.<扩展名>`，N 取该目录已有编号的 max + 1
  （删过旧文件也不复用编号），写入带 `wx` 不覆盖；`dir` 走 `resolveDir` 校验，必须是绝对路径。
  只收 PNG / JPEG / WebP——换成别的格式会让扩展名与内容对不上（GIF 还会丢动画）；
  接口返回 `{ crop: { mode, path, name, dir } }`，前端按 `mode` 决定「换地址版本重取图」还是
  「重读目录露出新文件夹」。
- **设为桌面墙纸**：列表里的图片条目（网格 hover 浮出 / 表格行常态）与图片预览 header 各有一颗按钮，
  都只打开二次确认层（`WallpaperConfirm`），确认后调 `POST /api/files/wallpaper`；中间件先按图片接口的规则校验路径。
  最后用原生助手把 `Index.plist` 里所有桌面空间 / 屏幕的 `Desktop` 选项换成这张图，重启 `WallpaperAgent`——
  macOS 26 起它只在启动时读一次配置，不重启就只写文件、桌面不动（旧实现漏了这一步，表现为「提示成功但没变」）。
  写入前自动备份为 `Index.plist.dashboard.bak`；助手需要 Xcode 命令行工具，缺失时提示安装。
- **设为网站背景**：同一批图片条目与图片预览 header 另有一颗按钮（`IconBackground`，列表侧网格 hover / 表格行常态，
  预览 header 里紧挨在桌面墙纸右边），
  二次确认后只写 `app:settings.wallpaper`（`SiteBackgroundConfirm` → `useSiteBackground`），
  **不经中间件、不碰系统桌面**；布局层按这个路径取图铺整站背景。与桌面墙纸是两个动作，提示文案也分开。
- **外部打开**：`POST /api/files/open`（body `{ path, app? }`）用系统 `open` 调起播放器：
  给了 `app` 先试它，其次 `open -a IINA`，再回落 `open <path>`（系统默认播放器），
  返回 `{ app }` 为实际用上的应用名（`default` 表示系统默认播放器）；
  只收存在的绝对路径，非 macOS 直接回不支持。给的是「绕开浏览器」的那条路——
  浏览器解不动的编码（HEVC / mkv 等）或想更快起播时，本地播放器硬解 + 直接读盘快得多。
  `app` 由文件页设置里的「外部应用」提供（候选来自 `video-apps`）。这份候选要读十几个
  `Info.plist`，所以前端带页面级缓存：`fetchVideoApps` 把结果/在途请求记在模块里（失败不缓存），
  `FilesActions` 挂载时用 `resetVideoAppsCache` 清掉——同一次页面停留内反复开关设置面板不再重扫，
  装完新播放器刷新页面即可看到。
  两处入口都用它：视频预览 header 那颗按钮（`VideoPreviewModal` 的 `onOpenExternal`），
  以及把设置改成「外部应用」后点视频直接交给播放器（`useVideoPreview` 的分流，不开弹窗）；
  由页面的 `useVideoPreview` 接成提示；列表里指针停在视频条目上时还会用 `Range` 预取前 512KB 文件头
  （`src/pages/Files/utils/video-prefetch.ts`，同路径一分钟内只拉一次），点开时首帧不必再等一次往返。
- **隔空投送**：`POST /api/files/airdrop`（body `{ targets }`）把文件交给系统 AirDrop 面板。
  浏览器没有能唤起隔空投送的 API，唯一路径是本机中间件调原生助手（`files-airdrop.ts`，
  `NSSharingService(named: .sendViaAirDrop)`）；面板里挑附近设备、发送进度与结果全归系统，
  中间件只做「解析路径 → 校验是常规文件 → 递给助手」这一段。
  **助手是常驻的**：服务启动时编好并起一个，点按钮只往它 stdin 写一行路径，接口等到它回
  `shown`（面板已经摆到前台）再回包——现起现画要等 AppKit 冷启动两秒左右，常驻后这一段没了，
  实测一次点击到回包约 0.1s。助手起来时不激活、不抢焦点（预热不该把用户正在看的窗口顶掉），
  真要画面板前才 `activate`。面板还开着时再点回 `EBUSY`（「先处理完这一次」），不叠第二个面板。
  沉底的三件事：stdin 关掉（服务正常退出）即收工；看门狗每 2 秒比一次父进程，服务被 `kill -9`
  也不留孤儿；面板没在 4 秒内回话就杀掉助手，下一次点按钮重起一个干净的。
  **面板上不写文件名**：那是系统画的，只有一个缩略图 + 投送身份，前端改不了；文件名由前端写进
  成功提示（一份报名字、多份报份数），见 `AirDropButton`。
  `targets` 两种写法：文件页给 `{ path }` 绝对路径；笔记页只持有仓库内相对路径，给
  `{ source, name }`（`english-notes` / `english-grammar` / `tech` / `gov-job`），由中间件按各仓库根解析——
  笔记页因此不必知道仓库装在哪、列表 payload 也不必改成绝对路径。四个仓库根的拼法并不齐：
  语法篇与公考、技术学习的 `name` 自带目录前缀（`grammar/…` / `notes/…` / `study/…`），根要落在仓库根上；
  英语知识库的 `name` 相对 `notes/`，根就那个目录。**按目录再拼一次会把路径接成 `grammar/grammar/…`**，
  这类错只表现为「文件不存在」的提示。
  只收常规文件（文件夹、应用、不存在的路径一律拒），一次最多 20 份，重复路径去重；
  非 darwin 宿主回 `ENOTSUP`。
  入口：图片 / 视频 / Markdown 三个预览弹窗的 header（投当前这一份）、文件页网格瓦片与表格操作列、
  以及各笔记页的网格条目与表格 / 看板行尾。**不受理的**：文件夹与 `.app`（没有可投的单个文件）、
  英语知识库的记录集（`learning-records/*.json` 里的数据条目）。
  前端只在前端侧判一次「出不出这颗按钮」：`canAirDrop()` 要求宿主带本机接口且
  `GET /api/capabilities` 回的 `platform` 是 `darwin`，其余宿主整颗不渲染（不是禁灰）。
- **Markdown 内置预览**：点 `category: markdown` 的条目打开内置 `MarkdownPreviewModal`，正文由
  `GET /api/files/markdown?path=` 单篇读回（只认绝对路径与 `.md` / `.markdown`；超过 8 MB 拒收并提示改用编辑器；
  iCloud 占位先 `brctl download` 再读）。翻篇基于当前目录的 Markdown 列表，刷新只重读这一篇。
  header 带筛选：只有关键词一档，条件记在 `files:preview-keyword`。
  文件页这一扇不接置物架（`shelvable={false}`）：架里的 Markdown 窗按快照的 `storageScope` 分派到英语 /
  技术 / 学习 / 公考的正文适配器，文件页的磁盘路径没有对应适配器，收进去只会恢复不出来。
- **VSCode 打开**：列表摘要里的 `editorOpenable` 由 `files-store.ts` 按扩展名白名单给出
  （源码 / 配置 / 纯文本 / 日志等；Markdown、PDF、Office、压缩包、媒体都不在表内）。这类文件点一下调
  `POST /api/files/open-editor`，`⌘` + 点击同样走打开；hover 时提示「点击通过 VSCode 打开」。
  `openFileInVSCode` 只认 Visual Studio Code（其次 Insiders），都没装就回 404 提示安装，
  不悄悄换成播放器或系统默认应用。
  文件夹另有「用 VSCode 打开」「在访达中打开」两颗按钮（网格瓦片 hover / 表格操作列，同属
  `EntryTileActions`）：前者走同一个 `open-editor` 接口（`kind: 'folder'`，整层作为工作目录），
  后者走 `POST /api/files/open-folder`（系统 `open` 打开目录，返回 `{ app: 'Finder' }`）；
  两者都先按文件夹校验路径，不存在或不是目录时给原因而不是静默失败。
- **列表缩略图**：`GET /api/files/thumb?path=&size=` 给网格瓦片出图——图片走 `sips` 缩成 JPEG，
  视频走 `qlmanage -t` 让 QuickLook 抽一帧、再用 `sips` 转成同尺寸 JPEG（用系统解码，前端的 `video + canvas` 拿不下的编码它也出得来；
  QuickLook 只出 PNG，不转一道缓存盘会被帧图堆起来）。
  `size` 只认 128 / 256 / 384 / 512 四档（缺省 512），由前端按「瓦片宽度 × 设备像素比」选
  （`src/utils/thumb-size.ts` 的 `thumbSizeFor`）：小瓦片按 256 / 384 取图，少解的像素就是少占的解码内存；
  1024 以上不再需要，512 已覆盖 2 倍图下最宽一档。
  按「路径 + 体积 + 修改时间 + 档位」缓存在临时目录，`Cache-Control: private, max-age=600`；转不出来返回 404，
  前端（`@/utils/media-urls` 拼 URL、`FileTile` 的 `onError`）回落分类图标。
  占位文件先落地再转码；列表摘要里 `cloudPlaceholder` 为真时瓦片 / 表格不挂缩略图，
  改摆分类图标 + 下载徽标（Tooltip 提示预览时下载）。
  网格里视频 / 图片的大图由文件页设置决定，只看封面那一项、不跟「视频点击后」的去向：
  视频是 `video-thumb-style` 三档——视频帧走缩略图，应用图标走
  `GET /api/files/app-icon?app=<应用名>`（应用名由 `files-video-apps.ts` 的
  `videoAppBundlePath` 映射成包路径，名字为空回落 IINA），默认档只摆视频分类图标、不请求缩略图；
  图片是 `image-thumb-style` 两档——缩略图走同一个缩略图接口，默认档只摆图片分类图标。
  这三档与播放器名虽然由这一页的设置面板改，键与「哪一档摆哪种图源、盒收成哪一档」归
  `@/utils/media-cover`（读写走 `@/hooks/useMediaCover`）：置物架页按同一份摆瓦片，
  那边没有自己的设置项，改了这边两页一起换。
  视频的「用外部播放器打开」不再挂在体积旁：它就是操作组里的 `VideoOpenButton`（图标取所选播放器，
  网格 hover / 表格操作列同一颗，取不到图标就不画），体积这一行只放体积与时长。
  表格视图（`FilesTable`）仍是小号分类图标，不参与缩略图。
- **视频时长**：网格里视频瓦片在体积右边补一道竖线（`.metaDivider`，1px × 10px、跟副文案同色降透明）
  与时长文案（`1:58:20`，由 `@/utils/format` 的 `formatDuration` 排：不满一小时是 `58:20`）。
  时长由 `POST /api/files/video-durations`（body `{ paths }`，一次最多 400 条）整层问一遍，
  结果按路径缓存在页面层（`useVideoDurations` → `fetchVideoDurations`，模块缓存，切回看过的目录
  不再发请求）；读不出来（容器解不出、iCloud 占位、非视频）就是 `null`，瓦片整段不画、不留空竖线，
  也不弹错。中间件按「原生 AVFoundation 助手（`files-durations.ts`，编译一次、批量读）→
  Spotlight 的 `mdls`」两级取时长，按「路径 + 体积 + 修改时间」缓存在进程内。
  表格视图不显示时长。
- **可用空间**：`GET /api/files` 的 `listing.space` 同时下发启动卷 `/` 的剩余空间，以及当前目录
  所在的那一卷（只在它被判定为外接卷时给，`external` 为 `null` 表示目录就在启动卷上）。
  判定口径是「挂载点在 `/Volumes/` 下、且不等于启动卷的挂载点」，启动卷的 APFS 数据卷
  `/System/Volumes/Data` 不会被当成外接盘；后端用 `df -kP` 一次取挂载点与可用块数。
  读不到（`df` 不可用、路径读不出）`space` 就是 `null`，页面只是不显示那句描述，目录列表照常出；
  页面只把两个数字拼成文案（`src/pages/Files/utils/files.ts` 的 `describeDirSpace`）传给
  `MenuContentLayout` 的 `description`，不自己调 `df`，也不做后台定时刷新。
- **预览读流不牵挂外接盘**：视频 / 图片的字节都经 `openTrackedStream` 打开并登记，
  响应一结束（正常读完、读盘出错、浏览器换页或拖进度条中途断开）由 `pipeline` 销毁读流；
  不在模块里缓存句柄，句柄只跟这一次响应走，页面停多久都不会把盘钉住。
- **推出外接盘**：有外接卷挂载时标题栏显示推出按钮，与当前目录无关。进页面、切回窗口或手动刷新时重读挂载列表。多卷时可在确认窗选择要推出的卷，默认优先当前目录所在卷（常态走强调色，
  与收藏按钮同档）。点击先弹 `ConfirmModal` 二次确认（显示卷名与挂载点）；确认后页面先关掉
  视频 / 图片预览（还开着的预览会继续从盘上取字节，刚放掉的句柄立刻又被拿回去），再调
  `POST /api/files/eject`（body `{ dir }`）。中间件依次做：用 `df` 反查真实挂载点、核对
  `/Volumes/` 与非启动卷 → 销毁本进程这一卷下的读流 → `sync` 落盘 → `diskutil eject`
  （**从不带 `force`**）。成功返回 `status: 'ejected'`（带释放条数）；被别的程序占着时返回
  `status: 'busy'` 与 `lsof +D` 列出的占用进程，页面据此弹第二次确认：用户点「结束 N 个进程并推出」
  后带 `{ dir, killPids }` 再调一次，中间件只结束清单里**同用户、非系统关键**的进程
  （先 `TERM`、等不到再 `KILL`），再 `sync` + 重试；系统进程（Spotlight / Finder 这类）与
  别的用户起的进程只列出来、不做动作。任一步卸载失败都如实报原因，不强制推出、也不假装成功。
  成功后若当前目录在被推出的卷上，切回默认目录（收藏第一条），若那条也在要退的盘上就回落主目录。其它情况保留当前目录并刷新列表。
