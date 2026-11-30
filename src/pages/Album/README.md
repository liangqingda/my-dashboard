# Album（相册页）

把「照片」App 图库里的全部照片与视频排成固定网格，按类型 / 年 / 月分组浏览。页面只读，不做删除、拖拽、收坞这些文件页动作。

## 数据链路

- 清单：`GET /api/photos`（`scripts/vite/photos.ts` + `photos-library.ts` / `photos-library-files.ts` /
  `photos-metadata.ts`）拼出 `~/Pictures/*.photoslibrary` 的**全部资产**：
  - 资产清单（有哪些、拍于何时、原名）问「照片」App 要（JXA 批量取 `id / filename / date / size`）；
    不能只扫 `originals`——iCloud「优化存储」下本机只有已下载的少数原片，会被漏成十几条；
  - 原片路径：`originals/<X>/<UUID>.<ext>`，对上即 `local: true`，全清图 + 可播放视频；
  - 派生图路径：`resources/derivatives` 的预览 JPEG / 视频封面 `.THM`，云端资产靠它出图；同一 UUID
    有多份时优先 `_102_o`（较大预览），其次 `_105_c`（缩略图）。
  - 条目数 4000 封顶，撞上限时返回 `truncated`；拿不到 App 元数据时回落盘上文件（时间取文件时间）。
- 缩略图：`/api/files/thumb?path=`；图片预览：`/api/files/image?path=`；视频流：`/api/files/content?path=`。三条都复用文件页中间件，相册不重复实现。
- 时间口径：「照片」App 的拍摄时间优先；回落路径下取文件创建时间（`birthtimeMs`），读不到再用修改时间。按年 / 按月都按这个时刻切。
- 权限：图库包受系统隐私保护（TCC）。读不到时接口回 403 + `code: photos-permission`，`useAlbumMedia` 把它记成 `permission`，页面切到「完全磁盘访问权限」的授权指引，不当成普通读取失败；授权后点「重试」即可。

## 云端资产

- `local: false` 表示原片只在 iCloud：`path` 是低清派生图。瓦片左上角挂云朵角标（tip 说明），图片照常预览（低清），
  视频点开给一条「先在『照片』里下载」的提示，不进播放器（`videoItems` 也只收已下载的视频）。

## 形态与设置

- 只有网格形态，没有表格模式；刷新与全屏用 `MenuContentLayout` 内置按钮，标题栏只多一颗「设置」。
- 设置项（localStorage，`album` 命名空间）：
  - 分组展示：平铺 / 类型 / 年 / 月，默认「月」；
  - 瓦片宽度：固定档位，名单与吸附在 `@/utils/tile-width`；
  - 悬浮玻璃透明度：0–100，透传给 `@/components/feedback/TileVeil`；
  - 预览：图片 / 视频打开时是否直接整屏。
- 分组段标题可折叠；换分组方式后旧折叠键自然失效，不额外迁移。

## 目录

- `AlbumActions`：标题栏「设置」按钮与设置弹层。
- `AlbumGrid`：分组段 + 瓦片网格；`none` 模式不画段标题。
- `AlbumTile`：单块瓦片（缩略图、视频角标、文件名、日期）。
- `AlbumStates`：骨架 / 未授权指引 / 错误 / 图库为空。
- `AlbumPreviewLayers`：图片与视频两扇预览弹窗。
- `hooks/`：取数（`useAlbumMedia`）、设置（`useAlbumSettings`）、预览（`useAlbumPreview`）、折叠（`useAlbumCollapse`）。
- `utils/album-api.ts`：接口调用与字段归一化；`utils/album-groups.ts`：纯分组函数。
