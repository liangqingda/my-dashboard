# Album（相册页）

把本机相册目录里的全部照片与视频排成固定网格，按类型 / 年 / 月分组浏览。页面只读，不做删除、拖拽、收坞这些文件页动作。

## 数据链路

- 清单：`GET /api/album?dir=`（`scripts/vite/album.ts` + `album-store.ts`）递归扫描目录，只按扩展名收图片与视频；隐藏项、符号链接、`.photoslibrary` / `.app` 这类包目录跳过。条目数 4000、深度 8 层封顶，撞上限时返回 `truncated`。
- 缩略图：`/api/files/thumb?path=`；图片预览：`/api/files/image?path=`；视频流：`/api/files/content?path=`。三条都复用文件页中间件，相册不重复实现。
- 时间口径：文件创建时间（`birthtimeMs`）优先，读不到回落修改时间；不解析 EXIF。按年 / 按月都按这个时刻切。
- 目录：默认 `~/Pictures`（`album-store` 的 `defaultAlbumDir`）；设置面板选过目录后按 `dir` 参数传。macOS「照片」图库受 TCC 保护，未开启完全磁盘访问权限时读不到，页面对它只当普通目录处理（扫描不进去）。

## 形态与设置

- 只有网格形态，没有表格模式；刷新与全屏用 `MenuContentLayout` 内置按钮，标题栏只多一颗「设置」。
- 设置项（localStorage，`album` 命名空间）：
  - 分组展示：平铺 / 类型 / 年 / 月，默认「月」；
  - 瓦片宽度：固定档位，名单与吸附在 `@/utils/tile-width`；
  - 悬浮玻璃透明度：0–100，透传给 `@/components/feedback/TileVeil`；
  - 预览：图片 / 视频打开时是否直接整屏；
  - 相册目录：默认 `~/Pictures`，可在面板里换。
- 分组段标题可折叠；换分组方式后旧折叠键自然失效，不额外迁移。

## 目录

- `AlbumActions`：标题栏「设置」按钮与设置弹层；目录选择失败只提示，不改设置。
- `AlbumGrid`：分组段 + 瓦片网格；`none` 模式不画段标题。
- `AlbumTile`：单块瓦片（缩略图、视频角标、文件名、日期）。
- `AlbumStates`：骨架 / 错误 / 空目录。
- `AlbumPreviewLayers`：图片与视频两扇预览弹窗。
- `hooks/`：取数（`useAlbumMedia`）、设置（`useAlbumSettings`）、预览（`useAlbumPreview`）、折叠（`useAlbumCollapse`）。
- `utils/album-api.ts`：接口调用与字段归一化；`utils/album-groups.ts`：纯分组函数。
