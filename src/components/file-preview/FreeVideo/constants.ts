/**
 * 播放器的常量：控制栏的自动收起时长、进度条悬停预览的尺寸比例。
 */

/** 指针静止多久收起控制栏（毫秒）：与浮层 header 同一节奏，暂停 / 播完也照此收起 */
export const CONTROLS_HIDE_DELAY = 1000;

/**
 * 控制栏从藏到亮的时长（毫秒）：与 `index.scss` 里 `.controlsLayer` 的 opacity 过渡同一档
 * （180ms），另留一帧余量。键盘唤出选集时等它落位再开列表。
 */
export const CONTROLS_REVEAL_DURATION = 200;

/** 预览框宽度占视频画面宽度的比例（默认值）：窗口越大帧图越大，60% 看得清又不至于糊住画面 */
export const SEEK_PREVIEW_SCALE_DEFAULT = 0.6;

/** 预览框比例的合法区间：再小帧内容看不清，再大就糊住半个画面 */
export const SEEK_PREVIEW_SCALE_MIN = 0.3;

/** 预览框比例的上限：留一圈画面，不整块盖住视频 */
export const SEEK_PREVIEW_SCALE_MAX = 0.9;

/** 预览框的最小宽度（CSS px）：窗口很小时不至于缩成邮票 */
export const SEEK_PREVIEW_MIN_WIDTH = 240;

/** 预览框与舞台上下边留的空隙（CSS px）：太高会顶到弹窗上沿被裁，按舞台高度收 */
export const SEEK_PREVIEW_STAGE_GAP = 24;

/** 预览框贴边时让开的空隙（CSS px）：两端留一点，浮层不贴着进度条容器边沿 */
export const SEEK_PREVIEW_EDGE_GAP = 4;

/** 帧图按设备像素比放大，但封顶 2 倍：再高只是多占内存，肉眼分不出与 2 倍的差别 */
export const SEEK_PREVIEW_DPR_CAP = 2;

/** 视频画面比例的兜底（16:9）：元数据还没解出来时先按它排版 */
export const VIDEO_FALLBACK_ASPECT = 16 / 9;

/**
 * 懒加载还没起播时，舞台中央那颗播放键的图标尺寸（px）：
 * 这时没有画面可控，播放键要足够显眼，告诉用户「点这里才开始读」。
 */
export const IDLE_PLAY_ICON_SIZE = 64;

/**
 * 加载提示的防抖时长（毫秒）：就绪在此之前发生的，一律不显示「正在读取视频…」。
 * 本地视频再次打开通常一百毫秒内就拿到元数据，提示一闪而过比不提示更像「又重载了一次」；
 * 真慢（外接盘、云端占位文件）的才让它出现。
 */
export const LOADING_HINT_DELAY = 500;

/**
 * 抽帧探针挂地址的延迟（毫秒）：主画面就绪后再等这么久，才把地址交给那支隐藏探针。
 * 打开 / 连翻视频时只有主视频一条流在读盘，被翻过去的片子一条数据都不会抽；
 * 探针本身只取元数据（`preload="metadata"`），真正要帧时再按位置拉那一段。
 */
export const PROBE_ARM_DELAY = 600;

/**
 * 控制栏的选择器：控制栏是播放器自己的 chrome，自带一套显隐节奏，
 * 指针在上面活动不该把外层的浮层 header 顶出来。弹窗按它过滤指针活动
 * （见 `FreeModal` 的 `headerOverlay.ignoreSelector`），所以控制栏根节点带 `data-video-controls`。
 */
export const VIDEO_CONTROLS_SELECTOR = '[data-video-controls]';

/**
 * 续播点的最小秒数：片头几秒内关掉的不算「看到一半」，重开仍从头播，
 * 免得每次点开都卡在开场那一刻的同一帧上。
 */
export const RESUME_MIN_SECONDS = 3;

/**
 * 离结尾不足这么多秒当成已看完：续到尾巴上不如从头播，
 * 也避免「片尾字幕刚出来就关」被当成没看完的进度一直挂着。
 */
export const RESUME_TAIL_SECONDS = 5;

/**
 * 核对是不是同一个文件的时长容差（秒）：元数据时长通常精确到毫秒，
 * 留一点余量给不同解复用路径的取整差异；超出这个差值就当换过文件，放弃续播。
 */
export const RESUME_DURATION_TOLERANCE = 1;
