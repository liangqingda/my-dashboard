import type { GovJobItem } from '../../types';

/** 看板单条的入参 */
export type NoteItemProps = {
  item: GovJobItem;
  onOpen: (name: string) => void;
};
