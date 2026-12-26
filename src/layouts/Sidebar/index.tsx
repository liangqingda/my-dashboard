import { Fragment, useState } from 'react';
import { Link, useLocation } from 'react-router';
import {
  AppShell,
  Collapse,
  HoverCard,
  NavLink,
  ScrollArea,
  UnstyledButton,
} from '@mantine/core';
import {
  IconApps,
  IconBook,
  IconBulb,
  IconChevronRight,
  IconDatabase,
  IconDatabaseCog,
  IconFolder,
  IconLanguage,
  IconMessages,
  IconNotes,
  IconRadar,
  IconRepeat,
  IconSchool,
  IconServer,
} from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { NavGroupItem, NavItem, NavLinkItem, SidebarProps } from './types';

import styles from './index.scss';

/**
 * 侧栏导航：顶层是页面入口；同一类页面收进可展开分组（如「英语」下的语法 / 复习 / 知识库），
 * 分组本身没有自己的页面，点它就是进第一个子页（`to` 由第一个子项给出），
 * 右侧那颗箭头才管开合。分组与子项的顺序就是展示顺序。
 *
 * 行级外观与预览弹窗的标题目录同一套：hover / 选中都走 `--app-nav-row-*` 令牌
 * （不铺底色、不挂左侧标线，选中靠主色字色区分），组件库默认的灰底与选中态不用。
 */
const navItems: NavItem[] = [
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
  /* 工具入口固定到侧栏底部：本身是一个菜单页，照样写进 navItems 参与页面校验 */
  { key: 'dock', label: '程序坞', to: '/dock', icon: IconApps, pinned: true },
];

/** 分组与链接共用一个数组类型，渲染时靠 `children` 区分 */
const isGroup = (item: NavItem): item is NavGroupItem => 'children' in item;

/** 固定到底部的那几条：与主列表分开渲染，主列表照旧只装可以滚的页面入口 */
const isPinned = (item: NavItem): item is NavLinkItem =>
  !isGroup(item) && item.pinned === true;

/* 菜单是静态的：两拨入口在模块级分好，渲染时不必每次都过滤一遍 */
const PINNED_NAV_ITEMS = navItems.filter(isPinned);
const MAIN_NAV_ITEMS = navItems.filter((item) => !isPinned(item));

/** 分组命中：当前路由落在它任一子项上（父级是否点亮再按轨道 / 展开态分档） */
const isGroupActive = (item: NavGroupItem, pathname: string) =>
  item.children.some((child) => child.to === pathname);

/** 稳定的 class 映射：叶子项与分组主区共用一份，避免每次渲染换新对象 */
const LINK_CLASS_NAMES = {
  body: styles.body,
  label: styles.labelText,
  section: styles.iconSlot,
};

/**
 * 图标尺寸三档：窄轨里没有文字、只靠图标指路，比展开态放大一档；
 * 展开态顶层与子项各一档，子项不跟顶层争重量。
 */
export const SIDEBAR_ICON_SIZE = {
  rail: 20,
  parent: 15,
  child: 13,
} as const;

/** 图标尺寸：轨道态取放大档，展开态按层级分两档 */
const iconSize = (rail: boolean, nested: boolean) => {
  if (rail) {
    return SIDEBAR_ICON_SIZE.rail;
  }

  return nested ? SIDEBAR_ICON_SIZE.child : SIDEBAR_ICON_SIZE.parent;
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
  rail: boolean,
) => {
  const { key, label, to, icon: Icon } = item;
  const active = pathname === to;

  return (
    <NavLink
      active={active}
      aria-current={active ? 'page' : undefined}
      // 图标轨里标签 `visibility: hidden`，可访问名会一起丢，名字显式挂在这层
      aria-label={label}
      className={cx(styles.row, nested ? styles.child : styles.parent, active && styles.active)}
      classNames={LINK_CLASS_NAMES}
      component={Link}
      key={key}
      label={label}
      leftSection={<Icon size={iconSize(rail, nested)} stroke={1.9} />}
      noWrap
      onClick={onNavigate}
      to={to}
      variant="light"
    />
  );
};

const Sidebar = ({
  collapsed,
  flyout,
  onNavigate,
}: SidebarProps) => {
  const { pathname } = useLocation();
  /** 图标轨态：已收起，只露顶层图标 */
  const rail = collapsed;
  /**
   * 用户手动收起的分组：记成「在哪一页收起的」而不是一个布尔。
   * 走进某个分组的子页时父级必须展开（收着的分组把子项藏起来，看不出当前落在哪一组），
   * 所以收起只对这一页有效；换到另一页再进来就重新展开，同一页里仍能随手收起再看一眼。
   * 不持久化，刷新后回到默认全展开。
   */
  const [closedGroups, setClosedGroups] = useState<string[]>([]);

  const groupClosed = (key: string) => closedGroups.includes(`${pathname}::${key}`);

  const toggleGroup = (key: string) => {
    const id = `${pathname}::${key}`;

    setClosedGroups((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  /** 浮层里的子项链接：与导航行同一套行样式，点了照常跳转 */
  const renderFlyoutLink = (item: NavLinkItem, nested: boolean) => {
    const { key, label, to, icon: Icon } = item;
    const active = pathname === to;

    return (
      <Link
        className={cx(
          styles.row,
          styles.flyoutLink,
          /* 字号只认这两档：顶层与侧栏同档，子项降一档；浮层在 portal 里，不挂会落回 16px */
          nested ? styles.child : styles.parent,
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
    const link = renderLink(item, pathname, onNavigate, nested, rail);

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

  /** 分组的子项列表：缩进挂在引导线下，折叠由外层箭头控制；图标轨态不占位 */
  const renderGroupChildren = (item: NavGroupItem, opened: boolean) => {
    if (rail) {
      return null;
    }

    return (
      <Collapse expanded={opened}>
        <div className={styles.children}>
          {item.children.map((child) =>
            renderLink(child, pathname, onNavigate, true, rail),
          )}
        </div>
      </Collapse>
    );
  };

  /**
   * 分组：标题（图标 + 组名）点入第一个子页；标题右侧整段空白（含箭头）都管开合。
   * 两个可点区域分开，所以不是一个带子级的 NavLink——那样整行只会被当成开合开关。
   */
  const renderGroup = (item: NavGroupItem) => {
    const { key, label, icon: Icon, children } = item;
    const opened = !groupClosed(key);
    /** 分组的落点：第一个子页，数据契约要求分组至少有一条子项 */
    const [first] = children;

    const groupActive = isGroupActive(item, pathname);
    /**
     * 子项不可见时父级跟着点亮：窄轨整列没有子项，分组被收起时命中的子项也藏在折叠里，
     * 两种情况不标父行就都看不出当前落在哪一组。子项可见时选中归命中的子项，
     * 父行不再叠一层高亮；悬停浮层同理，只点亮命中的子项。
     */
    const parentActive = groupActive && (rail || !opened);

    const trigger = (
      <div
        className={cx(
          styles.row,
          styles.group,
          styles.groupRow,
          parentActive && styles.active,
        )}
      >
        <NavLink
          active={parentActive}
          /* 父行点亮可能来自别的子项，落点本身就是当前页时才报 `aria-current` */
          aria-current={first.to === pathname ? 'page' : undefined}
          aria-label={label}
          className={styles.groupLink}
          classNames={LINK_CLASS_NAMES}
          component={Link}
          label={label}
          leftSection={<Icon size={iconSize(rail, false)} stroke={1.9} />}
          noWrap
          onClick={onNavigate}
          to={first.to}
          variant="light"
        />
        <UnstyledButton
          aria-expanded={opened}
          aria-label={`${opened ? '收起' : '展开'}「${label}」子项`}
          className={styles.groupToggle}
          onClick={() => toggleGroup(key)}
          type="button"
        >
          <IconChevronRight size={14} stroke={2} />
        </UnstyledButton>
      </div>
    );

    const childrenList = renderGroupChildren(item, opened);

    if (!flyout) {
      return (
        <Fragment key={key}>
          {trigger}
          {childrenList}
        </Fragment>
      );
    }

    return (
      <Fragment key={key}>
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
          <HoverCard.Target>{trigger}</HoverCard.Target>
          <HoverCard.Dropdown className={styles.flyout}>
            {/* 父项一行同样点入第一个子页；子项缩进挂在引导线下，层级与侧栏一致 */}
            <Link
              className={cx(styles.flyoutLink, styles.flyoutParent)}
              onClick={onNavigate}
              to={first.to}
            >
              <Icon size={15} stroke={1.9} />
              <span className={styles.labelText}>{label}</span>
            </Link>
            <div className={styles.flyoutChildren}>
              {children.map((child) => renderFlyoutLink(child, true))}
            </div>
          </HoverCard.Dropdown>
        </HoverCard>
        {childrenList}
      </Fragment>
    );
  };

  return (
    <>
      <AppShell.Section
        aria-label="主导航"
        className={cx(styles.section, rail && styles.rail)}
        component="nav"
        grow
      >
        <ScrollArea
          className={styles.scroll}
          scrollbars="y"
          type="auto"
        >
          <div className={styles.list}>
            {MAIN_NAV_ITEMS.map((item) =>
              isGroup(item) ? renderGroup(item) : renderLeaf(item, false),
            )}
          </div>
        </ScrollArea>
      </AppShell.Section>
      {PINNED_NAV_ITEMS.length === 0 ? null : (
        <AppShell.Section
          aria-label="工具入口"
          className={cx(styles.pinned, rail && styles.rail)}
          component="nav"
        >
          {/* 与主列表同一份行样式：窄轨里同样收成 32px 图标块、hover 浮层照常 */}
          <div className={cx(styles.list, styles.pinnedList)}>
            {PINNED_NAV_ITEMS.map((item) => renderLeaf(item, false))}
          </div>
        </AppShell.Section>
      )}
    </>
  );
};

export default Sidebar;
