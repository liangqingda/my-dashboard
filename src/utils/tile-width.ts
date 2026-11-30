/**
 * 网格瓦片宽度的共享档位：文件页与相册页的「瓦片宽度」设置共用同一份名单与吸附口径。
 *
 * 它是网格**一列的宽度基准**，不是最终尺寸：列数按内容区宽度折、余量均分铺满。
 * 档位是固定名单，**档距不等距**——越往大档，一列的宽度越大、同一窗口下相邻两档的分界也越远，
 * 档距就得跟着放宽（120 / 150 / 180 跨 30px，180 / 240 / 300 跨 60px）。
 * 档距小于那一档附近的量化步长，就会出现「点了换档、列数没变、画面完全一样」。
 */

/** 默认档位：名单中间那一档 */
export const DEFAULT_TILE_WIDTH = 180;

/**
 * 「瓦片宽度」分段按钮的档位，也是持久化与吸附的**唯一名单**（升序）。
 * 120 是下限：再窄图源与名称会挤成一条；300 是上限：再宽一屏只剩两三列，图源也大得离群。
 * 老存储值（152 / 168 / 184 / 216 / 248 这些旧档位）读出来按最近的档位落位，
 * 见同文件的 `snapTileWidth`。
 */
export const TILE_WIDTHS: readonly number[] = [120, 150, 180, 240, 300];

/** 可调下限（px）：名单最窄那档 */
export const TILE_WIDTH_MIN = Math.min(...TILE_WIDTHS);

/** 可调上限（px）：名单最宽那档 */
export const TILE_WIDTH_MAX = Math.max(...TILE_WIDTHS);

/**
 * 把任意宽度吸到名单里最近的一档（等距时取小的那一档）；
 * 名单外的值同样落到两端档位上，所以结果一定在 `[TILE_WIDTH_MIN, TILE_WIDTH_MAX]` 内。
 *
 * 只在读存储时用：老版本存的是 168 / 184 / 216 / 248 这种不在当前名单上的值，
 * 不吸就会让分段按钮全都不选中、网格也按一个没有按钮的值排。写回时本来就只会是档位值。
 */
export const snapTileWidth = (width: number): number =>
  TILE_WIDTHS.reduce(
    (nearest, candidate) =>
      Math.abs(candidate - width) < Math.abs(nearest - width)
        ? candidate
        : nearest,
    TILE_WIDTH_MIN,
  );
