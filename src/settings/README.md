# 应用级设置

全站偏好只有这一份：**读 `@/settings/hooks/useSettings`，改走 `update(patch)`**，
消费方不各自另存 localStorage，也不在页面里再放一份同样的开关。

配色也一样：最终由 Mantine 写到根节点的 `data-mantine-color-scheme`，但存的只有 `colorScheme` 这一项——
组件库自带的 localStorage 管理器不启用（`utils/color-scheme-manager.ts`），否则同一个偏好在
`mantine-color-scheme-value` 还会再存一份，刷新时反过来盖掉设置。

## 存哪、默认是什么

- 一个键 `app:settings`，一个 JSON 对象（键 / 默认见 `constants.ts`，解码见 `utils/settings-codec.ts`）。
  逐字段校验：手改坏一项只回落那一项的默认值，不把整组清空。按「不做历史兼容」的口径，
  改字段名 / 结构直接硬切，不写迁移。
- 键名挂 `app:` 前缀，与页面自己的偏好（`files:*`、`english:*`）分开：
  清理某一页的存储不会把全站外观一起清掉；反过来说，**页内偏好不要往这里塞**。

| 字段 | 默认 | 含义 |
| --- | --- | --- |
| `colorScheme` | `light` | 全站配色：`auto` 跟随系统深浅（切换系统外观当场生效）、`light` / `dark` 固定一套 |
| `glassStrength` | `100` | 全局毛玻璃浓度（0–100），100 是配方原样 |
| `shelfStepScope` | `all` | 架窗「上一个 / 下一个」切哪份格子：`all` 跨组按整条置物架，`group` 只在置物架页上它所在的那一组（同页面、同文件夹链）里绕（header 箭头、`←` / `→`、`[` / `]`、`⌘←` / `⌘→` 同受控；**移除一条之后窗落到哪也读它**）；入口是顶栏系统设置的「置物架」组，页面上不另放开关 |
| `shelfGroupAccordion` | `true` | 置物架页的分组交互：`true` 打开某一组时收起其它展开的组（同一时刻只留一组），`false` 各段各管各的。那一页默认只展开第一组，两项口径配套；入口是顶栏系统设置的「置物架」组 |
| `shelfVideoLimit` | `1` | 置物架里最多留几个视频（1–4）：视频图标的格位与停泊保活的份数是同一个数，选几个就留几个缓存 |
| `switchMotion` | `slide` | 预览换内容（上一条 / 下一条）的动效：`slide` 左右滑动 / `instant` 直接换；置物架换窗不跟它走 |
| `resumeReading` | `true` | 重开 Markdown 预览回到上次读到的位置 |
| `resumePlayback` | `true` | 重开视频预览从上次的播放位置继续 |
| `resumeScope` | `shelf` | 续读 / 续播的作用范围：`shelf` 只对置物架恢复窗生效，页面弹窗每次从头；`all` 对页面弹窗与架窗都生效 |
| `markdownFullscreen` | `false` | Markdown 预览每次打开是否直接铺满；页面弹窗与置物架恢复窗同一口径 |
| `imageFullscreen` | `false` | 图片预览每次打开是否直接整屏；页面弹窗与置物架恢复窗同一口径 |
| `videoFullscreen` | `false` | 视频预览每次打开是否直接整屏；页面弹窗与置物架恢复窗同一口径 |
| `wallpaper` | `null` | 全站背景图绝对路径；`null` 跟主题底色 |

默认值除 `switchMotion` 外刻意与「加设置之前的行为」对齐（续读 / 续播默认开），
用户不动设置就不会觉得哪儿变了；换内容的滑动是后加的统一口径，按用户要求直接作为默认。
`colorScheme` 同理默认固定浅色：跟随系统要自己选，第一次打开不会因为系统是深色就换掉整站外观。
**例外是 `shelfVideoLimit`**：以前固定保活 2 个视频，按用户要求把默认收成 1，上限改由设置决定。
**`resumeScope` 例外**：续读 / 续播开关默认开，但作用范围默认只覆盖置物架恢复窗——页面弹窗每次从头，
改到「所有弹窗」才对页面预览也接上次的位置 / 进度。
**`shelfGroupAccordion` 例外**：这是置物架页后加的分组交互，默认开——那一页一开始就只展开第一组
（页面上钉死 `groupDefaultOpen="first"`，不进设置），同一时刻只留一组摊开才与它配套；
想同时摊开几组，自己关掉这一项。

## 谁在读

| 消费点 | 读哪项 | 怎么落 |
| --- | --- | --- |
| `main.tsx` | `colorScheme` | 渲染前读一次（`utils/read-stored-settings`），作为 `MantineProvider` 的 `defaultColorScheme`，固定深色 / 跟随系统不会先闪一帧浅色；同时传 `utils/color-scheme-manager` 的不落盘管理器，组件库不再往 `mantine-color-scheme-value` 另存一份 |
| `provider/index.tsx` | `colorScheme` | 每次改动调 `setColorScheme(settings.colorScheme)`：Mantine 据此写根节点的 `data-mantine-color-scheme` 换整套令牌；`auto` 时由它盯系统深浅变化 |
| `provider/index.tsx` | `glassStrength` / `wallpaper` | 浓度写到 `documentElement` 的 `--app-glass-strength`；设了背景且当前是暗色再给根节点打 `data-wallpaper`（亮色主题不挂，存的路径保留、切回暗色再生效）。两项都挂根节点：弹窗走 portal，挂在 body 下，只挂布局节点就调不动 |
| `layouts/BasicLayout` | `wallpaper` | 铺整站背景层（按缩略图 512 档取图 `WALLPAPER_THUMB_SIZE`，不取原图——原图解码与整屏 blur 的合成层见 `docs/memory.md`）并给 AppShell 挂 `.glass`（仅暗色主题；亮色回默认底色）：背景层上叠一道画布雾面 `--app-bg-veil`（内容区 72%），雾面全站只出现这一次；顶栏 / 侧栏只再加 22% 的浅着色 `--app-chrome-veil`，内容区不铺底色；表格表头由根节点的 `[data-wallpaper]` 切到同一道浅着色并在本行虚化（`--app-table-head-*`），不叠第二层雾面，弹窗 portal 里的嵌入表格也跟着换；服务列表 / 文件网格这两块盖住画布的内容容器换 `--app-content-well-bg` 那档浅玻璃，底图从下面透出来（不另挂 `backdrop-filter`，背景层已经整张虚化）；两块平时都取凹槽底 `--app-content-well-bg` 同一档，亮色下不再铺纯白卡片贴在画布上。背景层用负层级压在内容面之下，所以 `global.scss` 把 `body` 底色清成透明——Mantine 默认那层白底会把负层级整个盖住（设了背景也看不见） |
| `shelf/provider/hooks/useShelfWindowController` | `shelfVideoLimit` | 视频条目的格位（`upsertShelfEntry` 的第三个参数）与停泊表保活份数（`parkedLimit`）同取这一项；上限调小时停泊表当场释放多出来的实例，架里已有的视频图标不被删（只拦新收的） |
| `pages/Shelf`（经 `CollectionGrid` 的 `groupAccordion`） | `shelfGroupAccordion` | 打开一组时是否收起其它组；同一页还固定传 `groupDefaultOpen="first"`，进页面只展开第一组 |
| `shelf/provider/hooks/useShelfWindowRestore` | `shelfStepScope` | 换窗步进按它选范围（`shelf-window-target` 的 `shelfStepTarget`）；`group` 时组里只剩这一条就没有可切的，`⌘←` / `⌘→` 放行、窗原地不动 |
| `shelf/provider/hooks/useShelfWindowDisposal` | `shelfStepScope` | 移除一条之后窗切到哪一格读同一份判据（`shelfNeighborId` 走 `shelfStepEntries` + `stepItem`）：`group` 时组内没有可切的就关窗，不从别的组顶一条上来 |
| `FreeModal/hooks/useShelfNav` | `shelfStepScope` | header 计数与箭头读同一份范围（`shelfStepEntries`）：`group` 时报的是组内第几格 / 共几格，tip 写「上一个 / 下一个同组窗口」 |
| `PreviewSwitch`（图片 / 视频 / Markdown / 区块 / 记录详情都是它） | `switchMotion` | `slide` 时换块走左右滑动（`@/utils/motion-slide`），`instant` 或系统要求减少动效时内容原地换掉。置物架换窗不读这项，始终滑 |
| `MarkdownPreviewModal/useDocumentScrollMemory` | `resumeReading` / `resumeScope` | 作用范围覆盖当前窗时才还原阅读位置；不覆盖的页面弹窗也不落盘位置 |
| `MarkdownPreviewModal` | `markdownFullscreen` | 每次打开按它决定是否铺满（手动切换只属于这一次）；页面弹窗与 `shelfOrigin="shelf"` 的恢复窗同一口径 |
| `ImagePreviewModal` / `VideoPreviewModal` | `imageFullscreen` / `videoFullscreen` | `useBrowserFullscreen` 按它决定 `autoEnter`；页面弹窗与 `shelfOrigin="shelf"` 的恢复窗同一口径 |
| `VideoPreviewModal/useVideoResume` | `resumePlayback` / `resumeScope` | 关掉或作用范围不含当前窗时既不读续播点也不写进度（留着旧进度下次又会接上，等于没关）；`useRestartOnOpen` 再把每次打开（含置物架接回）的画面拉回片头 |
**浓度只管「半透明底色有多浓」**：三档遮罩、浮层、画布雾面、顶栏 / 表头着色、内容区浅玻璃都乘这个值（0 就是完全透明），
blur 半径、饱和、压在媒体画面上的深色渐变与字色是固定配方——浓度调遮盖力，不调磨砂粗细；
置物架自带一套玻璃，也不在这套配方里。


## 加一项设置

一次落三处：`types.ts` 的字段 + `constants.ts` 的默认值 + `utils/settings-codec.ts` 的校验；
再在 `layouts/SystemSettings/SettingsPanel` 补一个字段，消费方读 `settings.<字段>`。
不需要新存储键，也不需要页面各自存一份副本。

要在首帧之前就生效的字段（目前只有 `colorScheme`）额外同步 `index.html` 里那段预渲染脚本——
它在包加载前就要把根节点属性定下来，读法必须与 codec 一致。

背景模式下公共描线使用半透明色，表头下沿也降低不透明度。无背景时保留主题原色。
