/**
 * 自定义操作里再分小组时的组间竖线：几何与颜色全部来自 `GroupDivider`，
 * 只是固定按媒体浮层档出线色（它只被弹窗 header 使用，压在画面上）。
 *
 * 什么时候用：一屏 header 上要排**三组以上**动作、且每组都要被线围住时（外壳默认只给
 * 「第一组 / 第二组 / 固定操作」两道线，第三组就落在第二组里）。业务只负责给分组内容、
 * 在组之间放一颗这个；不许另写竖线的高度 / 间距，也不许自己拼竖线类名。
 */

import GroupDivider from '@/components/buttons/GroupDivider';

const HeaderDivider = () => <GroupDivider isOnMedia />;

export default HeaderDivider;
