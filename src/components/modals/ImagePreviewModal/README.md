# ImagePreviewModal

文件页的**图片预览弹窗**：整图展示 + header 上的图片列表（固定操作组）/ 裁剪 / 保存口径设置。与 `VideoPreviewModal` 同形
（同一个 `FreeModal` 外壳、同一个 `PreviewItemList`、同一个 `useBrowserFullscreen`、同一套浮层
header 与 hover 显隐），展示层与视频侧的 `FreeVideo` 对称：舞台走 `FreeImage`；
去掉播放器那一套：没有播放 / 快进 / 静音 / 截图。

## 它锁了什么

- 结构：header（标题 + 张数 / 翻篇 + 业务操作 + 外壳固定操作）浮在整图之上，正文只有一张黑底舞台。
  业务操作从左到右分**两组、组间一条竖线**（竖线走外壳的 `HeaderDivider`，与壳自己那条同一份几何）：
  裁剪 / 裁剪设置 ｜ 编辑（重命名）→ 删除 ｜ 设为桌面墙纸 → 设为网站背景；
  **图片列表不在这几簇里**：它走外壳的 `headerFixedLeading`，与收架 / 隔空投送 / 全屏 / 关闭同一组
  （Markdown 预览的文件列表也在这里，三类预览的列表入口因此位置一致）；
  **编辑与删除是同一组**（编辑在左、删除在右，左右各有线），**两颗背景按钮是同一组**（墙纸在左）；
  再往右是外壳的收起到置物架 → **隔空投送** → 全屏 → 关闭（隔空投送走 `headerFixedTail`：投出去也是
  「这扇窗往外走」，跟收架 / 全屏同一组，不占业务操作那几簇；只有传了 `airdrop` 才画，裁剪态跟整组固定操作一起收起。
  **全屏固定在整排最右**，只隔着关闭前那条分界）。
  已收录到置物架时点遮罩改成收进置物架（窗口刚拿回焦点的 400ms 内除外），关闭按钮与 `Esc` 也按收录口径走；
  header 里**没有**「加入 / 移出待拖拽区」那颗按钮——批量只从列表瓦片攒，预览里不动那一批；

- **打开即全屏**读全站设置 `imageFullscreen`（`@/settings`）：页面预览与置物架恢复窗每次打开都尝试进整屏，
  浏览器不给手势就静默停在这个尺寸；
- **header 是毛玻璃浮层**（`FreeModal` 的 `headerOverlay`）：打开即是收起态，
  先把整幅图看全；隐藏时淡出上移且不挡点击；
- **跟指针自动显隐**：鼠标一动浮出、静止 1s 收起，指针停在 header 上不收起——与视频预览同一套节奏
  （`useAutoHideHeader`）。画面本身不挂单击动作：点一下不再开合 header，也不占双击窗口；
- **双击切全屏**：双击画面进出整屏全屏（与 `F` 同一档，走同一个 `useBrowserFullscreen`），
  第二下直接生效，没有「先等 300ms 看是不是单击」的延迟；
- **关窗顺手复位**：`Esc` / 关闭按钮真正关窗，已收录时点遮罩收进置物架；两者都退出整屏全屏并把列表弹层
  与设置弹层清掉；
- **图片列表收进 header 的固定组**：不常驻侧栏，header 右侧固定组最左一颗「图片列表」图标按钮点开一层（按钮正下方），
  列当前目录的全部图片（顺序 = 翻篇顺序），高亮正在看的一张，整行可点切换并合上弹层；
  弹层开着时按钮保持主色、header 恒可见；此时点图片**只收弹层**，不再把 header 一起带回去；
  图片列表与裁剪设置统一走 `SHELF_POPOVER_Z_INDEX`（1020），置物架恢复窗里也压过窗口与置物架条；
- **裁剪是一档模态**：header 的裁剪图标把画面换成裁剪层，不进裁剪就仍是原来的整图翻篇。
  裁剪态里翻篇 / 全屏 / 删除 / 空格 / 点遮罩 / 关闭按钮全部让位，`Esc` 先退裁剪（由外壳的
  `onRequestEscape` 接管），`Enter` 保存；保存与取消都只经 header 里那一组按钮，失败给提示、状态不丢；
- **保存口径收在 header 的设置弹层**：替换源文件（默认）或另存到所选目录下的
  `<文件名> - 裁剪` 目录（未选目录时回落源文件同级；文件名为 `<文件名> - N.<扩展名>`，
  N 递增）；另存父目录与保存方式都按 `storageScope` 记在 `<scope>:image-preview`
  的 `cropSaveMode` / `cropDir`，下次打开沿用。设置弹层与图片列表弹层互斥，任一层开着
  header 都恒可见；
- **只裁 PNG / JPEG / WebP**：编码保持源扩展名（选框按图片显示区域的比例记录，保存时按
  `naturalWidth / naturalHeight` 换算像素）；其它格式的图，裁剪按钮直接置灰，指针停上去的 tip
  说明「只支持 PNG / JPEG / WebP」——换格式会让扩展名与内容对不上，GIF 还会丢动画；
- 换图后左上角浮出一下「3 / 12」，1 秒后自己收掉（`PreviewCounter`）：入口不只翻篇（按钮 / 列表 /
  键盘），删掉当前这张后顺位切到下一条同样算——切换序号（`switchTick`）由持有 `activeId` 的那一层
  统一产出，弹窗不在自己的 handler 里另数一份；
  header 默认藏着，用户只需要知道「现在第几个」，不必把整条 header 带出来；刚打开时（还没换过）不出现；
- 删除只开二次确认层（`onRequestDelete(id)` → 页面的 `DeleteEntryConfirm`），不在弹窗里直接删；
  编辑（重命名）同样只开页面已有的那扇重命名弹窗（`onRequestEdit(id, name)` → `RenameEntryModal`），
  弹窗不改文件名、改名后的列表刷新也归页面；
  设为桌面墙纸同理（`onRequestWallpaper(id, name)` → 页面的 `WallpaperConfirm`），弹窗不碰系统设置；
  设为网站背景（`onRequestSiteBackground(id, name)` → 页面的 `SiteBackgroundConfirm`）只改本站背景，
  与桌面墙纸紧挨着排、是同一组「换背景」动作，但确认层与提示各走各的；
  删除确认开着时 header 也恒可见（与列表弹层同一档：`suspended` 强制显示）；
- 舞台：整图 `object-fit: contain` 居中装下，加载时压暗并转一个 loader；
  读不出来给「这张图片无法显示」，不留空白也不弹通知；
- **舞台跟着外壳的档位走**：框体走 `FreeModal` 的 `fill`——页面里打开的这一扇是居中窗（上下各
  80px、宽度 `min(1200px, 92vw)`、四边描边与圆角都在），从置物架图标打开且架条露着时才铺满架条
  上方那一整块；图片在框里 `contain` 居中，空出来的部分落在黑场（`.contentStage` 把框体
  底色定为 `#000`），与整屏全屏同一个观感；比例不裁不变形。不再按图片固有比例收框——
  尺寸只由外壳这一档决定；
- **整屏全屏铺满**：全屏时 `FreeImage` 把图片盒子换成舞台大小再 `contain`，像素比屏幕小的图
  （裁剪过、缩略原图之类）也按比例放大到贴住长边；比例与屏幕不一致时只有长边一侧留黑边，画面不裁。
  裁剪态不铺（选框按布局尺寸量，盒子一撑大就对不上）；收起进置物架前先退出全屏，恢复窗回到默认铺满档；
- 放大 / 平移：捏合缩放（1–5 倍）、放大后两指滑动（滚轮同一条路径）平移画面（见下面
  「放大与平移」一节，实现与通道在 `src/components/file-preview/FreeImage/hooks/use-image-zoom-pan/README.md`）；
- 提示与控件配色：header 里的 tooltip、图片列表的省略提示固定深底浅字（`tipDark`），
  标题、图标与计数同步取媒体浮层浅字档，压在画面上不随主题反转。

## 放大与平移

| 手势 | 效果 |
| --- | --- |
| 触控板两指外扩 / 内收（Safari 走 `gesture*`，其余浏览器走带 `ctrlKey` 的 `wheel`） | 放大 / 缩小，以指针位置为锚点 |
| `Ctrl` + 滚轮 | 与捏合同一条路径（桌面鼠标的替代入口） |
| 放大后两指滑动（触控板）/ 滚轮 | 平移画面（往下滑动看到图片下半部分） |

- **倍率 1–5**：1 是「整图装下」，不再往下缩；位移怎么夹、锚点怎么算在
  `src/components/file-preview/FreeImage/hooks/use-image-zoom-pan/README.md`；
- **只认 `wheel` 一族手势**：捏合（带 `ctrlKey` / Safari `gesture*`）改倍率，两指滑动（不带
  `ctrlKey` 的 `wheel`）平移；不做指针拖拽，也就不需要在拖完那一下吞掉 `click`；
- **双击口径不变**：画面没有单击动作，双击只切整屏、不兼作缩放开关——两指滑动是平移，与它不冲突；
- **换图即复位**：`FreeImage` 按 `activeItem.src` 换实例，翻篇 / 选中别的图 / 重开弹窗都回到 1 倍；
- 图片还在加载、读不出来或进裁剪时不改倍率（捏合仍会拦掉浏览器的整页缩放）、也不平移。

## 裁剪

| 操作 | 效果 |
| --- | --- |
| header 裁剪图标 | 进裁剪态：先缩放回 1 倍、放大 / 平移关掉；选框默认居中 80%，8 个手柄改尺寸（最小 32px），框内拖动平移 |
| `Enter` / header「保存」 | 按选框重编码并写盘；保存中按钮转 loader，成功后退出裁剪并刷新画面 |
| `Esc` / header「取消」 | 退出裁剪，原图不动（裁剪态的 `Esc` 只退这一层，不关弹窗） |
| header 设置图标 | 弹层里选「替换源文件 / 另存新目录」；另存时可点「选择目录」挑父目录，改完即写进偏好，下次沿用 |

- 选框存的是**相对图片显示区域的比例（0–1）**，窗口缩放 / 窗口改尺寸都不改变已选的范围；
- 保存成功后按收口模式刷新：`replace` 给 `<img>` 的地址加版本参数重取（地址不变时浏览器可能复用旧帧），
  `copy` 重读当前目录，把新建的「`- 裁剪`」文件夹露出来；
- 落盘细节（原子覆盖、目录与编号、80MB 上限）见 `src/pages/Files/README.md` 的「图片裁剪」。

## 键盘

| 键 | 动作 |
| --- | --- |
| `[` / `]`、`←` / `→` | 上一张 / 下一张（方向键不开快进，图片没有时间轴）；首尾相接循环，只有一张时两端都置灰 |
| `L` | 开合图片列表（与点 header 那颗「图片列表」同一条路；裁剪态没有列表按钮，键也收掉）。header 藏着时先把它浮出来、落位后再开列表——收起态整条上移，按那个位置开出来的弹层会浮高一整条 |
| `F` | 全屏 / 退出全屏 |
| `Esc` | 裁剪态先退出裁剪；否则关窗——整屏里这一下 Esc 被浏览器吞掉，退掉整屏后仍按同一口径收场 |
| `Enter` | 裁剪态保存（由 `extraKeys` 挂进外壳的键位表；非裁剪不动作） |
| `Delete` / `Backspace` | 触发删除确认 |
| `空格` | 收进置物架（不可收起时无动作；只有视频预览按自己的设置把空格指向播放 / 暂停、收进置物架或关闭弹窗） |

删除确认开着时整组快捷键与焦点陷阱都交给那一层（`blocked`），与视频预览同一口径。

## props

见 `types.ts`：`opened` / `items` / `activeId` / `blocked` / `storageScope` / `switchTick` / `onClose` /
`onSelect` / `onRequestDelete(id)`（不传则没有删除按钮与删除键）/
`onRequestEdit(id, name)`（不传则没有编辑按钮）/
`onRequestWallpaper(id, name)`（不传则 header 没有那颗按钮）/
`onRequestSiteBackground(id, name)`（不传则没有网站背景那颗按钮）/ `onCrop`
（不传则没有裁剪与设置按钮）/ `airdrop`（`boolean`，默认假：传真才在 header 的固定操作组末尾
（收架按钮右边）画隔空投送，投的是**当前这张**，条目 id 就是文件绝对路径；那颗按钮本体是公共的
[`PreviewAirDrop`](../../buttons/PreviewAirDrop/README.md)）。

- `switchTick` 由持有 `activeId` 的那一层给（文件页是 `usePreviewList`）：翻篇、列表点选，
  以及**删掉当前这张后顺位切到下一条**都会加一，弹窗只把它转给 `PreviewCounter`；
  打开与关窗归零，所以刚打开不闪；

- `onRequestEdit(id, name)` 只把「要改哪一条」交回去：重命名弹窗、提交与列表刷新都归调用方
  （文件页走 `editFileEntry`），弹窗不碰文件名；改完名路径就变了，预览按「当前这张已不在
  `items` 里」收起——与删掉当前这张同一套判定；
- `storageScope` 必填：保存口径偏好记在 `<scope>:image-preview` 的 `cropSaveMode`，同一份弹窗挂到
  第二页时由那一页传自己的标识；
- `onCrop` 收 `(request: ImageCropRequest) => Promise<ImageCropResult>`：弹窗只产 data URL、
  `mode` 与另存父目录 `dir`，写盘、刷新目录、决定怎么重取画面都归调用方（`useImagePreview` →
  `cropImage`）；
- `onPickCropDir` 调系统目录选择框挑另存父目录（返回 `null` 表示取消）；不传则设置面板里的
  路径没有「选择目录」，另存回落源文件同级；
- `items` 的 `id` 用文件路径，与页面的删除、选中状态同一套标识；**点图标从置物架打开的窗**例外：
  图片列表下拉改列与 header 计数同一份架条目格子（`useShelfStepList`），点一条切到对应架窗，
  页面唤起接管的窗仍按这份 `items`；
- `src` 由页面用 `imageContentUrl` 拼（`/api/files/image?path=`），弹窗只负责显示；
- `activeId` 不在 `items` 里时组件整块不渲染（条目被删或换了目录）。

## 内部件

- `FreeImage`（公共件，`src/components/file-preview/FreeImage/`）：单图舞台（加载 / 失败态 + 放大 /
  平移）。弹窗用 `key` 换实例重置，裁剪选框从它的 `overlay` 挂进舞台（回调给图片盒子）；
  规格写在那份 README 与 `hooks/use-image-zoom-pan/README.md`，弹窗这里只管什么时候开裁剪。
- `ImageListMenu/`：固定操作组里的「图片列表」按钮 + 点击弹层，开合状态由弹窗持有（弹层开着时
  header 要恒可见），条目排布走公共的 [`PreviewItemList`](../../panels/PreviewItemList/README.md)。
- `ImageHeaderActions/`：业务操作组（裁剪 / 裁剪设置），只管入口与裁剪态的
  「取消 / 保存」；两层弹层的开合与互斥归弹窗那份 `panel` 状态（列表快捷键 `L` 与
  header 恒可见都要读它）。抽出来是为了让弹窗本体只编排舞台与键位，
  不因按钮与弹层开关撑破行数上限；格式不支持的图，裁剪按钮禁用、tip 说明原因。
- `ImageEntryActions/`：第二组（编辑 + 删除），两颗相邻、编辑在左。
- `ImageBackgroundActions/`：第三组（设为桌面墙纸 + 设为网站背景），两颗相邻、墙纸在左。
  弹窗按「三簇 + 簇间 `HeaderDivider`」拼进 `headerActions`：哪一簇不在（能力没传、或正在裁剪），
  连它前头那条线一起不画，不留孤线。
- `FreeImageSelection`（公共件，`src/components/file-preview/FreeImageSelection/`）：裁剪选框
  （遮罩 + 选框 + 8 个手柄），由弹窗经 `FreeImage` 的 `overlay` 挂进舞台；比例一律按舞台给来的
  图片盒子算，`transform: scale()` 不会把坐标算歪，叠层自己也不量 DOM。进裁剪时 `FreeImage` 传
  `interactive={false}`，先把倍率回 1；规格写在那份 README。
- `ImageCropSettings/`：保存口径弹层（`IconPopoverButton` + `FreePanelGroup` + 分段选择：
  替换源文件 / 另存新目录；`copy` 档下补一行「路径 + 选择目录」），只出 `mode` 与 `cropDir`；
  两种落点的规则写在本 README 与 `src/pages/Files/README.md`，面板里不再铺说明文字。
- `hooks/use-image-crop/`：裁剪会话状态（`active` / `rect` / `saving` / `supported` 与
  `start` / `cancel` / `setRect` / `save`），失败提示与「保存后通知页面」也在这里，规格见目录内 README。
- `utils.ts` / `constants.ts`：裁剪纯函数（比例 → 像素、canvas 重编码、扩展名 → MIME）与偏好键
  （`IMAGE_PREVIEW_CAPABILITY` / `CROP_MODE_FIELD` / 默认 `replace`）。

### 收起到置物架

描述符快照存整个目录的最小字段（`id / name / src`）与当前条目，恢复后照常翻篇、计数与全屏；
裁剪、删除、墙纸 / 网站背景与页面弹窗逐项对齐：页面还挂载时用登记的页面回调，
页面不在时由窗口用同一份页面 hook 的后备实例完成（动作不复写，只换数据源）。
编辑（重命名）要页面那扇重命名弹窗，页面不在时窗口就不传这颗（与删除同一套能力桥）；
裁剪或上层确认开着时不可收起；
整屏全屏开着可以收起，收起前先退出，恢复窗按「打开即全屏」设置定初始尺寸。契约见 `src/shelf/README.md`。

## 换图动效

整图块套 `PreviewSwitch`：翻篇 / 列表点选 / 删掉当前这张后顺位切换时，上一张按
`@/utils/motion-slide` 的左右滑动离场（静态快照）、新一张从另一侧进来，与置物架换窗同一份实现。
系统设置「切换动效」选「直接切换」或要求减少动效时不播，画面原地换掉；开窗 / 关窗 / 从架恢复不走这条。
