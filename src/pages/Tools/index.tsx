/**
 * 工具页：集中放置一次性命令入口——装真机、跑构建这类点一下就执行的工具动作。
 *
 * 命令清单来自后端注册表（`server/tools/registry.ts`），页面只按 id 触发；
 * 后续新增 app 安装或别的工具动作，往注册表补一条，页面分组自动带出来。
 * 命令是一次性跑完即退出的子进程，非常驻服务，状态跟踪与服务页分开。
 *
 * 触发是「起进程 + 回一条运行记录」，进度靠轮询：弹窗只是这份日志的一扇窗，
 * 关掉它命令照跑、卡片上的安装按钮继续转圈（运行状态由 `useToolRuns` 在页面这一层持有）。
 *
 * 签名类命令（`needsKeychain`）只在还没授权过时先开一窗收登录钥匙串密码：密码在站内给，
 * 后端拿它先解锁钥匙串并给 codesign 补上授权，起进程后才不会停下来弹 macOS 系统窗。
 * 授权成功会记在仓库外，之后点安装直接起进程；系统窗又冒出来时走卡片上的「重新授权签名」。
 */

import { useEffect, useMemo, useState } from 'react';
import type { TransitionEvent } from 'react';
import { Alert, Text } from '@mantine/core';

import ContentLoader from '@/components/feedback/ContentLoader';
import GroupHeader from '@/components/panels/GroupHeader';
import type { ToolEntry, ToolGroupKey } from '@/contracts/tools';
import { useGroupBodyAnimation } from '@/hooks/useGroupBodyAnimation';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { authorizeToolSigning } from '@/services/tools';
import { isLocalCapable } from '@/utils/app-mode';
import { cx } from '@/utils/cx';
import { getErrorMessage } from '@/utils/error';
import { HttpError } from '@/utils/http';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

import { GROUP_LABELS, KEYCHAIN_PASSWORD_CODE } from './constants';
import { useTools } from './hooks/useTools';
import { useToolRuns } from './hooks/useToolRuns';
import SigningAuthModal from './SigningAuthModal';
import ToolCard from './ToolCard';
import ToolRunModal from './ToolRunModal';

import styles from './index.scss';

/** 日志弹窗看的是哪一条：安装进度跟着正在跑的那条，最近一次日志翻的是上一次 */
type LogView = {
  /** 命令 id */
  toolId: string;
  /** `live` 是刚点出来的这次安装，`last` 是卡片上的日志按钮 */
  mode: 'live' | 'last';
};

/** 授权窗这次办的事：装之前顺手授权，还是只补授权（卡片上的「重新授权签名」） */
type SigningMode = 'install' | 'authorize';

/** 授权窗给的是哪一条命令：关窗只把 `opened` 翻成 false，留下它给退场动画继续用 */
type SigningView = {
  /** 等着授权的命令 */
  entry: ToolEntry;
  /** 这次是「授权并安装」还是「只授权」 */
  mode: SigningMode;
  /** 是否开着 */
  opened: boolean;
};

const Tools = () => {
  const { tools, loading, error, refresh } = useTools();
  const { loadingLastId, runs, start, loadLast } = useToolRuns(tools);

  /** 弹窗看的是哪条命令哪一档；关窗只翻 `opened`，留下它给退场动画继续用 */
  const [logView, setLogView] = useState<LogView | null>(null);
  const [logOpened, setLogOpened] = useState(false);

  /** 授权窗给的是哪条命令；`null` 表示这次没点签名类安装 */
  const [signingView, setSigningView] = useState<SigningView | null>(null);
  /** 授权请求进行中：授权窗锁住、按钮转圈，期间关不掉 */
  const [signingLoading, setSigningLoading] = useState(false);
  /** 密码不对这类原因：留在授权窗里就地重输，不把用户打回卡片 */
  const [signingError, setSigningError] = useState<string | null>(null);

  useEffect(() => onPageRefresh(refresh), [refresh]);

  /** 按分组归置命令：注册表新增分组时，这里照样按组渲染 */
  const groups = useMemo(() => {
    const byGroup = new Map<ToolGroupKey, ToolEntry[]>();

    tools.forEach((entry) => {
      const list = byGroup.get(entry.group) ?? [];

      byGroup.set(entry.group, [...list, entry]);
    });

    return [...byGroup.entries()];
  }, [tools]);

  /** 后端单飞：有一条在跑，其它卡片的安装入口一起禁用 */
  const runningToolId =
    Object.values(runs).find((run) => run.status === 'running')?.toolId ?? null;

  const { collapsedGroups, toggleGroup } = useGroupCollapse<ToolGroupKey>();
  const groupBodyAnimation = useGroupBodyAnimation(collapsedGroups, toggleGroup);

  /** 只认高度过渡结束，避免段内其它属性的 transitionend 误触发提交 */
  const handleBodyTransitionEnd =
    (key: ToolGroupKey) => (event: TransitionEvent<HTMLDivElement>) => {
      if (event.propertyName === 'max-height') {
        groupBodyAnimation.onBodyTransitionEnd(key);
      }
    };

  /** 触发安装：回包时运行记录已经在手，进度弹窗直接开在这次上 */
  const startInstall = async (
    entry: ToolEntry,
    keychainPassword?: string,
  ): Promise<void> => {
    await start(entry.id, keychainPassword);

    setLogView({ mode: 'live', toolId: entry.id });
    setLogOpened(true);
  };

  /** 关授权窗：只翻 `opened`，留下 `entry` 给退场动画继续用；密码随组件一起作废 */
  const closeSigning = () => {
    setSigningView((prev) => (prev === null ? prev : { ...prev, opened: false }));
    setSigningError(null);
  };

  /** 开授权窗：先清掉上一次的报错与转圈 */
  const openSigning = (entry: ToolEntry, mode: SigningMode) => {
    setSigningError(null);
    setSigningView({ entry, mode, opened: true });
  };

  /** 点卡片或右上角安装按钮：没授权过的签名类先收密码，其余（含已授权）直接起进程 */
  const handleInstall = (entry: ToolEntry) => {
    if (entry.needsKeychain && !entry.keychainAuthorized) {
      openSigning(entry, 'install');

      return;
    }

    void startInstall(entry).catch((err: unknown) => {
      notify({
        autoClose: false,
        color: 'red',
        message: getErrorMessage(err, '触发安装失败'),
        title: '安装未触发',
      });
    });
  };

  /** 卡片上的「重新授权签名」：只补授权、不起进程，办完让清单重读一次把标记带回来 */
  const handleAuthorize = (entry: ToolEntry) => {
    openSigning(entry, 'authorize');
  };

  /** 授权窗点确认：装之前顺手授权，或者只补授权 */
  const handleSigningConfirm = (password: string) => {
    if (signingView === null || !signingView.opened) {
      return;
    }

    const { entry, mode } = signingView;

    setSigningLoading(true);
    setSigningError(null);

    /* 两种模式共用收场：密码不对留在窗里重输，其它原因收窗弹提示 */
    const settle = (err: unknown, fallback: string, title: string): void => {
      const message = getErrorMessage(err, fallback);

      if (err instanceof HttpError && err.code === KEYCHAIN_PASSWORD_CODE) {
        setSigningError(message);

        return;
      }

      closeSigning();
      notify({ autoClose: false, color: 'red', message, title });
    };

    if (mode === 'authorize') {
      void authorizeToolSigning(entry.id, password)
        .then(() => {
          closeSigning();
          notify({
            color: 'green',
            message: '之后点安装不再问密码',
            title: '签名授权已更新',
          });
          void refresh();
        })
        .catch((err: unknown) => settle(err, '授权签名失败', '授权未完成'))
        .finally(() => setSigningLoading(false));

      return;
    }

    void startInstall(entry, password)
      .then(() => {
        closeSigning();
        /* 授权成了，清单里的 `keychainAuthorized` 跟着变：重读一次，下次点安装不再问密码 */
        void refresh();
      })
      .catch((err: unknown) => settle(err, '触发安装失败', '安装未触发'))
      .finally(() => {
        setSigningLoading(false);
      });
  };

  /** 点日志按钮：内存里已有记录就直接开，没有再去后端捞最近一次 */
  const handleOpenLog = (entry: ToolEntry) => {
    setLogView({ mode: 'last', toolId: entry.id });
    setLogOpened(true);

    if (!Object.hasOwn(runs, entry.id)) {
      void loadLast(entry.id);
    }
  };

  const viewedEntry =
    logView === null ? undefined : tools.find((item) => item.id === logView.toolId);

  if (!isLocalCapable()) {
    return (
      <MenuContentLayout title="工具">
        <Alert color="gray" title="当前宿主没有本机接口">
          工具命令只能在带本机中间件的本机上执行，纯静态托管下不可用。
        </Alert>
      </MenuContentLayout>
    );
  }

  return (
    /* 整页高度占满视口、命令多到放不下时在凹槽内部滚：与英语、文件、PG 这些页面同一档骨架 */
    <MenuContentLayout fill title="工具">
      <div className={styles.board}>
        {loading ? <ContentLoader label="正在读取工具命令" /> : null}

        {!loading && error ? (
          <Alert color="red" title="读取失败">
            {error}
          </Alert>
        ) : null}

        {!loading && !error && groups.length === 0 ? (
          <Text c="dimmed" className={styles.empty}>
            暂无工具命令。
          </Text>
        ) : null}

        {groups.map(([group, entries]) => {
          const collapsed = collapsedGroups.has(group);

          return (
            <section className={styles.group} key={group}>
              <GroupHeader
                collapsed={collapsed}
                label={GROUP_LABELS[group]}
                onToggle={() => toggleGroup(group)}
              />
              <div
                className={cx(styles.body, collapsed && styles.bodyCollapsed)}
                onTransitionEnd={handleBodyTransitionEnd(group)}
                ref={groupBodyAnimation.registerBody(group)}
                style={groupBodyAnimation.bodyStyle(group)}
              >
                <div className={styles.cards}>
                  {entries.map((entry) => (
                    <ToolCard
                      anotherRunning={
                        runningToolId !== null && runningToolId !== entry.id
                      }
                      entry={entry}
                      key={entry.id}
                      onAuthorize={() => handleAuthorize(entry)}
                      onInstall={() => handleInstall(entry)}
                      onOpenLog={() => handleOpenLog(entry)}
                      run={runs[entry.id]}
                      running={runningToolId === entry.id}
                    />
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {viewedEntry === undefined || logView === null ? null : (
        <ToolRunModal
          /* 刚点安装时记录还在路上（触发请求一回来就有）：这一小段按「读日志」转圈，不出空态 */
          loading={
            loadingLastId === logView.toolId ||
            (logView.mode === 'live' && !Object.hasOwn(runs, logView.toolId))
          }
          onClose={() => setLogOpened(false)}
          opened={logOpened}
          run={runs[logView.toolId]}
          title={`${viewedEntry.title} · ${logView.mode === 'live' ? '安装进度' : '最近一次日志'}`}
        />
      )}

      {signingView === null ? null : (
        <SigningAuthModal
          confirmLabel={signingView.mode === 'install' ? '授权并安装' : '授权'}
          error={signingError}
          loading={signingLoading}
          onCancel={closeSigning}
          onConfirm={handleSigningConfirm}
          opened={signingView.opened}
          title={`${signingView.entry.title} · 授权签名`}
        />
      )}
    </MenuContentLayout>
  );
};

export default Tools;
