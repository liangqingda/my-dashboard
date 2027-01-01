# 公共能力复用：本项目清单与落点

通用判据（高频中性能力先提、第二处兜底、持久化边界、UI / 逻辑分开）见 `best-react-code` 的
《能力上提与持久化边界》与《公共化边界：UI 与逻辑分开判》。本文件只登记本项目已有的入口、
键名规则与落点，不重复判据。

## 本项目落点

- 纯函数 → `src/utils/<kebab-case>.ts`
- 跨页面状态机 → `src/hooks/`
- 页面自己的状态机 / 纯函数 → 该页 `hooks/` / `utils.ts`
- 组件形态 → `src/components/<分类>/<Name>/`（分类见 `docs/ui-components.md`）

新增同类能力先查下表，再按 skill 判据决定放哪；不要在页面里另写一份。

## 已抽好的能力

只登记**入口**；默认值、坑与行为细节写在该文件的 JSDoc 或组件自己的 `README.md`，这里不复述
（清单是事实，不是规则）。

| 场景 | 用哪个 |
| --- | --- |
| 错误对象转提示文案 | `@/utils/error` 的 `getErrorMessage(error, fallback)` |
| 发 HTTP 请求、解回包 | `@/utils/http` 的 `fetchResponse(url, options)`（要 `Response` 自己读）/ `fetchJson(url, options)`（JSON + `parse` 形状校验）/ `readJson(response, label)`；失败一律抛 `HttpError`（带 `status` / `code`）。不要在页面里直接 `fetch`，也不要在调用方手拼「读取失败（HTTP x）」 |
| 判断一个值是不是普通对象 | `@/utils/is-object` 的 `isObject(value)`（数组与 `null` 都不算） |
| 时间格式化 | `@/utils/format` 的 `formatClock` / `formatTime` / `formatDateTime` / `formatDate`（不要在调用方就地 `new Intl.DateTimeFormat`） |
| 时长（一段秒数）转 `mm:ss` / `h:mm:ss` | `@/utils/format` 的 `formatDuration(seconds)`（播放器控制栏与文件瓦片的时长共用，别再写第二份） |
| 字节数转可读体积 | `@/utils/format` 的 `formatBytes(bytes)`（B / KB / MB / GB / TB，别在页面里再写一份） |
| 多 class 拼接 | `@/utils/cx` 的 `cx(...)`（不要手写模板串拼 class） |
| 键盘事件落点是不是输入框 / 可编辑区 | `@/utils/typing-target` 的 `isTypingTarget(target)`（全局快捷键先问它） |
| 全站快捷键的键位与速查文案 | `@/utils/global-shortcuts` 的 `SHELF_TOGGLE_KEY` / `GLOBAL_SHORTCUTS`（布局监听与顶栏设置同读一份；弹窗内键位不登记在这里） |
| 剪贴板复制 | `@/utils/clipboard` 的 `copyText(text)` 与 `COPY_FEEDBACK_DURATION` |
| 一次性提示（toast） | `@/utils/notify` 的 `notify(data)`（包住 Mantine 的 `notifications.show`：会自动收起的提示与 red 终态错误点整条即关，其余常驻提示只走关闭按钮） |
| 跑一次动作 + 一条结果提示（成功 / 失败文案、挂载守卫） | `@/hooks/useRunWithNotice` 的 `useRunWithNotice()`：返回执行函数，外部打开 / 访达 / VSCode 那一组共用 |
| 复制图标按钮 | `@/components/buttons/CopyIconButton` |
| 页面级刷新 | `@/utils/page-refresh` 的 `requestPageRefresh()` / `onPageRefresh(handler)` |
| 懒加载 chunk 取不到（构建换了一版）时的整页重载 / 「拿最新一版」 | `@/utils/chunk-load` 的 `loadChunk(loader, { reloadOnFailure })` 与 `reloadPage()`（同一版只自动重载一次；后台预取传 `reloadOnFailure: false`，见 `docs/bundling.md`） |
| 页面内容滚过一段后是否出「回到顶部」、并把当前滚动容器收回顶部 | `@/hooks/usePageBackToTop`（`visible` / `backToTop`；只认 `[data-page-scroll-root]` 内的滚动，行为见 `src/shelf/README.md`） |
| 本机媒体的取用地址（缩略图 / 图片 / 视频 / 播放器图标） | `@/utils/media-urls` 的 `fileThumbUrl` / `imageContentUrl` / `videoContentUrl` / `videoAppIconUrl`（路径整段编码，别在页面里手拼查询串）；网格缩略图要传第二参 `size`，取 `@/utils/thumb-size` 的 `thumbSizeFor(tileWidth)` |
| 调起系统目录选择框 | `@/utils/pick-dir` 的 `pickDirPath`（只要路径，取消给 null）/ `pickDirResult`（要区分「取消」时用） |
| 网格瓦片宽度的档位与吸附 | `@/utils/tile-width` 的 `TILE_WIDTHS` / `DEFAULT_TILE_WIDTH` / `snapTileWidth`（文件页用的名单） |
| 缩略图请求限流与离屏卸载（进视口才申请槽位，离屏 3 秒撤 `src`） | `@/hooks/useThumbImage`（配 `@/utils/thumb-slots`，同时最多 2 条在途） |
| 媒体瓦片封面档（视频帧 / 播放器图标 / 种类图标、图片缩略图 / 种类图标）与播放器名的读写 | `@/hooks/useMediaCover`：档位、键名、脏值回落与「哪一档摆哪种图源 / 盒收哪一档」归 `@/utils/media-cover`；设置面板在文件页，置物架页读同一份 |
| Markdown 标题目录 | `@/utils/markdown-outline` 的 `extractMarkdownOutline` |
| Markdown 按标题切块（块 = 标题 + 正文、父块下标、代码围栏内不算标题） | `@/utils/markdown-chunks` 的 `splitMarkdownChunks` / `chunkText` / `markdownHeadingText`（预览正文筛选共用，别再在页面里自己写 `#` 正则） |
| 把本机文件 / 文件夹交给外部应用打开 | `@/utils/open-file` 的 `openFileExternally(path, appName?)`（播放器）、`openInVSCode(path, kind)`（文本文件 / 文件夹）、`openFolderInFinder(path)`（页面与置物架窗口共用） |
| 开合动画的几何算式（`from` / `to` 两个矩形 → 平移 + 等比缩放）、是否要减少动效 | `@/utils/motion-geometry` 的 `shiftBetweenRects(from, to)` / `prefersReducedMotion()`（置物架与弹窗共用） |
| 等一段 Web Animation 收场（`finished` 可能永不 settle，按「时长 + 余量」兜底放行） | `@/utils/motion-settle` 的 `settleAnimation(animation, duration, keepTerminal?)`（新写带 `fill: both` 的动画，收尾清理都挂它） |
| 过渡 / 动画的缓动曲线（Web Animations 用） | `@/utils/motion-easing` 的 `MOTION_EASING`（与 `--app-ease-*` 同值；新写动画不许裸写 `cubic-bezier`，选档见 `docs/motion.md`） |
| 左右换位滑动的时长、起步遮挡、方向几何与动画（置物架换窗与预览换块同一份） | `@/utils/motion-slide` 的 `playSlideIn` / `playSlideOut` / `settleSlide` / `slideEnterOffset` / `slideExitOffset` / `clearSlideStyles`，常量 `SLIDE_IN_DURATION` · `SLIDE_OUT_DURATION` · `SLIDE_EDGE` · `SLIDE_EXIT_PAD` · `SLIDE_IN_EASING`（起步遮挡可按调用方给，置物架压得更宽） |
| 「用户从哪一点打开的」记录（`pointerdown` / 键盘回退、过期判定） | `@/utils/pointer-origin` 的 `readPointerOrigin()` / `resolveOriginRect(origin)` |
| 关窗时「缩回落点」的曲线（回弹 → 收到目标 → 透明度退；弹窗与置物架共用） | `@/utils/motion-shrink` 的 `shrinkToRectAnimation(content, target, { duration, minScale? })`（时长与收尾归调用方） |
| 关窗落点（没换过内容 → 打开点；换过内容 → 页面上标了 `data-content-anchor` 的瓦片 / 行） | `@/utils/content-anchor` 的 `resolveCloseAnchorRect(origin, switchedContentKey?)`（两个关窗路径共用；内容键由 `@/shelf/utils/shelf-content` 的 `shelfContentKey(id)` 取） |
| 单行 / 两行省略文本（默认中间省略，尾部省略传 `ellipsis="end"`）、截断才提示 | `@/components/texts/FreeTruncatedText` |
| 设置面板里的快捷键清单（动作在左、键帽在右，双列 / 单列） | `@/components/panels/FreeShortcutList`（顶栏设置面板传 `columns={1}`） |
| 可折叠的分组标题（网格段 / 表格分组行 / 列表分组段） | `@/components/panels/GroupHeader`（文件页、服务页与两张笔记表格共用；段名旁的条数传 `count`，段容器与底色归调用方） |
| 分组折叠状态（收起集合，同页多视图共用） | `@/hooks/useGroupCollapse`（键类型由调用方给定；传 `storageKey` 就按页存进 localStorage、刷新后保持，同一存储键的多份实例共享一份集合，不传只在会话内记着；可传 `keys`（按渲染顺序）+ `defaultOpen: 'first'` 只展开第一段、`accordion` 打开一组收起其它组，不传即全展开、各段独立；传 `universeKeys`（这一页段键全集）则存储里不在全集的旧键被清掉，组从页面没了就不留状态；另带 `openState`（`all` / `some` / `none`）与 `expandAll` / `collapseAll`，标题栏「全部展开」这类三档开关读它） |
| 笔记页的「分组展示」开关（默认开、显式关过才记住关，存储键由页面给） | `@/hooks/useGroupedPreference(storageKey)`（技术方案、技术笔记、英语笔记、知识库、公考共用；怎么分组归各页 `utils`） |
| 分组视图里「屏幕上真正铺出来的行」（只铺未收起的段，翻篇 / 计数读这一份） | `@/utils/grouped-rows` 的 `visibleGroupRows(rows, groups, collapsedGroups)` |
| 分组段收起 / 展开的高度过渡（按实测高度跑 `max-height`） | `@/hooks/useGroupBodyAnimation`（配 `GroupHeader` 用，收起即卸载条目的表格视图不接；折叠集合被外部一次改掉时——标题栏「全部展开」/「收齐」、手风琴顺手收掉的其它段——同样补一趟同一份过渡，段头点击那条路自己排过的不重演） |
| 上一个 / 下一个是谁（越界折回另一端，围着一份列表循环翻篇） | `@/utils/step-item` 的 `stepItem(items, index, delta)`（`undefined` 表示没得可翻，调用方原地不动） |
| 瓦片 hover 的玻璃遮罩 | `@/components/feedback/TileVeil`（透明度由调用方透传，显隐挂调用方的 `:hover`） |
| 悬停 / 聚焦意图 | `@/hooks/useHoverIntent`（`onEnter` 同步跑测量；浮层要能被指针移进去时传 `{ closeDelay: HOVER_LAYER_GRACE_MS }`，把第三个返回值铺在浮层内容上） |
| 组件是否仍挂载（异步回调写状态前挡卸载后的迟到响应） | `@/hooks/useMounted` |
| 单击 / 双击的区分（单击延后一个双击窗口，第二下到来就作废） | `@/hooks/useSingleOrDoubleClick` |
| 界面状态的本地持久化（展开 / 收起、全屏、视图形态） | `@/hooks/useStoredState` + `@/utils/local-storage` 的 `FLAG_CODEC`（缺失即关）/ `ON_FLAG_CODEC`（缺失即开，只有显式 `0` 才算关）/ `STRING_CODEC` / `createChoiceCodec(choices, fallback)` / `createRangedNumberCodec(min, max, fallback)`（滑块这类固定档位，脏值与越界回落默认）；不在组件里直接读写 `localStorage`，也不自己 try/catch |
| 笔记页的展示形态（看板 / 表格 / 网格，档位由页面给、第一档为默认） | `@/hooks/useNotesViewMode(storageKey, modes)`（技术方案、技术笔记、英语笔记、知识库、公考共用；`mounted` 留着切过的形态，来回切只切显隐） |
| 网格浏览的下钻状态（当前打开到哪一层、顶部路径条、点回某一层） | `@/components/panels/CollectionGrid/hooks/useCollectionTrail(root)`（树由页面按自己的数据拼；某一层被筛掉后停在还能走到的上一层） |
| 一个弹窗的整组偏好（同一次阅读的字号 / 目录收起 / 聚焦勾选…；全屏这类「这一次打开」的尺寸不记） | `@/hooks/useStoredField(key, field, codec)` + `FLAG_FIELD_CODEC` / `createChoiceFieldCodec(choices, fallback)` |
| 「id → 一条带保存时刻的记录」的本地记忆（阅读位置、视频续播点：过期自动删、超条数丢最久没更新） | `@/utils/stored-table` 的 `createStoredTable({ storageKey, maxEntries, maxAgeMs, isValid })`（存 localStorage 的一个键；读写失败静默降级，过期项在读取时顺手删掉） |
| 存储键的拼法（不知道键该怎么起名） | `@/utils/page-storage` 的 `pageStorageScope` / `pageStorageKey` / `scopedStorageKey`；细则见下面「存储键的命名」，不要手拼字符串 |

界面状态持久化的判据（只记用户手动切换的展示偏好，不记数据推导状态）见 skill；本项目的键名规则如下。

### 存储键的命名

界面偏好一律按 `<页面标识>:<组件或能力>` 命名：

- **不带全局前缀**：所有键同属一个应用，`my-dashboard:` 这类前缀区分不了任何东西；
  真正要区分的是「哪一页、哪个组件」。
- **页面标识用路由**：pathname 去掉前导 `/`、段间用 `-` 连（`/english/review-notes` → `english-review-notes`、
  `/english/knowledge-base` → `english-knowledge-base`、`/services` → `services`）；
  拼法只走 `@/utils/page-storage`：有 pathname 的地方用 `pageStorageKey(pathname, capability)`，
  页面 / 组件已经知道自己标识的地方用 `scopedStorageKey(scope, capability)`，别一处手拼、一处走工具。
- **改名即失效，不写兼容**：本项目单人本地自用，页面标识或字段名一改，旧键里的偏好就直接不读；
  不写旧键迁移、不保留旧字段别名。
- 例：`english-review-notes:view-mode`、`english-review-notes:filter-scope`（预览正文筛选，列表筛选已改走地址栏）、
  `english-review-notes:markdown-preview`、`english-review-notes:anchor-section-preview`、
  `english-review-notes:fullscreen`、
  `files:current-dir`、`files:favorites`、`files:view-mode`、
  `files:video-preview`（视频预览的一组偏好）、`files:video-open-mode`、`files:video-app`。
- **应用级偏好**（整个工作台共用、不属于某一页，如主导航收起、置物架）用 `app:<能力>`：
  `app:shelf`、`app:shelf-open`、`app:sidebar`、`app:markdown-scroll`、`app:video-progress`。
- **同一个公共组件挂在不同页面必须各记一套**：页面把标识传给组件（如 `MarkdownPreviewModal` 的
  `storageScope`），组件内部再拼 `<标识>:<组件>`；组件不许自己写死页面标识，否则两页会共用同一份
  字号 / 目录收起。
- 同一组件持有的一组偏好存成一个对象（见上表那一行），字段名也留在该模块 `constants.ts`；
  页面里彼此独立的条件（视图形态、筛选范围 / 关键词）仍可一个键一个值，但前缀必须是这一页的标识；
  只有一项的命名空间不用为了凑格式再多套一层。
- 键名与字段名都不上提成公共常量：页面专属的留在页面 `constants.ts`。

页面全屏的存储键与读取入口单独在 `@/utils/page-fullscreen`（`pageFullscreenKey` /
`readStoredPageFullscreen`，键即 `<页面标识>:fullscreen`）：写入方是 `MenuContentLayout`，
应用级加载占位 `src/components/feedback/PageLoading` 只读它，用于在页面 chunk 挂载前就决定
要不要铺满视口盖住外壳。

自检方法（各条都应当只在上面那些文件里命中，第二行应当没有结果）：

```bash
grep -rn "instanceof Error\|Intl\.DateTimeFormat\|execCommand\|navigator.clipboard" src
grep -rn '`${styles' src   # 手写 class 模板串
grep -rn "localStorage\.(get|set)Item" src   # 应当只命中 src/utils/local-storage.ts
grep -rn "'my-dashboard:" src   # 应当没有结果：键不带全局前缀（用引号只查字面量，跳过注释）
```

## 新增公共能力时

1. 先按 skill 判据确认它真的是「跨页面通用」，并查上表是否已有入口；
2. 再按 `docs/dependencies.md` 判要不要引库；
3. 文件命名 kebab-case，写 JSDoc 说明用途与边界（为什么这么实现）；
4. 抽取后把原处全部改成引用，不留旧实现做对照。
