import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';

import { SHELF_ARROW_HEIGHT, SHELF_ARROW_WIDTH, SHELF_NESTED_MODAL_Z_INDEX } from '../constants';

import { useShelfArrowAnchor } from './use-shelf-arrow-anchor';

import styles from './index.scss';

type ShelfArrowProps = {
  enabled: boolean;
  surfaceId?: string;
};

const ShelfArrow = ({ enabled, surfaceId }: ShelfArrowProps) => {
  const anchor = useShelfArrowAnchor({ enabled, surfaceId });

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
        zIndex: SHELF_NESTED_MODAL_Z_INDEX,
      } as CSSProperties}
    >
      <svg height={SHELF_ARROW_HEIGHT} viewBox="0 0 36 14" width={SHELF_ARROW_WIDTH}>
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

export default ShelfArrow;
