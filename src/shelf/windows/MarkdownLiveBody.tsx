/**
 * 页面仍然挂载时的架窗正文：页面登记的动作原样转发，另把引用层叠在自己身上。
 *
 * 引用层归架窗画的理由：页面弹窗收进架里后，页面那扇不再展示，若仍由页面渲染引用层，
 * 它会开在铺满的架窗后面，用户看到的就是「点了双链没反应」。
 */

import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type { MarkdownShelfActions } from '@/components/modals/MarkdownPreviewModal';
import { SHELF_NESTED_MODAL_Z_INDEX } from '@/shelf/constants';
import { NOTES_STORAGE_SCOPE as TECH_NOTES_SCOPE } from '@/tech/records/constants';
import { isStudyScope } from '@/utils/study-notes';

import { NOTE_SECTION_FOCUS } from '@/pages/EnglishReviewNotes/utils/section-focus';
import { NOTES_STORAGE_SCOPE as GOV_JOB_NOTES_SCOPE } from '@/pages/GovJobNotes/constants';
import { GOV_JOB_SECTION_FOCUS } from '@/pages/GovJobNotes/utils/section-focus';

/**
 * 这一窗该挂哪种「子区域聚焦」：技术分组的四页都没有；公考与英语各有各的口径，
 * 按快照的页面标识分派，不能给公考的窗套上英语那份判据。
 */
const sectionFocusFor = (scope: string) => {
  if (scope === TECH_NOTES_SCOPE || isStudyScope(scope)) {
    return undefined;
  }

  if (scope === GOV_JOB_NOTES_SCOPE) {
    return GOV_JOB_SECTION_FOCUS;
  }

  return NOTE_SECTION_FOCUS;
};

const MarkdownLiveBody = ({
  actions,
  entryId,
  onRequestClose,
}: {
  actions: MarkdownShelfActions;
  entryId: string;
  onRequestClose: () => void;
}) => (
  <>
    <MarkdownPreviewModal
      Editor={actions.Editor}
      airdrop={actions.airdrop}
      documents={actions.documents}
      filter={actions.filter}
      loading={actions.loading ?? false}
      markdown={actions.markdown}
      mastered={actions.mastered}
      noteLink={actions.noteLink}
      onClose={onRequestClose}
      onNext={actions.onNext ?? null}
      onPrevious={actions.onPrevious ?? null}
      onRefresh={actions.onRefresh ?? null}
      onSave={actions.onSave}
      opened
      position={actions.position}
      relativePath={actions.relativePath}
      remove={actions.remove}
      sectionFocus={sectionFocusFor(actions.storageScope)}
      shelfId={entryId}
      shelfOrigin="shelf"
      storageScope={actions.storageScope}
      title={actions.title}
    />
    {/* 引用层叠在架窗之上：层级须压过所属架窗，否则被铺满的窗盖住 */}
    {actions.reference === undefined ? null : (
      <MarkdownPreviewModal
        back={actions.reference.back}
        filter={actions.reference.filter}
        loading={actions.reference.loading}
        markdown={actions.reference.markdown ?? ''}
        noteLink={actions.reference.noteLink}
        onClose={actions.reference.back.onClick ?? onRequestClose}
        onNext={null}
        onPrevious={null}
        onRefresh={actions.reference.onRefresh ?? null}
        opened
        relativePath={actions.reference.relativePath}
        shelfId={entryId}
        shelfOrigin="shelf"
        shelvable={false}
        storageScope={actions.reference.storageScope}
        title={actions.reference.title}
        topLayer
        zIndex={SHELF_NESTED_MODAL_Z_INDEX}
      />
    )}
  </>
);

export default MarkdownLiveBody;
