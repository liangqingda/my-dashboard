# 公共化边界：本项目落点与示例

「提公共」不只指组件：组件 / 外壳、hook、纯函数、类型、常量与文案口径、样式变量、存储键，
都算公共的品种，判据是同一套（要不要提、提到哪一层、提完是不是真的只有一份）。

**通用判据在 `best-reuse-boundaries`**：UI 与逻辑分开判的四种提法、按「规则必须一起变」判是不是
同一件、不许合并的四类信号、唯一形态（不看第二处）、提过头的信号、持久化边界。React 侧配套
（props 中转、memo 的稳定引用）在 `best-react-code`。本文件只写本项目的落点、命名与示例，不重复判据。

## 本项目落点

| 形态 | 本项目落点 | 调用方还留什么 |
| --- | --- | --- |
| UI 与逻辑都提，且不带业务语义 | `src/components/<分类>/<Name>/` | 只传数据与事件 |
| UI 与逻辑都提，但带业务语义 | `src/pages/<Page>/<Name>/` | 页面数据与业务参数 |
| 仅 UI 提公共 | `src/components/<分类>/FreeXxx/`（或既有公共壳） | 选项、文案、`render` / `children`、`onChange` |
| 仅逻辑提公共 | 纯函数 `src/utils/<kebab>.ts`；状态机 `src/hooks/` 或页面 `hooks/` | 自己决定怎么画、画在哪 |
| 仅类型提公共 | 跟它描述的实现同文件导出（如 `@/utils/motion-slide` 的 `SlideDirection`）；只服务一个组件群的放该目录 `types.ts`。不另建 `src/types/`：类型离开实现就没有契约 | 自己组合、自己收窄 |
| 仅常量 / 口径提公共 | 全局的进 `src/utils/<kebab>.ts` 或 `docs/shared-utils.md` 清单里的入口；组件内的放该组件 `constants.ts` | 只取用，不在本地再抄一份字面量 |
| 仅样式提公共 | 全局变量在 `src/styles/global.scss` 的 `:root`；外壳对外提供的配色 / 尺寸变量定义在**外壳自己的 scss** 上（如 `FreeModal` 的 `--preview-paper`），用的人只 `var()` 不重定义 | 自己排版，不改别人的变量值 |
| 两者都不提 | `src/pages/<Page>/` | 全部 |

分类目录、`FreeXxx` 的命名与「唯一入口」判据见 `docs/ui-components.md`；存储键的命名见
`docs/shared-utils.md`。

## 本项目命名与边界

- **`Free` 前缀只给某类对象的全站唯一入口**；只提供某个动作的现成实现、不构成唯一入口的能力件
  不挂 `Free`（如复制、筛选、图标弹层、二次确认、文档预览）。
- 公共件语义边界（页面文案 / 阈值 / 存储键 / 段落标记）与 props 中转，按 `best-reuse-boundaries`
  的判据落到上表对应目录；本项目不在 `src/components` 里补业务分支。

## 本项目已经把手伸到哪儿

这些是判据在本仓的实现，新增同类能力照这个方向落，别另起一套：

- **换块方向只有一个声明口**：`PreviewSwitch/hooks/useSlideDirection`，宿主不传方向就编译不过。
  舞台、程序坞、各弹窗曾各按序号反推，结果互相矛盾——按序号反推在「只有两条」时必反。
- **默认行为跟着共享件走**：`FreeTable`、`FreeModal` 的关窗 / 翻篇 / 全屏键位与时长收在壳里，
  业务只传数据与触发事件；业务层不得监听 `keydown`。
- **能机器兜的就落到 `scripts/check-structure.mjs`**：已有键位归属、`Free` 层唯一入口、`notify`
  唯一入口、换块方向唯一入口四条检查；新增同类约定顺手加一条，比在文档里再强调一遍有用。

## 示例（只作注脚）

| 形态 | 本项目例子 | 为什么这么归 |
| --- | --- | --- |
| ① | `FreeTable`、`FreeModal` 的关窗 / 翻篇 / 全屏键位与框体 | 两个页面要的是同一套行为，没有页面差异 |
| ② | `ConfirmModal`、`FilterButton`、`IconPopoverButton` | 外壳与开合是同一套；筛什么、说明写什么各页不同 |
| ③ | `@/hooks/useStoredState`、`@/utils/format` | 逻辑能共用，界面上放哪、长什么样归页面 |
| ④ | `NoteFilter` 的筛选口径、`NoteEditor` 的块编辑 | 语义只属于这一页 |
| 不该合 | `PreviewSwitch` 的换块（旧块先离场）与程序坞换窗（新旧同速推） | 都是滑动，但编排规则不同：一个先走完旧块，一个两块同速；只共用 `@/utils/motion-slide` 的时长与曲线 |

## 自检

按 `best-reuse-boundaries` 的自查走（正向遍历公共件的 props / 常量问「这个词来自哪一页」、
反向按最近两次改动查同一段），本项目再 grep 两处：

```bash
# 以当前页面为例：把「错题 / 习题」换成任一页面的专有名词
grep -rn "错题\|习题" --include="*.tsx" --include="*.ts" src/components
grep -rn "comboboxProps\|FIELD_STYLES" src   # 同一段字段组合 / 同一套外观常量被复制
```

命中后按落点表判一遍：该提 UI 的封 `FreeXxx`，该提逻辑的收进 `utils` / `hooks`，两者都不同的留在
页面。提完把规格写进组件自己目录的 `README.md`，只有跨文件的判据才回到本文件。
