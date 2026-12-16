/**
 * 缩略图请求尺寸：按「瓦片宽度 × 设备像素比」向上取一档，别让十几片小瓦片都按最大档取图。
 *
 * 档位必须与 `scripts/server/files/files-thumbs.ts` 的 `THUMB_SIZE_TIERS` 同值——服务端只认这几档，
 * 传别的值按缺省档出图；两处由 `tests/unit/thumb-size.test.mts` 锁住，改一处要一起改。
 */

/** 服务端可出的四档（长边像素，升序）：128 给 1x 小瓦片，512 给 2x 大瓦片 */
export const THUMB_SIZE_TIERS: readonly number[] = [128, 256, 384, 512];

/** 不传 `size` 时服务端的缺省档：预览弹窗的 poster、程序坞快照这类大图用它 */
export const DEFAULT_THUMB_SIZE = 512;

/**
 * 当前瓦片该请求哪一档。
 *
 * 网格的列宽会略大于 `tileWidth`（余量按列均分），所以按基准宽度算、向上取整到档位；
 * 超过最大档就落回 512（再大也只是把这张图放大，不会多解像素）。
 */
export const thumbSizeFor = (
  tileWidth: number,
  devicePixelRatio = window.devicePixelRatio || 1,
): number => {
  const target = tileWidth * devicePixelRatio;

  return (
    THUMB_SIZE_TIERS.find((size) => size >= target) ?? DEFAULT_THUMB_SIZE
  );
};
