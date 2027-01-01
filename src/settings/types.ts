/**
 * 应用级设置的类型契约。
 *
 * 这组偏好跨页面生效（顶栏入口一处入口改、全站都跟着变），所以不按页面拆存储，
 * 整份存在 `app:settings` 一个对象里；各消费方只读自己那几项，不自行另存一份。
 */

/** 预览换块（上一条 / 下一条）的动效：置物架换窗那套左右滑动 / 直接原地换内容 */
export type SwitchMotionMode = 'slide' | 'instant';

/**
 * 置物架窗口「上一个 / 下一个」切哪一份格子：`all` 按整条置物架的先后走，
 * `group` 只在**置物架页上它所在的那一组**里走（同一页面、同一文件夹链，
 * 页面上画成一段、段头是一条能点进去的路径）。
 */
export type ShelfStepScope = 'group' | 'all';

/** 续读 / 续播设置的作用范围：只对置物架恢复窗生效，还是对所有弹窗（页面窗与架窗）生效 */
export type ResumeScope = 'shelf' | 'all';

/** 全站配色：`auto` 跟随系统深浅，`light` / `dark` 固定一套 */
export type ColorSchemePreference = 'auto' | 'light' | 'dark';

/** 全站偏好：一次改动影响所有页面与弹窗的那几项 */
export type AppSettings = {
  /** 全站配色：默认固定浅色（与加这项设置之前一致），`auto` 起随系统深浅实时切换 */
  colorScheme: ColorSchemePreference;
  /** 全局毛玻璃浓度（0–100）：100 为配方原样，调低只把玻璃层调淡 */
  glassStrength: number;
  /**
   * 置物架页的分组交互：打开某一组时是否收起其它展开的组。
   * 默认开——那一页组多，默认只展开第一组，同一时刻只留一组摊开才说得通；
   * 关掉就退回「各段各管各的」，想同时摊开几组都行。
   */
  shelfGroupAccordion: boolean;
  /**
   * 架窗「上一个 / 下一个」（header 箭头、`←` / `→`、`[` / `]`、`⌘←` / `⌘→`）切哪份格子：
   * `all` 跨组切整条置物架，`group` 只在置物架页上它所在的那一组里绕
   */
  shelfStepScope: ShelfStepScope;
  /**
   * 置物架里最多留几个视频：图标格位与停泊保活份数是同一个数，
   * 架里有几个视频图标，就有几份内容保得住（见 `src/shelf/README.md`）
   */
  shelfVideoLimit: number;
  /** 预览换块的动效：`slide` 与置物架换窗同一套左右滑动，`instant` 直接换内容 */
  switchMotion: SwitchMotionMode;
  /** 重新打开 Markdown 预览时回到上次读到的位置 */
  resumeReading: boolean;
  /** 重新打开视频预览时从上次的播放位置继续 */
  resumePlayback: boolean;
  /**
   * 续读 / 续播的作用范围：`shelf` 只对置物架恢复窗生效，页面弹窗每次从头；
   * `all` 对页面弹窗与置物架恢复窗都生效
   */
  resumeScope: ResumeScope;
  /** 打开 Markdown 预览时默认全屏（页面弹窗与置物架恢复窗同一口径） */
  markdownFullscreen: boolean;
  /** 打开图片预览时默认全屏（页面弹窗与置物架恢复窗同一口径） */
  imageFullscreen: boolean;
  /** 打开视频预览时默认全屏（页面弹窗与置物架恢复窗同一口径） */
  videoFullscreen: boolean;
  /** 全站背景图的绝对路径；`null` 表示不设，跟主题底色。仅在暗色主题下铺，亮色回默认底色 */
  wallpaper: string | null;
};

/** 设置上下文暴露给消费方的东西 */
export type SettingsContextValue = {
  /** 当前设置 */
  settings: AppSettings;
  /** 改一组字段（只覆盖传进来的那几项，其余保持） */
  update: (patch: Partial<AppSettings>) => void;
};
