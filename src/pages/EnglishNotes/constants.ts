/**
 * 英语笔记模块的常量。
 *
 * 分类的键、中文标题与列顺序**不在这里定义**：唯一来源是记录仓库的
 * `learning-record-notes/categories.json`，由 Vite 中间件随笔记一起读出来
 * （见 `docs/local-english.md`）。记录仓库加一个分类，页面自动多一列，
 * 本项目不需要改代码。
 */

import type { MarkdownPreviewRemove } from '@/components/modals/MarkdownPreviewModal';
import type { SortDirection } from '@/hooks/useTableSort';
import { createChoiceCodec } from '@/utils/local-storage';
import type { StoredCodec } from '@/utils/local-storage';
import { scopedStorageKey } from '@/utils/page-storage';

import type {
  NoteDeleteMode,
  NoteFilterScope,
  NoteSortKey,
  NotesSort,
  NotesTimeRange,
} from './types';
import { describeNoteDelete, runNoteDelete } from './utils/delete-note';

/** 表格视图的默认排序：按「笔记更新时间」倒序，新的在最上面 */
export const DEFAULT_NOTE_SORT: NotesSort = {
  key: 'updated',
  direction: 'desc',
};

/** 各列的自然默认方向：更新时间新的在前，下次复习最近的在前，分类按看板列顺序读 */
export const NOTE_SORT_DEFAULTS: Record<NoteSortKey, SortDirection> = {
  category: 'asc',
  nextReview: 'asc',
  updated: 'desc',
};

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/**
 * 笔记目录名，相对 learn-english 仓库根目录。
 * 与 `scripts/server/english/english-notes-store.ts` 的 `NOTES_DIR` 是同一个值：
 * 前端只在「复制相对路径」时拼接它，不参与读盘，改目录时两处一起改。
 */
export const NOTES_DIR = 'learning-record-notes';

/**
 * 归档目录名（相对笔记目录）：`learning-record-notes/archived/`。
 * 与 `scripts/server/english/english-notes-store.ts` 的 `MASTERED_DIR` 是同一个值，同样只在展示路径时用。
 */
export const MASTERED_DIR = 'archived';

/**
 * 分组显示里「已归档」那一组的键与标题。
 *
 * 键取 `mastered`：它不是分类（不在记录仓库的 `categories.json` 里），
 * 只是页面把归档的笔记收拢成的最后一组，所以单独给一份常量，不混进分类方案。
 */
export const MASTERED_GROUP_KEY = 'mastered';

export const MASTERED_GROUP_LABEL = '已归档';

/**
 * 归档勾选框的说明（hover 出 tooltip）：说清「挪到哪、什么不变、怎么改回来」。
 * 已归档与未归档各一句——勾上之后再点一次就是取消，所以两边都要说清会挪去哪。
 */
export const NOTE_MASTERED_HINTS = {
  done: '已归档：文件在 learning-record-notes/archived/ 里，取消勾选就挪回原分类目录',
  pending:
    '归档后把这一篇挪进 learning-record-notes/archived/；只挪位置、不改名，记录与复习索引都不变',
} as const;

/** 归档的二次确认层文案：标题与说明都由这一份给，确认后做什么在 `hooks/useActiveNote.ts` */
export const NOTE_MASTER_CONFIRM = {
  description: '该笔记将挪入 learning-record-notes/archived 归档，之后可取消归档。',
  label: '归档',
  title: '把这篇笔记归档？',
} as const;

/** 取消归档的二次确认层文案：挪回文件名前缀指的那个分类目录 */
export const NOTE_RESTORE_CONFIRM = {
  description: '该笔记将挪回原分类目录',
  label: '取消归档',
  title: '取消这篇笔记的归档？',
} as const;

/**
 * 这一页在 localStorage 里的页面标识：对应路由 `/english/notes`
 * （`/english/notes` → `english-notes`，拼法见 `@/utils/page-storage`）。
 * 页面级偏好与页面里用到的公共组件（Markdown 预览弹窗）都挂在这一个标识下。
 */
export const NOTES_STORAGE_SCOPE = 'english-notes';

/** 展示形式（分列看板 / 表格）的存储键：刷新页面后保持上次切换到的形态 */
export const VIEW_MODE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'view-mode',
);

/**
 * 分组显示的存储键：刷新页面后保持上次的选择。
 * 默认关闭——与改动前一样是「平铺 / 平列」，用户自己打开才按分类切段。
 */
export const GROUPED_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'grouped',
);

/**
 * 笔记正文缓存的范围（见 `utils/note-cache.ts`）：最多留这么多篇、最久认这么久。
 * 一篇最长 30KB 上下，24 篇够覆盖来回翻几篇；仓库随时会被改，过期就重新取。
 */
export const NOTE_CACHE_MAX_ENTRIES = 24;

/** 正文缓存的有效期：最后一次写入之后超过这么久就不再拿它先上屏 */
export const NOTE_CACHE_MAX_AGE_MS = 10 * 60 * 1000;

/**
 * 笔记编辑器撤销栈的步数上限：小文档按步数兜底，长文档另受总字节上限约束。
 * 一份快照就是一份完整块数组，只按固定步数封顶会让栈随篇幅线性吃内存，
 * 所以再按 `UNDO_BYTES_LIMIT` 按字节裁剪。
 */
export const UNDO_DEPTH = 50;

/** 撤销栈的总字节上限：超出就丢最旧的快照，至少保留一步可撤 */
export const UNDO_BYTES_LIMIT = 2 * 1024 * 1024;

/**
 * 信息表里由记录仓库 / 脚本同步的字段行：编辑器里整行只读。
 *
 * 口径对齐 learn-english `check_note.py` 的模板（基础信息行 / 轮次信息行 / 菜单项信息行）：
 * 这些值由记录与 `sync` 写回，手改了下次同步也会被覆盖；基础信息里唯一可编辑的是「目标知识点」。
 */
export const READONLY_NOTE_ROW_LABELS: readonly string[] = [
  '记录 ID / 试卷 ID',
  '累计复习次数',
  '下次复习',
  '笔记生成时间',
  '笔记更新时间',
  '生成时间',
  '分类 · 状态变化',
  '本轮得分',
  '题量与错题数',
  '主观题得分',
];

/**
 * 删除确认层左下角的两个勾选项：勾谁删谁，两个都勾就是两边一起删。
 *
 * 默认只勾 Markdown——「删掉这篇笔记」是常见意图，Record 要删得自己再勾一下；
 * 两项都不勾时确认层没有可删的内容，删除按钮不可点。
 */
export const NOTE_DELETE_CHOICES = [
  {
    defaultChecked: true,
    hint: '原文：讲解、例句和历次复习笔记；路径可复制，粘贴给复习就是一轮练习',
    key: 'markdown',
    label: 'Markdown',
  },
  {
    hint: '学习状态：复习次数、下次复习、是否掌握，不含原文',
    key: 'record',
    label: 'Record',
  },
];

/**
 * 交给预览弹窗的删除能力：勾选项、说明文案与删除范围在这里装配。
 *
 * 页面只判断「现在能不能删」（开发模式 + 正文已到），确认层说什么、勾上之后删什么
 * 都由这份契约决定；`confirm` 收的是勾中的 key，这里再翻成删除范围（见 `useActiveNote.remove`）。
 *
 * @param run 用户确认后真正执行删除（参数是删除范围）
 * @returns 预览弹窗的 `remove` 入参
 */
export const createNoteRemove = (
  run: (mode: NoteDeleteMode) => Promise<void>,
): MarkdownPreviewRemove => ({
  choices: NOTE_DELETE_CHOICES,
  confirm: (checkedKeys) => runNoteDelete(checkedKeys, run),
  description: describeNoteDelete,
});

/**
 * 预览筛选的存储键：范围与关键词分两个键存。
 * 筛选条件要黏住——换一篇笔记、刷新页面都沿用上次的选择，不必重新点一遍。
 */
export const FILTER_SCOPE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'filter-scope',
);

export const FILTER_KEYWORD_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'filter-keyword',
);

/** 筛选范围的编解码：只认这四种范围，写坏的存储值回落「全部内容」 */
export const FILTER_SCOPE_CODEC = createChoiceCodec<NoteFilterScope>(
  ['all', 'explain', 'exercise', 'wrong'],
  'all',
);

/**
 * 原样存字符串的编解码：没写过就是空串。
 * 预览关键词、列表的指定日期与分类键都用它——三者都只是「一段原样保留的文本」。
 */
export const TEXT_CODEC: StoredCodec<string> = {
  decode: (raw) => raw ?? '',
  encode: (value) => value,
};

/**
 * 列表筛选里「未分类」的占位键：认不出分类的笔记，分类键是空串，
 * 面板条目与勾选集合里换这个值指代它，真要匹配时再换回空串
 * （见 `utils/filter-notes`）。
 */
export const UNCATEGORIZED_CATEGORY = '__uncategorized__';

/**
 * 列表筛选的存储键：关键词、时间范围、指定日期、分类分四个键存。
 * 和预览筛选一样黏住——刷新页面重新进入仍沿用上次的条件。
 */
export const NOTES_FILTER_KEYWORD_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-keyword',
);

export const NOTES_FILTER_RANGE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-range',
);

export const NOTES_FILTER_DATE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-date',
);

export const NOTES_FILTER_CATEGORY_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-category',
);

/** 时间范围的编解码：只认六档，写坏的存储值回落「全部时间」 */
export const NOTES_FILTER_RANGE_CODEC = createChoiceCodec<NotesTimeRange>(
  ['all', 'hour', 'day', 'week', 'month', 'date'],
  'all',
);

/**
 * 已选分类键的编解码：存 JSON 字符串数组，逐项校验去重；没写过、写坏了回落空数组。
 * 空数组是用户主动一个都不勾（会筛成空列表）的边界情形，默认全选由 hook 首次取到
 * 分类清单时补，不靠这个 codec。
 */
export const CATEGORY_KEYS_CODEC: StoredCodec<string[]> = {
  decode: (raw) => {
    if (raw === null) {
      return [];
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }

    if (!Array.isArray(parsed)) {
      return [];
    }

    return [
      ...new Set(
        parsed.filter((item): item is string => typeof item === 'string'),
      ),
    ];
  },
  encode: (value) => JSON.stringify(value),
};
