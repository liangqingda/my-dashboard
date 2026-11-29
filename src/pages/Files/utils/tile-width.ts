/**
 * 瓦片宽度的档位落位：分段按钮的档位是 `TILE_WIDTHS` 里的一串固定名单
 * （120 / 150 / 180 / 240 / 300，档距不等），这里只负责把任意像素值吸到最近的那一档。
 *
 * 只在读存储时用：老版本存的是 168 / 184 / 216 / 248 这种不在当前名单上的值，
 * 不吸就会让分段按钮全都不选中、网格也按一个没有按钮的值排。写回时本来就只会是档位值，
 * 不必再吸一次。
 */

import { TILE_WIDTH_MIN, TILE_WIDTHS } from '../constants';

/**
 * 把任意宽度吸到名单里最近的一档（等距时取小的那一档）；
 * 名单外的值同样落到两端档位上，所以结果一定在 `[TILE_WIDTH_MIN, TILE_WIDTH_MAX]` 内。
 */
export const snapTileWidth = (width: number): number =>
  TILE_WIDTHS.reduce(
    (nearest, candidate) =>
      Math.abs(candidate - width) < Math.abs(nearest - width)
        ? candidate
        : nearest,
    TILE_WIDTH_MIN,
  );
