/**
 * 侧栏菜单数据：分组、先后与图标只在这里写一份。
 *
 * 视图（`index.tsx`）只负责画；置物架页要按条目来源路由反查「技术 > 笔记」这半截归属，
 * 也读这里——两处各存一张表，改个名字或换个图标就会漂。
 * 顺序就是展示顺序；分组本身没有页面，`to` 指第一个子页。
 * 按路由查找与分组判断在 `utils.ts`。
 */

import {
  IconBook,
  IconBulb,
  IconDatabase,
  IconDatabaseCog,
  IconFolder,
  IconInbox,
  IconLanguage,
  IconMessages,
  IconNotes,
  IconRadar,
  IconRepeat,
  IconSchool,
  IconServer,
  IconTools,
} from '@tabler/icons-react';

import type { NavItem } from './types';

/** 侧栏里的全部入口：顶层页面 + 可展开分组（分组内不再嵌套分组） */
export const NAV_ITEMS: NavItem[] = [
  { key: 'services', label: '服务', to: '/services', icon: IconServer },
  { key: 'files', label: '文件', to: '/files', icon: IconFolder },
  {
    key: 'databases',
    label: '数据库',
    icon: IconDatabase,
    children: [
      {
        key: 'databases-postgres',
        label: 'PG',
        to: '/databases/postgres',
        icon: IconDatabaseCog,
      },
    ],
  },
  {
    key: 'tech',
    label: '技术',
    icon: IconBulb,
    children: [
      { key: 'tech-study', label: '笔记', to: '/tech/study', icon: IconNotes },
      {
        key: 'tech-solutions',
        label: '解决方案',
        to: '/tech/solutions',
        icon: IconBulb,
      },
      {
        key: 'tech-interviews',
        label: '面试题',
        to: '/tech/interviews',
        icon: IconMessages,
      },
      {
        key: 'tech-frontier',
        label: '前沿动态',
        to: '/tech/frontier',
        icon: IconRadar,
      },
    ],
  },
  { key: 'gov-job-notes', label: '公考', to: '/gov-job/notes', icon: IconSchool },
  {
    key: 'english',
    label: '英语',
    icon: IconLanguage,
    children: [
      {
        key: 'english-grammar',
        label: '语法',
        to: '/english/grammar',
        icon: IconBook,
      },
      {
        key: 'english-review-notes',
        label: '复习',
        to: '/english/review-notes',
        icon: IconNotes,
      },
      {
        key: 'english-knowledge-base',
        label: '知识库',
        to: '/english/knowledge-base',
        icon: IconRepeat,
      },
    ],
  },
  /* 工具入口固定到侧栏底部：本身是一个菜单页，照样留在这一份里参与页面校验 */
  { key: 'tools', label: '工具', to: '/tools', icon: IconTools, pinned: true },
  { key: 'shelf', label: '置物架', to: '/shelf', icon: IconInbox, pinned: true },
];
