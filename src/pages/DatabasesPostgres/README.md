# PG 页（数据库 → PG）

浏览、改数据、改结构、运维本机 PostgreSQL 的一个页面，入口 `/databases/postgres`，
侧栏收在「数据库」分组下（分组的第一项就是它）。只在本机宿主可用
（`isLocalCapable()`），数据来自 Vite 中间件的 `/api/db/*`，不经过 agent 代理。

## 三档模式

右上是档位开关，**不落盘**：每次进页面都从「浏览」开始，要写自己切。

| 档位 | 放行 | 界面表现 |
| --- | --- | --- |
| 浏览 | `read` | 行编辑器、新增 / 删除、会话终止、快照、装扩展全部隐藏或禁用 |
| 编辑 | `read` + `write` | 数据页可增删改行；会话终止、快照、装扩展仍禁用 |
| 管理 | 全部 | 会话终止、快照、装扩展可用 |

档位只是界面先拦一道，服务端 `db-execute.ts` 的 `modeAllows` 会再判一次并回 `EMODE`。
所以「把按钮藏了」不算安全边界，改前端不放松后端。

## 语句怎么分类

`server/databases/db-guard.ts` 按顶层分号切分，抹掉注释与字符串后判类：

- `read`：`SELECT` / `EXPLAIN` / `SHOW` / `VALUES` / `TABLE`；`SELECT ... INTO` 判 `ddl`。
- `write`：`INSERT` / `UPDATE` / `DELETE` / `MERGE`；`WITH` 后面跟着写语句也算。
- `ddl`：`CREATE` / `ALTER` / `DROP` / `TRUNCATE` / `COMMENT` 等。
- `admin`：`VACUUM` / `ANALYZE` / `REINDEX` / `COPY` / 会话函数等副作用语句，认不出的也归这里。事务控制语句直接拒绝。

两条硬规则：

1. `BEGIN` / `COMMIT` / `SAVEPOINT` 由页面统一管，手写这些直接 `EINVAL` 拒掉。
2. 危险语句给一句 `confirmPhrase`（要手打的表名或对象名）：`DROP` / `TRUNCATE`、
   没有 `WHERE` 的 `UPDATE` / `DELETE`、`ALTER TABLE ... DROP COLUMN`、`ALTER SYSTEM`。
   打错字本地先挡住，服务端再比一次，不符回 `ECONFIRM`。

## 查询与缓存

- PostgreSQL 类型名缓存最多保留 60 秒，最多 64 个库。写事务提交后清除对应库的类型名缓存，
  裸执行后清除全部类型名缓存。

- SQL 台逐行处理结果，每个结果集最多保留前 500 行，单元格展示上限为 2000 个字符，二进制按十六进制预览。驱动仍接收全部行，以保留完整的行数和写入结果。
- 分页只读取一页加一行，用额外一行判断是否可翻页。列信息和按筛选条件统计的总数最多缓存 15 秒，共 128 项。当前页数据和编辑原值每次重读。
- 首次计数和取页并行。计数超过 500 毫秒时使用全表估算值，带筛选时估算不反映匹配比例。
- 手动刷新和本页写入使对应库的分页缓存失效。其他客户端的改动可能在缓存到期前影响总数和列信息，点击刷新可立即重读。

## 写路径

- 行级增删改：`db-mutate.ts`，值全参数化，列名先跟目录核对；行定位是 `rowId`
  （完整主键 JSON，使用未裁剪的 PostgreSQL 文本值），无主键表仅允许浏览和新增。
- 单行写入在事务内核对影响行数，非一行则回滚并返回 409。
- 删除确认固定点击时的主键与预览，刷新列表不会改变目标。
- 排序同值时按剩余主键排列。无主键实体表用 tableoid 和 ctid，普通视图缺少稳定行标识。跨页期间数据变化仍可能影响 OFFSET 分页。
- SQL 台按列位置保留同名列，多个结果集展示最后一个。
- 列表可截断展示值。编辑弹窗按主键读取完整原值，只提交变化的列，区分空串与 NULL。
- SQL 台：`preview`（分类 + 每档放行 + 单条 `EXPLAIN` 估算行数）→ 危险语句弹窗手打非空短语 →
  `execute`。预检与执行共用批次校验；多语句共用一条事务。`VACUUM` 这类不进事务的语句
  必须单独提交，与其它语句混批时返回 `EINVAL`。
- 包含 DDL 的批次执行前自动 `pg_dump -Fc` 快照（`snapshot: false` 可关），失败只记 note 不挡执行。
- 数据库连接池最多保留 64 个，优先关闭最久未使用的空闲池；全部繁忙时拒绝创建新池。
- 每次写都记 `~/.config/my-dashboard/db-log.jsonl`（超过 2MB 裁到最近 500 行），
  在「运维」页签读最近 50 条。

## 页签

| 页签 | 内容 | 写动作 |
| --- | --- | --- |
| 数据 | 分页 / 排序 / 筛选，行级增删改 | 编辑档起 |
| 结构 | 列的清单、索引清单；类型徽章与活行 / 死行摆在标题行，体积左侧目录已有 | 只读（运维动作到 SQL 台手写） |
| SQL | 预检 + 确认 + 执行，结果表格，20 条会话内历史 | 按档位与语句类别 |
| 会话 | `pg_stat_activity` | 管理档：终止某个 pid |
| 运维 | 实例指标、表健康、未使用索引、锁、扩展、执行日志 | 管理档：快照、装扩展 |

数据不轮询：进页面、页面重新可见 / 窗口聚焦（`onPageRefresh`）、手动刷新三个时机取数。
SQL 台输入为空或只有空白时禁用标题栏执行按钮，执行期间也禁用。切走 SQL 页签会清空输入。

数据表格与 SQL 结果共用 `RowsTable`，列宽按内容算（见 `docs/ui-components.md`「动态列的表格按采样内容算宽」）：类型串先归一（`pg_type.typname` 与 `format_type()` 两套口径），宽度取表头与当前页前 100 行里最长的一条，写进 `colgroup`；文本列里只留最长的一列吃剩余，固定列（时间戳等）整条装下不省略。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/db/overview` | 版本、连接数、库清单（整库 + 业务对象两档体积）、运行时长 |
| GET | `/api/db/catalog?database=` | schema → 表 / 视图 / 物化视图；系统 schema（`pg_catalog`、`information_schema`）也在树内，临时命名空间 `pg_temp_*` 除外；目录树业务 schema 在前、系统 schema 置底且默认收起 |
| GET | `/api/db/table?database=&schema=&name=` | 列、索引、体积、行数 |
| GET | `/api/db/rows?database=&schema=&name=&page=…` | 分页行数据 + `rowIds` + 是否可编辑 |
| GET | `/api/db/activity` | 当前会话 |
| GET | `/api/db/health?database=` | 实例指标、表健康、未使用索引、锁、扩展 |
| GET | `/api/db/log?limit=` | 执行日志，新的在前 |
| POST | `/api/db/preview` | 分类、每档放行、危险短语、影响行数估算 |
| POST | `/api/db/execute` | 执行，带 `mode` / `confirm` / `snapshot` |
| POST | `/api/db/rows/detail` | 按完整主键读取编辑原值 |
| POST | `/api/db/rows/{insert,update,delete}` | 行级写入 |
| POST | `/api/db/session/terminate` | 终止会话（管理档） |
| POST | `/api/db/backup` | 手动 `pg_dump` 快照（管理档） |

错误码：`EMODE` 403（档位不够）、`ECONFIRM` 409（确认短语不符）、`EINVAL` 400（语句不合法）、
`EFORBIDDEN` 403（数据库拒权）、`ENOENT` 404（对象不存在）。

## 体积口径

库清单给两档体积，口径不同、别互相加：

- `sizeBytes` / `sizePretty`：整库（`pg_database_size`），含 `pg_catalog` 系统目录
  （每个库 initdb 自带 ~8 MB，不随业务数据涨），顶栏「库」指标汇总用这档。
- `userBytes` / `userPretty`：业务对象合计（表 / 分区表 / 视图 / 物化视图，不含
  `pg_catalog`、`information_schema` 等系统 schema）。目录树另列系统 schema，
  这档只算业务对象，下拉框标签用这档。
- 单对象体积 / 行数由 `/api/db/table` 返回：分区父表没有自己的存储，按叶子分区
  （`pg_partition_tree`）求和；普通视图没有行统计，结构页不摆索引区。体积只在左侧目录树展示，
  标题行只摆类型徽章与活行 / 死行。

## 文件

- 页面：`index.tsx`（目录 + 页签 + 档位）、`CatalogPanel`、`DataTab`、`StructureTab`、
  `SqlTab`、`SessionsTab`、`MaintenanceTab`，以及 `ColumnsTable` / `IndexesTable` /
  `HealthTables` / `LogPanel` / `ResultHint` / `RowsTable` / `RowEditor` / `ConfirmExecuteModal`。
- 取数：`hooks/useDb*`，端点拼装与回包校验在 `utils/api.ts`。
- 中间件：`server/databases/`；接口清单见 `docs/local-capability.md`。
