# 隔空投送按钮（`AirDropButton`）

点一下把一批本地文件交给系统的 **AirDrop 面板**。网页侧没有任何 API 能唤起 AirDrop，
所以真正干活的是本机中间件起的那支 Swift 助手（`server/files/files-airdrop.ts`，
`NSSharingService(named: .sendViaAirDrop)`）：按钮只把「投哪些文件」递过去，
面板里的设备列表、发送进度与结果全归系统。

| 项 | 约定 |
| --- | --- |
| 什么时候出现 | `canAirDrop()` 为假时**整颗不渲染**（返回 `null`，不留空壳）：它要求宿主带本机接口（`isLocalCapable()`）且 `process.platform === 'darwin'`。判断只在这一处，宿主页面不各自写 `navigator.platform` |
| 不可用即不出 | 纯静态托管、Windows / Linux、以及在浏览器里打开构建产物时都没有这条路径——不是禁灰，是压根不画，避免留一颗点了没反应的按钮 |
| 动作 | `requestAirDrop(targets)` → `POST /api/files/airdrop`。服务端调的是**常驻**助手，接口等到面板已经摆到前台（`shown`）才回包，所以提示出来时面板就在那儿了 |
| 反馈 | 成功：一份报名字（「已把「x.png」放进隔空投送面板，选一台接收设备」），多份报份数。**系统面板自己不写文件名**（只有缩略图与投送身份，那是系统画的），名字只能落在这一句里 |
| 面板还开着 | 再点回 `EBUSY`（「隔空投送面板还开着，先处理完这一次再点」），不叠第二个面板；同一条 id 的提示原地换文案 |
| 失败 | 走同一条 `notify`（红色），提示 id 固定 `files-airdrop`：连点几次不叠一摞；文案取错误里的，没有再回落「隔空投送失败」 |
| 发送中 | 按钮转 loader 并挡重复点击，请求回来即复原；系统面板之后的进度不在这里跟踪 |
| 冒泡 | 点击先 `stopPropagation()`：宿主是「整张瓦片 / 整行可点」的列表，投送不该顺带打开那一条 |
| props | `targets`（必填，见下）、`label`（含义，`aria-label` 与 tooltip 文案）、`iconSize`（默认 16）、`size`（默认 `sm`）、`tipDark`（压在深底片 / 媒体画面上时传）、`className`（只补布局） |

## `targets` 的两种写法

- `{ path }`：**绝对路径**。文件页的瓦片、表格行与预览弹窗都用这一种（`entry.path` / `activeItem.id`）。
- `{ source, name }`：**仓库键 + 仓库内相对路径**。笔记页只持有相对路径，由中间件按仓库键找根目录：
  `english-notes`（英语仓库 `notes/`）、`english-grammar`（英语仓库 `grammar/`）、
  `tech`（learn-tech 仓库根）、`gov-job`（learn-gov-job 仓库根）。

中间件只收常规文件：文件夹、应用、不存在的路径一律拒掉，不做批量递归。

## 什么时候用它

所有**本地文件**的入口：预览弹窗 header（图片 / 视频 / Markdown）、文件页网格的瓦片操作条与表格操作列、
笔记类页面的网格条目与表格 / 看板行尾（都经 `NoteRowActions` 的 `airdrop` 槽进来）。
不是本地文件的东西不给它：英语知识库的记录集是 `learning-records/*.json` 里的数据条目，
没有可投的独立文件；程序坞里按记录集取正文的 Markdown 窗同理。
