/**
 * 瓦片 hover 时盖在内容上的玻璃层，三种瓦片（文件 / 文件夹 / 应用）与相册瓦片共用同一份观感：
 * 极淡冷色 + 一圈细高光，而不是压一块黑；文字与操作按钮压在它上面。
 *
 * 不逐片做 backdrop-filter：那是每片瓦片一张合成层纹理，条目一多 GPU 内存就线性涨，
 * 而背后只是这张缩略图，虚化出来几乎看不出差别（见 `docs/memory.md`）。
 *
 * 为什么不自己做 hover 显隐：显隐的触发选择器写在各自瓦片的 `.wrapper:hover` 上
 * （`.wrapper` 是各瓦片的私有类名），这里只按 `data-tile-veil` 被外部选中；
 * 观感固定一档，不再往设置面板开透明度——薄雾本来就看不出深浅，多一个旋钮只是噪音。
 */

import styles from './index.scss';

const TileVeil = () => (
  <span aria-hidden="true" className={styles.veil} data-tile-veil="" />
);

export default TileVeil;
