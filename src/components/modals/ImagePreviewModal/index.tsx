/**
 * 图片预览弹窗：`FreeModal`（外壳）+ `FreeImage`（整图舞台）+ `FreeImageSelection`（裁剪选框）
 * + `ImageHeaderActions`（header 操作组）。
 * 与视频预览同形，但更朴素——没有播放器，也就没有播放 / 快进 / 截图那一套：
 *
 * - header 是毛玻璃浮层、**默认藏着**（先看整幅图）：鼠标一动浮出、静止 1s 收起，
 *   指针停在 header 上不收起；弹层 / 删除确认 / 裁剪开着时恒可见；
 * - **双击切全屏**：双击画面进出整屏（与 `F` 同一档）；单击不再开合 header，也不抢双击，
 *   所以双击即刻换尺寸，不隔一个 300ms 的单击等待窗口；
 * - 图片列表不常驻：header 里的图标按钮点开一层（按钮正下方），列当前目录的全部图片，
 *   点一张切过去并收起；弹层开着时 header 恒可见，此时点图片只收弹层，不再切 header 的显隐；
 * - header 的业务操作排成三组、组间竖线：图片列表 / 裁剪 / 裁剪设置 →（线）→ 编辑 + 删除
 *   →（线）→ 设为桌面墙纸 / 设为网站背景；再往右才是外壳的全屏 / 收起到置物架 / 关闭。
 *   预览里不再有「加入 / 移出待拖拽区」——批量只从列表瓦片攒；
 * - 换图（按钮 / 列表 / 键盘翻篇，以及删掉当前这张后顺位切到下一条都算）后左上角浮出一下「3 / 12」，
 *   1 秒后自己收掉（`PreviewCounter`）；
 * - **可放大、可平移**：捏合（Safari 的 `gesture*` 与其余浏览器的 `ctrlKey` + `wheel` 都接）缩放到
 *   1–5 倍，放大后两指滑动（滚轮同一条路径）平移画面；手势口径在
 *   `src/components/file-preview/FreeImage/hooks/use-image-zoom-pan/`；
 *   只认 `wheel` 一族手势，不做指针拖拽；双击只切全屏，不兼做缩放开关；
 * - **裁剪**：header 的裁剪图标进入裁剪态——画面回 1 倍、叠一层可拖动的选框，header 只留「取消 / 保存」，
 *   翻篇 / 全屏 / 删除 / 空格 / 点遮罩全部让位；`Esc` 先退裁剪（由外壳 `onRequestEscape` 接管）、
 *   `Enter` 保存。真正写盘（覆盖源文件 / 另存到所选目录下的「- 裁剪」目录）归调用方 `onCrop`；
 * - 裁剪设置：header 的设置图标开一层，选「保存方式」与另存父目录，偏好按页面存进 localStorage；
 * - 键盘：`[` / `]` 与 `←` / `→` 都翻篇，`L` 开合图片列表，`F` 全屏，`Esc` 退出 / 关窗，
 *   `Delete` 触发删除确认，空格关窗（与其它弹窗一致，只有视频弹窗把空格让给了播放）；删除确认开着时整组快捷键收掉；
 * - header 的「设为桌面墙纸」「设为网站背景」只打开二次确认层，真正改系统桌面 / 站点背景归页面的确认层，
 * - 全屏走浏览器 Fullscreen API，与视频预览同一份 `useBrowserFullscreen`。
 */

import { useRef, useState } from 'react';

import PreviewAirDrop from '@/components/buttons/PreviewAirDrop';
import FreeImage from '@/components/file-preview/FreeImage';
import FreeImageSelection from '@/components/file-preview/FreeImageSelection';
import PreviewCounter from '@/components/feedback/PreviewCounter';
import FreeModal, { useShelfWindowFromIcon } from '@/components/modals/FreeModal';
import HeaderDivider from '@/components/modals/FreeModal/HeaderDivider';
import type { FreeModalShelf } from '@/components/modals/FreeModal/types';
import { useShelfStepList } from '@/components/modals/FreeModal/hooks/useShelfStepList';
import PreviewSwitch from '@/components/panels/PreviewSwitch';
import { useSlideDirection } from '@/components/panels/PreviewSwitch/hooks/useSlideDirection';
import { useBrowserFullscreen } from '@/hooks/useBrowserFullscreen';
import { useStoredField } from '@/hooks/useStoredField';
import { useSettings } from '@/settings/hooks/useSettings';
import { SHELF_POPOVER_Z_INDEX } from '@/shelf/constants';
import { scopedStorageKey } from '@/utils/page-storage';
import { imageShelfId } from '@/shelf/utils/shelf-content';

import {
  CROP_DIR_CODEC,
  CROP_DIR_FIELD,
  CROP_MODE_CODEC,
  CROP_MODE_FIELD,
  IMAGE_PREVIEW_CAPABILITY,
} from './constants';
import { useImageCrop } from './hooks/use-image-crop';
import ImageBackgroundActions from './ImageBackgroundActions';
import ImageEntryActions from './ImageEntryActions';
import { ImageHeaderActions } from './ImageHeaderActions';
import ImageListMenu from './ImageListMenu';
import type { ImagePreviewModalProps, ImagePreviewPanel } from './types';

import styles from './index.scss';

const ImagePreviewModal = ({
  activeId,
  airdrop = false,
  blocked = false,
  shelfId,
  shelfOrigin = 'page',
  items,
  onClose,
  onCrop,
  onPickCropDir,
  onRequestDelete,
  onRequestEdit,
  onRequestSiteBackground,
  onRequestWallpaper,
  onSelect,
  opened,
  storageScope,
  switchTick,
}: ImagePreviewModalProps) => {
  const { settings } = useSettings();
  /** 只有点图标打开的才是架窗口径：页面点开接管的按页面窗算 */
  const shelfWindow = useShelfWindowFromIcon(shelfOrigin);
  /** 点图标恢复的架窗：目录下拉与计数同一份架范围；页面唤起回退媒体批次 */
  const stepList = useShelfStepList({ origin: shelfOrigin, id: shelfId, surfaceId: shelfId }, shelfWindow);
  const { active: fullscreen, exit, toggle, userExitTick } = useBrowserFullscreen({
    /* 全站「打开即全屏」对页面预览与架窗同一口径：打开即尝试进整屏，浏览器不给手势就静默放弃 */
    autoEnter: opened && settings.imageFullscreen,
  });

  /** 置物架窗口层级 1000，图片列表 / 裁剪设置弹层要抬到它上面 */
  const popoverZIndex = SHELF_POPOVER_Z_INDEX;

  /**
   * header 的就近弹层（图片列表 / 裁剪设置）：同一时刻只开一块。
   * 状态在这一层，是因为「弹层开着时 header 恒可见」与列表快捷键（`L`，键位在外壳）都要读它。
   */
  const [panel, setPanel] = useState<ImagePreviewPanel | null>(null);
  /** 换块滑动是否进行中：进行中先压住新图的加载提示，滑完再放出来 */
  const [switching, setSwitching] = useState(false);
  /** 裁剪编码要重新读这张图的原始像素：节点由弹窗持有，舞台只用它 */
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [slideDirection, stepWithDirection, stepToward] = useSlideDirection();

  /** 裁剪保存方式：按页面持久化，默认替换源文件 */
  const [cropMode, setCropMode] = useStoredField(
    scopedStorageKey(storageScope, IMAGE_PREVIEW_CAPABILITY),
    CROP_MODE_FIELD,
    CROP_MODE_CODEC,
  );
  /** 另存父目录：空串表示回落源文件同级，随页面持久化 */
  const [cropDir, setCropDir] = useStoredField(
    scopedStorageKey(storageScope, IMAGE_PREVIEW_CAPABILITY),
    CROP_DIR_FIELD,
    CROP_DIR_CODEC,
  );

  const index = items.findIndex((item) => item.id === activeId);

  /** 选集里直接点某一条：跳选的方向按目标在原位置的哪一边定（舞台不自己比序号） */
  const jumpToItem = (id: string) =>
    stepToward(index, items.findIndex((item) => item.id === id), () =>
      onSelect(id),
    );

  const activeItem = index >= 0 ? items[index] : null;

  const crop = useImageCrop({
    dir: cropDir,
    mode: cropMode,
    name: activeItem?.name ?? '',
    onCrop,
    path: activeItem?.id ?? '',
  });
  const cropping = crop.active;

  /** 双击画面切全屏：单击不挂动作，也就没有「等第二下」的延迟 */
  const handleStageDoubleClick = () => {
    if (blocked || cropping) {
      return;
    }

    toggle();
  };

  /**
   * 关窗：先退出整屏全屏，再真正关闭，避免弹窗没了页面还停在全屏；
   * 顺手收起弹层，下次打开先看整幅图。
   */
  const requestClose = () => {
    setPanel(null);

    if (document.fullscreenElement === null) {
      onClose();

      return;
    }

    void exit().then(onClose);
  };

  if (activeItem === null) {
    return null;
  }

  /*
   * 翻篇首尾相接：最后一张再往后回到第一张，第一张往前回到最后一张。
   * 只有一张时不循环（否则「下一张」会原地重开，等于按了没反应）。
   */
  const canCycle = items.length > 1;
  const previousItem = canCycle
    ? items[(index - 1 + items.length) % items.length]
    : null;
  const nextItem = canCycle ? items[(index + 1) % items.length] : null;

  const saveCrop = () => {
    void crop.save(imageRef.current);
  };

  /**
   * 置物架描述：列表只收路径（名称与取图地址渲染时推导），当前张进快照，
   * 换页 / 刷新后仍能重开这一组图；裁剪与删除确认开着时不让收；全屏时允许收，收起前先退全屏。
   *
   * `id` 永远按当前这张图算（图标激活、X 口径、header 计数都跟它走），
   * 置物架窗口另外给 `surfaceId` 让开合动画认窗。
   */
  const shelf: FreeModalShelf = {
    disabled: cropping || blocked,
    id: imageShelfId(storageScope, activeItem.id),
    kind: 'image-preview',
    origin: shelfOrigin,
    snapshot: {
      activeId: activeItem.id,
      items: items.map((item) => ({ id: item.id })),
      storageScope,
    },
    surfaceId: shelfOrigin === 'shelf' ? shelfId : undefined,
    title: activeItem.name,
  };

  /**
   * header 的自定义操作分三簇，簇间竖线用外壳的 `HeaderDivider`（几何与外壳自己那条同一份）：
   * 主组（图片列表 / 裁剪 / 裁剪设置）→ 编辑 + 删除 → 背景两颗。
   * 后两簇整簇输出（含它前头那条线），某簇不在时连那条线一起不画，不留孤线；
   * 裁剪态只留主组里的取消 / 保存，后两簇整组收起。
   */
  const entryActions =
    !cropping && (onRequestEdit || onRequestDelete) ? (
      <>
        <HeaderDivider />
        <ImageEntryActions
          onRequestDelete={
            onRequestDelete
              ? () => onRequestDelete(activeItem.id)
              : null
          }
          onRequestEdit={
            onRequestEdit
              ? () => onRequestEdit(activeItem.id, activeItem.name)
              : null
          }
          tipDark
        />
      </>
    ) : null;

  const backgroundActions =
    !cropping && (onRequestWallpaper || onRequestSiteBackground) ? (
      <>
        <HeaderDivider />
        <ImageBackgroundActions
          onRequestSiteBackground={
            onRequestSiteBackground
              ? () => onRequestSiteBackground(activeItem.id, activeItem.name)
              : null
          }
          onRequestWallpaper={
            onRequestWallpaper
              ? () => onRequestWallpaper(activeItem.id, activeItem.name)
              : null
          }
          tipDark
        />
      </>
    ) : null;

  /**
   * 隔空投送：与全屏 / 收起到置物架同一组，贴着收架按钮右边（`headerFixedTail`）——
   * 三颗都是「这扇窗往外走」的动作，不占业务操作那一组。
   * 条目 id 就是文件绝对路径，翻篇后跟着当前这张走；裁剪态与整组固定操作一起收起。
   */
  const airdropAction =
    !cropping && airdrop ? <PreviewAirDrop target={{ path: activeItem.id }} tipDark /> : null;

  return (
    <FreeModal
      beforeMinimize={exit}
      closeButton={!cropping}
      closeOnClickOutside={!cropping}
      closeOnEscape={!blocked && !cropping}
      closeOnSpace={!blocked && !cropping}
      contentClassName={styles.contentStage}
      extraKeys={cropping ? { enter: saveCrop } : undefined}
      fullscreen={{
        active: fullscreen,
        onToggle: cropping ? undefined : toggle,
        showToggle: !cropping,
        /* 整屏里 Esc 被浏览器吃掉：外壳按这个计数按 Esc 口径收场（裁剪态先退裁剪） */
        userExitTick,
      }}
      headerActions={
        <>
          <ImageHeaderActions
            canCrop={onCrop !== undefined}
            crop={crop}
            cropDir={cropDir}
            cropMode={cropMode}
            onCropDirChange={setCropDir}
            onCropModeChange={setCropMode}
            onPanelChange={setPanel}
            onPickCropDir={onPickCropDir}
            onSaveCrop={saveCrop}
            panel={panel}
            popoverZIndex={popoverZIndex}
            tipDark
          />
          {entryActions}
          {backgroundActions}
        </>
      }
      /*
       * 图片列表归固定操作组（与全屏 / 收架同一组，排在它们左边）：Markdown 预览的文件列表也在这里，
       * 三类预览的列表入口位置一致；裁剪态没有列表，与固定组一起收掉
       */
      headerFixedLeading={
        cropping ? undefined : (
          <ImageListMenu
            activeId={stepList?.activeId ?? activeItem.id}
            items={stepList?.items ?? items}
            onChangeOpened={(next) => setPanel(next ? 'list' : null)}
            onSelect={stepList ? stepList.onSelect : jumpToItem}
            opened={panel === 'list'}
            tipDark
            zIndex={popoverZIndex}
          />
        )
      }
      /* 隔空投送归固定操作那一组（贴着收架右边）：三颗都是「这扇窗往外走」，不占阅读操作那组 */
      headerFixedTail={airdropAction}
      /*
       * header 是浮层：鼠标一动浮出、静止 1s 收起，与视频预览同一套节奏；
       * 弹层、删除确认与裁剪开着时恒可见（那几种状态下要操作的就是 header 上的东西）。
       */
      headerOverlay={{
        suspended: panel !== null || blocked || cropping,
      }}
      /*
       * 列表快捷键（`L`）：与点 header 那颗「图片列表」同一条路；裁剪态没有列表按钮，键也收掉。
       * 弹层锚在 header 里，收起态先让外壳把头浮出来再开（`anchoredInHeader`）。
       */
      listToggle={
        cropping
          ? undefined
          : {
              anchoredInHeader: true,
              onToggle: () =>
                setPanel((prev) => (prev === 'list' ? null : 'list')),
            }
      }
      nav={{
        disabled: cropping,
        index: index + 1,
        nextLabel: '下一张图片（]）',
        onNext: nextItem
          ? () => stepWithDirection('next', () => onSelect(nextItem.id))
          : null,
        onPrevious: previousItem
          ? () => stepWithDirection('prev', () => onSelect(previousItem.id))
          : null,
        previousLabel: '上一张图片（[）',
        shortcutHint: '[ · ← · →]',
        total: items.length,
      }}
      onClose={requestClose}
      onRequestDelete={
        cropping || !onRequestDelete
          ? null
          : () => onRequestDelete(activeItem.id)
      }
      onRequestEscape={cropping ? crop.cancel : undefined}
      opened={opened}
      overlayTone="dark"
      shelf={shelf}
      shortcutsEnabled={!blocked}
      tipDark
      title={activeItem.name}
      trapFocus={!blocked}
    >
      <div
        className={styles.stage}
        onDoubleClick={handleStageDoubleClick}
      >
        <PreviewSwitch
          direction={slideDirection}
          enabled={opened}
          onSwitchingChange={setSwitching}
          switchKey={activeItem.id}
        >
          <FreeImage
            cloudPlaceholder={activeItem.cloudPlaceholder}
            deferLoading={switching}
            imageRef={imageRef}
            interactive={!cropping}
            key={activeItem.src}
            loadingHint={activeItem.loadingHint}
            name={activeItem.name}
            overlay={
              cropping
                ? (box) => (
                    <FreeImageSelection
                      box={box}
                      onChange={crop.setRect}
                      rect={crop.rect}
                    />
                  )
                : undefined
            }
            src={activeItem.src}
          />
        </PreviewSwitch>
        <PreviewCounter
          index={index + 1}
          tick={switchTick}
          total={items.length}
        />
      </div>
    </FreeModal>
  );
};

export default ImagePreviewModal;
