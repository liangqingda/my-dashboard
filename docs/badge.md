# 徽标 / tag 样式与语义色

## 硬规则：所有 tag 恒为浅色底 + 深色字

全站小标签（状态、类型、分类、计量、端口 / 检查项这类对象标记）只有一种观感：
**浅底 + 与底拉开对比的深字**，两种主题都长这样，**不跟暗色反转**。
浓底白字、透明底染字、描边空心都不算 tag。

| 形态 | 判定 |
| --- | --- |
| 浅底深字：走 `--app-tag-bg-<color>` / `--app-tag-ink-<color>` 的 tag | ✅ 唯一形态 |
| 浓底白字（`filled`） | ❌ 禁用。强调不换造型：留在 tag 档内提色阶 |
| 透明底 / 白底 / 渐变底染字（`outline`、`subtle`、`transparent`、`white`、`gradient`） | ❌ 禁用。要弱化就降颜色，不脱底 |
| 由主题决定的深底（组件库 `light` 档在暗色下是近黑、`default` 档是深灰 + 白字） | ❌ 禁用。压在暗色面上与背景糊在一起，看不出是标签 |

落地点：

1. **底色不由组件库 palette 决定**：`main.tsx` 的 `Badge` `vars` 把 `light` / `default` 两档的
   `--badge-bg` / `--badge-color` 换成按语义色取的 tag 色板，色板在 `src/styles/global.scss` 的 `:root`。
   组件库在暗色下会把 `light` 底压成近黑（`gray` 是 `rgb(17 19 21)`，比内容面还暗），
   跟着它走就必然出现「tag 和背景一个颜色」。
2. `Badge` `defaultProps` 固定 `variant: 'light'`：业务漏传也是 tag 档，不会冒出 `filled`。
3. 颜色只有一套语义板（见下节）；纯分类显式传 `variant="default"`，别落回主色。
4. 不走 `Badge` 的自写标签（服务行的端口 / 检查项）按「自写 tag」一节取同一组 token。

## tag 色板

| color | 底 | 字 | 用在哪 |
| --- | --- | --- | --- |
| `gray`（默认） | `--app-tag-bg-gray` | `--app-tag-ink-gray` | 中性 / 进行中 / 纯分类 / 辅助计量 |
| `teal` | `--app-tag-bg-teal` | `--app-tag-ink-teal` | 成功 / 已掌握 / 已归档 |
| `blue` | `--app-tag-bg-blue` | `--app-tag-ink-blue` | 信息 / 熟悉 / 写语句 / 主键 |
| `red` | `--app-tag-bg-red` | `--app-tag-ink-red` | 危险 / 错误 / 错题 |
| `orange` | `--app-tag-bg-orange` | `--app-tag-ink-orange` | 注意 / 结构性变更（DDL） |
| `violet` | `--app-tag-bg-violet` | `--app-tag-ink-violet` | 库内运维分类（SQL admin 这类） |

- 新语义色先在这张表里加一对 token，再在 `constants.ts` 里用；别直接把组件库的 `light` 档当底色。
- 一个颜色只表一类语义，不跨页复用成第二义；`teal` 不兼表 DB「唯一」这类库内属性。

## 语义色板（tag 的 `color`）

| 语义 | color | 例子 |
| --- | --- | --- |
| 成功 / 完成 / 已掌握 / 已归档 | `teal` | 已掌握、已归档 |
| 危险 / 错误 / 不可逆 | `red` | 错题 |
| 注意 / 结构性变更 | `orange` | DDL 结构语句 |
| 信息 / 标识 | `blue` | 知识点、熟悉、写语句、主键 |
| 中性 / 次要 / 进行中 | `gray` | 练习记录、学习中、读语句、运行时、辅助计量（分数） |

- 辅助数值 / 计量（如分数）用 `gray`：比语义色低一档，又仍是浅底深字。
- 纯分类对象名用 `variant="default"`、不传 `color`，别让它落回主色 `teal`。

## 自写 tag（不走 Badge）

要等宽字体、要贴着某行文字的对象标记（如服务的端口 / 检查项）可以自己写 span，底色口径与 Badge 一致：

| 部位 | 取哪一档 | 不许 |
| --- | --- | --- |
| 底 | 中性 `--app-tag-bg`（=`-gray` 档），语义色 `--app-tag-bg-<color>` | 透明底；`--app-accent` 这类实色主色当底；`--app-status-*-soft`（暗色下是深色块） |
| 字 | 中性 `--app-tag-ink`，语义色 `--app-tag-ink-<color>` | `--app-ink-faint` 当 tag 字色（那是弱化说明文字，不是标签字） |
| 形 | 圆角 4px、左右 padding 4–7px、`line-height: 1.4`，与 Badge 同档 | 胶囊 `999px`、松垮 padding |

## 外观与尺寸

- 圆角 `sm` = 4px、左右内边距 4px 由 `main.tsx` 的 theme 统一给，业务不传 `radius` / 自定义 padding。
- 尺寸：表格行内 `xs`；头部横幅 / 成组罗列（对象类型、扩展名）用 `sm`。
