# 命名：本项目的固定口径

命名形状（类型后缀、`on*` / `handle*`、布尔前缀、常量、动词、缩写、一个概念一个词）见 `best-naming`；
本文件只留本项目的词表、例子与 `pnpm lint` 强制项。

改任何标识符之前先看本文件，同一个概念不许出现第三种写法。机器能判的只有**文件 / 目录形态**
与**枚举后缀**，其余全靠 review，所以口径必须写成人能照判的句子。

## 机器强制（`pnpm lint` 拦）

来自 `@liangqingda/eslint-config`——自定义插件 `liangqingda-react` 的
`filename-naming-convention` / `folder-naming-convention`，以及
`@typescript-eslint/naming-convention`：

- PascalCase 目录模式根：`pages`、`components`、`layouts`、`views`，其下**所有后代目录**一律
  PascalCase；唯一例外是 `components` 的**直接下级分类目录**（`modals`、`buttons`、`tables`…，
  名单在共享包 `config/web-naming-rules.js`），它们用小写，进入之后组件目录仍是 PascalCase
  （清单见 `docs/ui-components.md`）；
- kebab-case 模式根：`utils`、`types`、`hooks`、`store`、`constants`、`consts`；
- 直接位于 `hooks/` 下的文件必须 `useXxx`（camelCase）；
- 主文件名只允许 PascalCase 于 `.jsx` / `.tsx` / `.vue`；PascalCase 树内的文件级例外仅
  `utils`、`index`、`types`、`hooks`、`consts`、`constants`、`store`（所以 `api.ts` 这类要改名）；
- `enum` 必须 PascalCase 且带 `Enum` 后缀。

页面目录该叫什么、路由与菜单标题怎么对齐，见 `docs/pages.md`。

## 类型

| 角色 | 写法 | 例 |
| --- | --- | --- |
| 组件 props | `<组件名>Props` | `FolderTileProps`、`EntryTileActionsProps` |
| hook / 函数的入参对象 | `<名字>Options` | `UseVideoFramesOptions`、`DirectMoveOptions` |
| hook 的出参 | `<名字>Result`，有状态机语义时 `<名字>State` | `UseMediaGateResult`、`DocumentInteractionsState` |
| 领域实体、快照 | 名词，不带后缀 | `FolderEntry`、`AppSettings`、`StoredTable` |
| 取几个值之一 | `<名字>Kind` / `Mode` / `Behavior` / `Scope` | `VSCodeTargetKind`、`SwitchMotionMode` |

- **入参对象只有 `Options` 一种写法**：`Params`、`Args` 已在本仓清零，新增时不要再引入。
- 自己的类型不写 `Type` / `Interface` 后缀，也不用 `Data` 兜底命名——说清是哪种东西
  （`FileEntry`、`StoredRecord`、`ShelfActionText`）；第三方类型名不动。

## 回调与处理函数

| 位置 | 前缀 | 例 |
| --- | --- | --- |
| 传进来的回调（组件 props、hook 入参） | `on` | `onOpenInVSCode`、`onReady` |
| 摊给组件的返回键（hook 返回一组 props 形状的键） | `on`，与目标 props 同名 | `useShelfVideoActions` 返回 `onCapture` / `onOpenExternal` |
| 本模块自己实现、自己绑的（含 `addEventListener` 的监听、返回给调用方去绑的事件处理） | `handle` | `handleKeyDown`、`handleBodyClick`、`handleTrayDrop` |
| 出参里的命令式动作（不是「事件发生了」） | 动词 | `close`、`capture`、`setIndex`、`openFolder` |

判据一句话：**回调只有两种叫法——别人给的用 `on*`，本模块实现的一律 `handle*`**。改名时
`addEventListener` 与 `removeEventListener` 两处要一起改，漏一处就是运行时不响应。
（订阅式 API 如 `onPageRefresh(handler)` 是「接收回调」的入口本身，不受这条约束。）

## 布尔

- 用 `is` / `has` / `can` / `should` / `allow` 前缀，或直接是形容词（`opened`、`disabled`、`dirty`）。
- 名词、介词短语不许当布尔：压在媒体画面上写 `isOnMedia`，不写 `onMedia` / `media`；
  `fullscreenActive` 这类形容词复合可以。
- 布尔 props 跟随组件库口径用裸形容词（`loading`、`opened`），不加 `is`。

## 常量与变量

- 模块级常量 `UPPER_SNAKE_CASE`（`ACTION_ICON_SIZE`、`TILE_GRID_GAP`）；codec 这类「有结构的值」
  用 camelCase 加用途名（`selectedCodec`），不算魔法数。
- 局部变量 camelCase，不用 `data` / `info` / `obj` / `temp` 这种不带信息的名词；
  与 `prev` 成对的「下一份状态」写 `next` 是既有口径，可以继续用。
- 数组 / `Map` / `Set` 用复数（`folders`、`paths`、`headers`），单条用单数；数组变量不写 `xxxList`。

## 函数动词

同一类动作只用一个动词：

| 动词 | 用途 |
| --- | --- |
| `use*` | hook（文件同时受 `useXxx` 规则约束） |
| `is*` / `has*` / `can*` / `should*` | 谓词，返回 boolean |
| `read*` | 读本地文件 / 响应体，返回数据 |
| `fetch*` | 发 HTTP 请求 |
| `load*` | 懒加载模块 / 资源 |
| `get*` | 从已有对象里取一个值，无副作用 |
| `resolve*` | 校验并归一成一个可用值（可能失败） |
| `normalize*` | 把外部数据整成内部形状 |
| `to*` | 纯转换（`toRows`、`toSorted`） |
| `build*` | 组装成结构（树、索引） |
| `describe*` | 拼展示文案 |
| `ensure*` | 保证一次性初始化（幂等挂载） |

## 缩写

- 只保留这些：`dir`（路径字符串）、`id`、`url`、`app`、`thumb`、`ref`、`rect`、`ms`、`px`。
- 不新增 `idx` / `cb` / `fn` / `arg` / `obj` / `tmp` / `val` / `evt` / `el` / `num` / `str`
  （现为 0 命中，别开这个口）。
- 事件参数统一 `event`，不写 `e` / `ev`。

## 一个概念一个词

| 概念 | 用 | 不用 |
| --- | --- | --- |
| 列表里的一条文件夹 | `folder` | `directory`（只剩 `DirectoryGrid` 这个组件名，指「当前目录的网格」而不是「一条文件夹」） |
| 文件夹的路径字符串 | `dir` | `folderPath` 与 `dir` 两套混写 |
| 列表里的一条 | `entry` | `item`（`item` 只给 Mantine 选项、预览列表这类通用数组元素） |
| 文件 / 文件夹的路径参数 | `path`（与接口字段同名时参数写 `pathValue`） | 两种写法在同一文件里混用 |
| 收起预览窗的那条停靠条 | `shelf`（置物架：`app:shelf`、`/shelf`、`ShelfProvider`） | `dock`（改名前的旧词）；架内部的「切换范围 / 条目列表」是另一层，用 `shelfStepRange` / `useShelfStepRange` / `useShelfStepList`，不叫 `shelf` |

## 落点

这套口径现在只有这一个项目在用，所以写在 `docs/`。第二个项目也要用时整节搬进
`best-react-code` 的《命名》，这里只留指针——同一句话不要在两处维护。