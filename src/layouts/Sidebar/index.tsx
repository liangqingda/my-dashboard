import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import {
  AppShell,
  HoverCard,
  NavLink,
  ScrollArea,
  UnstyledButton,
} from '@mantine/core';
import {
  IconFolder,
  IconLanguage,
  IconLayoutSidebarLeftExpand,
  IconNotes,
  IconRepeat,
  IconServer,
} from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { NavGroupItem, NavItem, NavLinkItem, SidebarProps } from './types';

import styles from './index.scss';

/**
 * 侧栏导航：顶层是页面入口；同一类页面收进可展开分组（如「英语」下的笔记 / 知识库），
 * 分组本身不跳转，只是把子页面并到一个入口下。分组与子项的顺序就是展示顺序。
 *
 * 行级外观与预览弹窗的标题目录同一套：hover / 选中都走 `--app-nav-row-*` 令牌
 * （最浅主色底 → 重一档主色底 + 左侧 2px 主色标线），组件库默认的灰底与无标线选中态不用。
 */
const navItems: NavItem[] = [
  { key: 'services', label: '服务', to: '/services', icon: IconServer },
  { key: 'files', label: '文件', to: '/files', icon: IconFolder },
  {
    key: 'english',
    label: '英语',
    icon: IconLanguage,
    children: [
      { key: 'english-notes', label: '笔记', to: '/english/notes', icon: IconNotes },
      {
        key: 'english-knowledge-base',
        label: '知识库',
        to: '/english/knowledge-base',
        icon: IconRepeat,
      },
    ],
  },
];

/** 分组与链接共用一个数组类型，渲染时靠 `children` 区分 */
const isGroup = (item: NavItem): item is NavGroupItem => 'children' in item;

/** 稳定的 class 映射：链接行与分组行各一份，避免每次渲染换新对象 */
const LINK_CLASS_NAMES = {
  body: styles.body,
  label: styles.labelText,
  section: styles.iconSlot,
};

const GROUP_CLASS_NAMES = {
  body: styles.body,
  children: styles.children,
  label: styles.labelText,
  section: styles.iconSlot,
};

/** 单项浮层宽度：标签在条目内省略，浮层里看全 */
const FLYOUT_WIDTH = 180;

/** 单项浮层层级：与其它就近弹层同一档，低于弹窗 */
const FLYOUT_Z_INDEX = 1020;

/** 一条可点击的菜单项：当前路由命中即高亮 */
const renderLink = (
  item: NavLinkItem,
  pathname: string,
  onNavigate: () => void,
  nested: boolean,
) => {
  const { key, label, to, icon: Icon } = item;
  const active = pathname === to;

  return (
    <NavLink
      active={active}
      aria-current={active ? 'page' : undefined}
      className={cx(styles.row, nested ? styles.child : styles.parent, active && styles.active)}
      classNames={LINK_CLASS_NAMES}
      component={Link}
      key={key}
      label={label}
      leftSection={<Icon size={nested ? 13 : 15} stroke={1.9} />}
      noWrap
      onClick={onNavigate}
      to={to}
      variant="light"
    />
  );
};

const Sidebar = ({
  collapsed,
  floating,
  flyout,
  onNavigate,
  onToggle,
}: SidebarProps) => {
  const { pathname } = useLocation();
  /** 图标轨态：已收起且悬停浮层没铺开，只露顶层图标 */
  const rail = collapsed && !floating;
  /** 分组开合状态：默认全部展开；点父项可单独收起，不做持久化 */
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (key: string, opened: boolean) => {
    setOpenGroups((prev) => ({ ...prev, [key]: opened }));
  };

  /** 浮层里的同条目链接：与导航行同一套行样式，点了照常跳转 */
  const renderFlyoutLink = (item: NavLinkItem, nested: boolean) => {
    const { key, label, to, icon: Icon } = item;
    const active = pathname === to;

    return (
      <Link
        className={cx(
          styles.row,
          styles.flyoutLink,
          nested && styles.child,
          active && styles.active,
        )}
        key={key}
        onClick={onNavigate}
        to={to}
      >
        <Icon size={nested ? 13 : 15} stroke={1.9} />
        <span className={styles.labelText}>{label}</span>
      </Link>
    );
  };

  /** 叶子项：不开浮层时直出导航行；开了就用 HoverCard 包一层，浮层里放同一条链接 */
  const renderLeaf = (item: NavLinkItem, nested: boolean) => {
    const link = renderLink(item, pathname, onNavigate, nested);

    if (!flyout) {
      return link;
    }

    return (
      <HoverCard
        closeDelay={150}
        interactive
        offset={8}
        position="right"
        width={FLYOUT_WIDTH}
        withArrow
        withinPortal
        zIndex={FLYOUT_Z_INDEX}
      >
        <HoverCard.Target>{link}</HoverCard.Target>
        <HoverCard.Dropdown className={styles.flyout}>
          {renderFlyoutLink(item, nested)}
        </HoverCard.Dropdown>
      </HoverCard>
    );
  };

  /** 分组：浮层里先排分组标题，再列出全部子项 */
  const renderGroup = (item: NavGroupItem) => {
    const { key, label, icon: Icon, children } = item;
    const opened = openGroups[key] ?? true;
    const groupLink = (
      <NavLink
        childrenOffset={0}
        className={cx(styles.row, styles.group)}
        classNames={GROUP_CLASS_NAMES}
        component="button"
        key={key}
        label={label}
        leftSection={<Icon size={16} stroke={1.9} />}
        noWrap
        onChange={(value) => toggleGroup(key, value)}
        opened={opened}
        type="button"
        variant="light"
      >
        {children.map((child) => renderLink(child, pathname, onNavigate, true))}
      </NavLink>
    );

    if (!flyout) {
      return groupLink;
    }

    return (
      <HoverCard
        closeDelay={150}
        interactive
        offset={8}
        position="right"
        width={FLYOUT_WIDTH}
        withArrow
        withinPortal
        zIndex={FLYOUT_Z_INDEX}
      >
        <HoverCard.Target>{groupLink}</HoverCard.Target>
        <HoverCard.Dropdown className={styles.flyout}>
          <div className={styles.flyoutTitle}>
            <Icon size={16} stroke={1.9} />
            <span className={styles.labelText}>{label}</span>
          </div>
          {children.map((child) => renderFlyoutLink(child, true))}
        </HoverCard.Dropdown>
      </HoverCard>
    );
  };

  return (
    <AppShell.Section
      aria-label="主导航"
      className={cx(styles.section, rail && styles.rail)}
      component="nav"
      grow
    >
      <ScrollArea
        className={styles.scroll}
        h="100%"
        scrollbars="y"
        type="auto"
      >
        <div className={styles.list}>
          {/*
           * 还原按钮：收起态（图标轨 / 悬停浮层）都在，固定展开后才隐藏；
           * 轨道里只露居中图标，浮层里带文字说明。
           */}
          {collapsed ? (
            <UnstyledButton
              aria-label="展开导航"
              className={cx(styles.row, styles.railToggle)}
              onClick={onToggle}
              type="button"
            >
              <IconLayoutSidebarLeftExpand size={16} stroke={1.9} />
              <span className={styles.labelText}>展开导航</span>
            </UnstyledButton>
          ) : null}
          {navItems.map((item) =>
            isGroup(item) ? renderGroup(item) : renderLeaf(item, false),
          )}
        </div>
      </ScrollArea>
    </AppShell.Section>
  );
};

export default Sidebar;
