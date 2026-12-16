# 代码拆分与引用：本项目落点

通用判据（五维归位、公共化边界、别名与跨模块引用）见 `best-react-code` 的《分层拆分》
《公共化边界：UI 与逻辑分开判》《别名与跨模块引用》。本文件只回答「在这个项目里放哪个文件、
由哪条机器检查拦」，不重复判据；命名见 `docs/naming.md`。

## 页面代码就近放

页面代码写在 `src/pages/<Page>/` 里，页面自己的组件、hook、工具函数都放该页面目录下；只有
**真正跨页面复用**的才上提到 `src/components`（组件）或 `src/utils`（纯函数）。

## 本机服务端

- Express 应用在 `scripts/server/app.ts` 注册业务 Router，由 `scripts/server/index.ts` 独立启动。Vite 插件仅负责前端构建。见 [本机能力](local-capability.md)。
- 各业务的路由、构建快照和数据访问就近放在 `scripts/server/<业务域>/`。路由负责解析请求、调用业务操作、组装响应。读写实现留在本域，避免跨域引用内部文件。
- 多个业务域或宿主共用的请求处理、错误和 Git 操作放在 `scripts/server/shared/`。共享层不依赖具体业务。
- 本机进程管理归 `agent/`，由 Express 转发对应请求。
- 服务端相对导入显式写 `.ts`，让 Node 原生测试与 Vite 解析同一份源码。
- 数据库 SQL 词法处理放 `db-sql-lex.ts`，语句分类与危险判定放 `db-guard.ts`，
  档位、确认和事务执行放 `db-execute.ts`。预检与执行共用批次约束，裸执行语句必须单独提交。

## 前后端共享契约

- Vite 接口与页面共用的传输类型放在 `src/contracts/<业务域>.ts`，两端只用类型导入，不引入运行时依赖。
- 页面可从自己的 `types.ts` 转出共享类型。交互状态留在页面，数据库内部行结构和文件扫描过程的中间值留在服务端。

## 本项目五维落点

先按 skill 的五维与公共化边界判断归属，再按本表落到本项目的具体路径：

| 维度 | 本项目落点 | 本项目附加要求 |
| --- | --- | --- |
| 类型 | `types.ts` | 跨文件共享的 type / interface 不放组件文件里 |
| 纯函数 | `utils.ts`，多了建 `utils/` 目录按主题拆多个文件 | 无 React 依赖；跨页复用先按 skill 判 |
| 副作用 / 状态 | `hooks/`，一个 hook 一个文件（要写说明时提升为 `hooks/<hook>/index.ts` + `README.md`） | 需要 useEffect / useState / 订阅 |
| 展示单元 | 一个组件一个目录：`<name>/index.tsx`（有自己样式规则时再加 `index.scss`） | 页面目录的 `index.scss` 由 `check-structure` 强制 |
| 常量 | `constants.ts` | 魔法数字、文案、插件数组、存储键 |

本表只回答「放这个项目的哪」，不重新定义五维判据；现有文件怎么摆不参与判断。

## 本项目目录与文件形态

- 公共组件先按类型进分类目录：`src/components/<分类>/<组件>/`（分类名单与判据见
  `docs/ui-components.md` 的「公共组件按类型分目录」），分类目录小写、组件目录 `PascalCase`。
- 每个组件目录有 `index.tsx`；样式只在这个组件**要写自己的规则**时才建 `index.scss`
  （外观全交给组件库 props 的不建空文件），CSS Module 类名自动 camelCase；规格写同目录 `README.md`。
- 页面目录另有一条硬要求：含 `index.tsx` 的目录必须有 `index.scss`（`check-structure` 校验，
  没样式就留一个说明性注释占位）。
- 单个 `index.tsx` 只放一个组件、子组件不嵌套 `components/`、局部变量不与 import 同名，按 skill
  的分层拆分与项目入口硬约束执行，本文件不复述。

## 其它已生效的机器检查

禁数组变异（`no-restricted-syntax`）、禁嵌套三元、JSX props 字母序、
`padding-line-between-statements`、`@typescript-eslint/no-unnecessary-condition`。

## 本项目引用检查

- 页面 / 组件目录内部引用自己的文件用相对路径；跨出所属目录用 `@/`（`@` → `src`）。
  公共组件的「自己这一层」指 `src/components/<分类>/<组件>/`。
- 原生 Node 单测直接 import 页面源码的纯函数（`tests/unit/*.test.mts`，别名解析见 `tests/unit/alias-loader.mjs`）：
  这类纯函数文件不许引 `@/utils`、`@/layouts` 这类带运行时 / 跨层依赖的模块；
  确需跨层类型就只引本页内类型，视图模型在本页内另起一份，不回指外壳类型。
- `scripts/check-imports.mjs` 拦两件事：页面 / 组件 / 布局目录内部引用自己的文件必须用相对路径；
  `dependencies` 里的包必须真有源码 import。跨模块别名与不造 barrel 的通用判据见 skill。

### import 分组（`eslint .` 强制，规则来自共享包）

组间必须空一行，组内不空行，顺序固定：

1. `builtin` / `external`：Node 内置、第三方包（`react`、`@mantine/*`…）；
2. `internal`：`@/` 公共能力（`@/components`、`@/utils`、`@/services`…），
   其中 `@/pages/**` 在本块内排在最后（与公共 `@/` 之间空行）；
3. `parent`：`../` 就近引用（父目录，含 `import type { X } from '../types'`）；
4. `sibling`：`./` 就近引用（同目录），样式导入（`*.scss`）排在本块最后；
5. `index`：同目录 index 文件。

类型 import 不单独成组：跟着来源路径走（外部的归 external、`@/` 的归 internal、
就近的归 parent/sibling），所以 `import type { X } from './types'` 和同目录的值 import
在一起，不会被提到文件顶部。

上面这套顺序由 `@liangqingda/eslint-config` 的 `react-typed` 统一强制（1.5.0 起 type 跟随路径、
就近按 `../` / `./` 拆块），本仓库不再在 `eslint.config.js` 里覆写 `import/order`；
值导入里内联 `type` 也由同一套配置的 `consistent-type-imports` 拦下。
