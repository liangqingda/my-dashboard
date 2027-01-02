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
 * 签名类命令（`needsKeychain`）的登录钥匙串授权只收一次：清单里的 `keychainReady` 说已经办好了，
 * 点安装就直接起进程；还差一次（第一次、换了证书、钥匙串锁着）才开授权窗收密码，
 * 后端拿它解锁钥匙串并给 codesign 补上授权——办过之后 codesign 不再停下来弹 macOS 系统窗。
 */

import { useEffect, useMemo, useState } from 'react';
import type { TransitionEvent } from 'react';
import { Alert, Text } from '@mantine/core';

import ContentLoader from '@/components/feedback/ContentLoader';
import GroupHeader from '@/components/panels/GroupHeader';
import type { ToolEntry, ToolGroupKey } from '@/contracts/tools';
import { useGroupBodyAnimation } from '@/hooks/useGroupBodyAnimation';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useMounted } from '@/hooks/useMounted';
import MenuContentLayout from '@/layouts/MenuContentLayout';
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

/** 授权窗给的是哪一条命令：关窗只把 `opened` 翻成 false，留下它给退场动画继续用 */
type SigningView = {
  /** 等着授权的命令 */
  entry: ToolEntry;
  /** 是否开着 */
  opened: boolean;
  /**
   * 为什么这次还要密码：清单里就说没办好时为空（默认说明够用），
   * 点下去被后端拒回来时带后端那句话（钥匙串锁了、授权失效）。
   */
  notice: string | null;
  /**
   * 第几次打开：每次点安装换一个数，当这扇窗的 `key` 用——
   * 重挂一遍，窗里暂存的密码与选中的段才不会带到下一次。
   */
  session: number;
};

const Tools = () => {
  const { tools, loading, error, refresh } = useTools();
  const { loadingLastId, runs, start, loadLast } = useToolRuns(tools);
  /** 挂载标记：触发是异步一次性动作，卸挂之后回来的回包只该丢掉，不再写状态 */
  const mounted = useMounted();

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

  /**
   * 触发安装：回包时运行记录已经在手，进度弹窗直接开在这次上。
   *
   * @param keychainPassword 签名类命令的登录钥匙串密码（授权窗里收的那一个）
   * @param target 装到哪一段；没给就用注册表第一段（没有段的命令不带这个字段）
   */
  const startInstall = async (
    entry: ToolEntry,
    keychainPassword?: string,
    target?: string,
  ): Promise<void> => {
    const picked =
      entry.targets.length === 0 ? undefined : (target ?? entry.targets[0]?.id);

    await start(entry.id, keychainPassword, picked);

    /* 触发是一次性动作、没有下一次请求顶替它：离开页面后回来的回包不该再开窗 */
    if (!mounted.current) {
      return;
    }

    setLogView({ mode: 'live', toolId: entry.id });
    setLogOpened(true);
  };

  /** 关授权窗：只翻 `opened`，留下 `entry` 给退场动画继续用；密码随组件一起作废 */
  const closeSigning = () => {
    setSigningView((prev) => (prev === null ? prev : { ...prev, opened: false }));
    setSigningError(null);
  };

  /**
   * 开授权窗收一次密码：清单里就知道没办好时直接开，点下去被后端拒回来时带着原因开。
   *
   * @param entry 等着授权的命令
   * @param notice 这次为什么要密码（后端那句话）；`null` 表示按窗里的默认说明
   */
  const openSigning = (entry: ToolEntry, notice: string | null = null) => {
    setSigningError(null);
    /* 换一个 `session`＝这扇窗重挂一遍：上次输的密码与选的段都不带过来 */
    setSigningView((prev) => ({
      entry,
      notice,
      opened: true,
      session: (prev?.session ?? 0) + 1,
    }));
  };

  /**
   * 点卡片或右上角安装按钮：授权办过的（以及不签名的）直接起进程，
   * 只有还差一次密码才先开授权窗。
   */
  const handleInstall = (entry: ToolEntry) => {
    if (entry.needsKeychain && !entry.keychainReady) {
      openSigning(entry);

      return;
    }

    void startInstall(entry).catch((err: unknown) => {
      if (!mounted.current) {
        return;
      }

      const message = getErrorMessage(err, '触发安装失败');

      /* 清单读完之后钥匙串锁上了、或授权失效了：后端拒了这一步，就地开窗收一次密码 */
      if (err instanceof HttpError && err.code === KEYCHAIN_PASSWORD_CODE) {
        openSigning(entry, message);

        return;
      }

      notify({ autoClose: false, color: 'red', message, title: '安装未触发' });
    });
  };

  /** 授权窗点「授权并安装」：后端拿密码先解锁钥匙串并给 codesign 授权，成了才起进程 */
  const handleSigningConfirm = (password: string, target: string) => {
    if (signingView === null || !signingView.opened) {
      return;
    }

    const { entry } = signingView;

    setSigningLoading(true);
    setSigningError(null);

    void startInstall(entry, password, target)
      .then(() => {
        if (!mounted.current) {
          return;
        }

        closeSigning();
        /* 授权刚办好：重读一次清单，把 `keychainReady` 换成「已办好」，下次点安装不再收密码 */
        void refresh();
      })
      .catch((err: unknown) => {
        if (!mounted.current) {
          return;
        }

        const message = getErrorMessage(err, '触发安装失败');

        /* 密码不对就留在窗里重输；其它原因（另一条在跑、网络不通）收回窗子弹提示 */
        if (err instanceof HttpError && err.code === KEYCHAIN_PASSWORD_CODE) {
          setSigningError(message);

          return;
        }

        closeSigning();
        notify({ autoClose: false, color: 'red', message, title: '安装未触发' });
      })
      .finally(() => {
        if (!mounted.current) {
          return;
        }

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
          error={signingError}
          /* 每点一次换一个 key：重挂一遍，窗里那个密码与选段都不留到下一次 */
          key={signingView.session}
          loading={signingLoading}
          notice={signingView.notice}
          onCancel={closeSigning}
          onConfirm={handleSigningConfirm}
          opened={signingView.opened}
          targets={signingView.entry.targets}
          title={`${signingView.entry.title} · 授权签名`}
        />
      )}
    </MenuContentLayout>
  );
};

export default Tools;
