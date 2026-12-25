/**
 * 隔空投送图标：苹果系统那枚「共享」符号（方框 + 向上箭头）。
 *
 * 与 Finder / 预览里右键「共享…」那一枚同一支：投送在系统里的叫法就是「共享」，
 * 用户认的是这个形状（原先那两道同心弧更像 WiFi）。tabler 里没有，自绘一份；
 * 配色与描边跟着按钮的 `currentColor` 走，尺寸按 `sm` 档按钮的 16px 取，与操作条里其它图标一致。
 */

type IconAirDropProps = {
  /** 图标边长（px），默认 16 */
  size?: number;
  /** 描边宽度，与 tabler 图标同一档 */
  stroke?: number;
};

const IconAirDrop = ({ size = 16, stroke = 1.7 }: IconAirDropProps) => (
  <svg
    aria-hidden
    fill="none"
    height={size}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={stroke}
    viewBox="0 0 24 24"
    width={size}
  >
    {/* 方框：顶边在中间断开，给箭头让出出口 */}
    <path d="M9.8 9.6H6.2A1.2 1.2 0 0 0 5 10.8v8a1.2 1.2 0 0 0 1.2 1.2h11.6a1.2 1.2 0 0 0 1.2-1.2v-8a1.2 1.2 0 0 0-1.2-1.2h-3.6" />
    {/* 箭头：轴从框里穿出，头在框上方 */}
    <path d="M12 12.8V3.6" />
    <path d="m9 6.6 3-3 3 3" />
  </svg>
);

export default IconAirDrop;
