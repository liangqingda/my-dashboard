import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';

import { DOCK_ARROW_HEIGHT, DOCK_ARROW_WIDTH, DOCK_NESTED_MODAL_Z_INDEX } from '../constants';

import { useDockArrowAnchor } from './use-dock-arrow-anchor';

import styles from './index.scss';

type DockArrowProps = {
  enabled: boolean;
  surfaceId?: string;
};

const DockArrow = ({ enabled, surfaceId }: DockArrowProps) => {
  const anchor = useDockArrowAnchor({ enabled, surfaceId });

  if (anchor === null) {
    return null;
  }

  return createPortal(
    <div
      aria-hidden="true"
      className={styles.arrow}
      style={{
        '--arrow-border': anchor.border,
        '--arrow-bottom': `${anchor.bottom}px`,
        '--arrow-surface': anchor.surface,
        '--arrow-x': `${anchor.x}px`,
        zIndex: DOCK_NESTED_MODAL_Z_INDEX,
      } as CSSProperties}
    >
      <svg height={DOCK_ARROW_HEIGHT} viewBox="0 0 36 14" width={DOCK_ARROW_WIDTH}>
        <rect fill="var(--arrow-surface)" height="1" width="36" />
        <path
          d="M 0 0.5 C 7 0.5 9 3 13 8 L 16 11.5 Q 18 14 20 11.5 L 23 8 C 27 3 29 0.5 36 0.5"
          fill="var(--arrow-surface)"
          stroke="var(--arrow-border)"
        />
      </svg>
    </div>,
    document.body,
  );
};

export default DockArrow;
