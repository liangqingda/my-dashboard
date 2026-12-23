import type { Ref } from 'react';

import type { CollectionFolderRowFolder } from '@/components/tables/CollectionFolderRow/types';
import type { TechRecord } from '@/utils/tech-notes';

import type { RecordGroup, TechSort, TechSortKey } from '../types';

/** 笔记列表表格的入参：只负责展示与转发点击，过滤、分组与取数在页面 / hook */
export type NotesTableProps = {
  label: string;
  emptyMessage: string;
  /** 当前这一层要展示的笔记摘要（已按 `sort` 排好序） */
  rows: TechRecord[];
  /** 当前这一层的文件夹（分类组 / 分类）：排在笔记行之前，点开进下一层 */
  folders: CollectionFolderRowFolder[];
  /** 文件夹计数单位：与网格文件夹瓦片上的「N 篇」同一份 */
  countUnit: string;
  /** 点文件夹行：进下一层 */
  onOpenFolder: (key: string) => void;
  /** 分组显示时的分段（按条目类型「未掌握 / 已掌握」切，段按段内最新更新时间倒序）；不分组时为 null，按 `rows` 平铺 */
  groups: RecordGroup[] | null;
  /** 已收起的段键（会话内状态，归页面持有）：段头据此换箭头，段内行不渲染 */
  collapsedGroups: ReadonlySet<string>;
  /** 点段头切换这一段展开 / 收起 */
  onToggleGroup: (key: string) => void;
  /** 当前排序状态 */
  sort: TechSort;
  /** 点击可排序的列标题 */
  onSort: (key: TechSortKey) => void;
  /** 分类键 → 中文标题 */
  categoryLabels: Map<string, string>;
  /** 点整行 / 文件名：打开预览 */
  onOpen: (record: TechRecord) => void;
  /** 整篇预览已经在程序坞里的笔记标题（这是坞里认这一篇的身份）：行尾那颗按钮据此换去向 */
  dockedNoteKeys: ReadonlySet<string>;
  /** 加入 / 移出程序坞；`sourceEl` 是按钮本体，用作飞入动画的起点 */
  onToggleDock: (record: TechRecord, sourceEl: HTMLElement | null) => void;
  /** 首次读取还在进行：首屏计数未出前不报 0 */
  loading: boolean;
  /** 是否有筛选条件生效：空态文案据此区分「库是空的」与「筛掉了」 */
  filtered: boolean;
  /** 滚动视口 ref */
  viewportRef?: Ref<HTMLDivElement>;
};
