/**
 * 弹窗内容区右下角的「回到顶部」：与页面右下角那颗同一个含义，落点换成框体内——
 * 弹窗浮在页面上时，页面那颗只能收回页面里的滚动，收不回窗里这一篇。
 *
 * 只在正文滚过一段后出现；消失时直接摘掉、不做退场（与程序坞那颗同口径）。
 * 外观走 `FreeIconAction` 的悬浮档，不在这里另抄一套玻璃底与描边。
 */

import type { RefObject } from 'react';
import { IconArrowUp } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

import { useModalBackToTop } from '../hooks/useModalBackToTop';

import styles from './index.scss';

const BACK_TO_TOP_ICON_SIZE = 17;

type BackToTopActionProps = {
  /** 这一扇窗的根节点：滚动只按框内那几块算 */
  rootRef: RefObject<HTMLElement | null>;
};

const BackToTopAction = ({ rootRef }: BackToTopActionProps) => {
  const { backToTop, visible } = useModalBackToTop({ rootRef });

  if (!visible) {
    return null;
  }

  return (
    <div className={styles.backToTop}>
      <FreeIconAction floating label="回到顶部" onClick={backToTop} size={34}>
        <IconArrowUp size={BACK_TO_TOP_ICON_SIZE} stroke={1.8} />
      </FreeIconAction>
    </div>
  );
};

export default BackToTopAction;
