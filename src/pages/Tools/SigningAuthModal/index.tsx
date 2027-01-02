/**
 * 签名授权窗：这台机器还没给签名私钥办过钥匙串授权时，密码在这里收一次，
 * 之后 codesign 不再问人，也不落回 macOS 系统弹窗。
 * 命令有可选段（iOS / iPadOS / macOS）时，「装到哪一段」也在这扇窗里定：先选目标、再输密码。
 *
 * 密码与段都只在这一扇窗里活着：关掉、重新打开都从空 / 第一段开始，确认那一刻交给后端一次性用完。
 * 失败（最常见是密码不对）留在窗里就地重输，不把用户打回卡片重来。
 */

import type { KeyboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, SegmentedControl, Text } from '@mantine/core';

import FreeInput from '@/components/fields/FreeInput';
import ConfirmModal from '@/components/modals/ConfirmModal';
import FreePanelField from '@/components/panels/FreePanelField';

import type { SigningAuthModalProps } from './types';

import styles from './index.scss';

const SigningAuthModal = ({
  error,
  loading,
  notice,
  onCancel,
  onConfirm,
  opened,
  targets,
  title,
}: SigningAuthModalProps) => {
  /**
   * 已打的密码带上「属于哪一次打开」：关窗那一刻 `opened` 一翻旧值当场作废，不用等 effect。
   * 关掉再打开时 `opened` 又是 `true`，光靠这一条会把旧值认成同一次——那次由外面换 `key`
   * 整扇窗重挂一遍解决（见 `pages/Tools` 的 `session`）。选中的段与密码同一口径。
   */
  const [typedState, setTypedState] = useState({ opened: false, value: '' });
  const typed = typedState.opened === opened ? typedState.value : '';
  const [pickedState, setPickedState] = useState({ opened: false, value: '' });
  /** 这次装到哪一段：没点过（或点了注册表里没有的）就用第一段 */
  const picked =
    pickedState.opened === opened && targets.some((item) => item.id === pickedState.value)
      ? pickedState.value
      : (targets[0]?.id ?? '');
  /** 输入框本体：正文可能晚一拍挂载，聚焦自己来做（不靠 `autoFocus` 赌时机） */
  const inputRef = useRef<HTMLInputElement | null>(null);

  const setTyped = (value: string) => {
    setTypedState({ opened, value });
  };

  /* 打开即聚焦：这扇窗关了焦点陷阱，正文走过渡层挂载，所以下一拍再补一次聚焦 */
  useEffect(() => {
    if (!opened) {
      return undefined;
    }

    inputRef.current?.focus();
    const timer = window.setTimeout(() => inputRef.current?.focus());

    return () => window.clearTimeout(timer);
  }, [opened]);

  /**
   * 回车＝「授权并安装」：焦点就在输入框里，外壳那套键位会放过正在输入的元素，
   * 所以这一下自己在字段上接。输入法组词中的回车是在确认候选词，不算提交。
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
      return;
    }

    if (loading || typed === '') {
      return;
    }

    event.preventDefault();
    onConfirm(typed, picked);
  };

  return (
    <ConfirmModal
      confirmDisabled={typed === ''}
      confirmLabel="授权并安装"
      description="这台机器还没给签名私钥办过钥匙串授权。输一次登录密码就交给后端办好，之后不用再输，系统也不再弹窗。"
      loading={loading}
      onCancel={onCancel}
      onConfirm={() => onConfirm(typed, picked)}
      opened={opened}
      title={title}
      trapFocus={false}
    >
      {notice === null ? null : (
        /* 这次为什么要密码：点下去被后端拒回来时带的那句话（钥匙串锁了、授权失效） */
        <Box mt="sm">
          <Text c="dimmed" size="sm">
            {notice}
          </Text>
        </Box>
      )}
      {targets.length === 0 ? null : (
        /* 与设置面板里的字段同一档形态（小标题在上、分段控件在下），不另造一种标签样式 */
        <Box mt="sm">
          <FreePanelField label="安装到" wide>
            <SegmentedControl
              data={targets.map(({ id, label }) => ({ label, value: id }))}
              fullWidth
              onChange={(value) => setPickedState({ opened, value })}
              size="xs"
              value={picked}
            />
          </FreePanelField>
        </Box>
      )}
      <Box mt="sm">
        <FreeInput
          ariaLabel="登录钥匙串密码"
          inputRef={inputRef}
          onChange={setTyped}
          onKeyDown={handleKeyDown}
          placeholder="登录密码，回车即授权"
          type="password"
          value={typed}
          width="100%"
        />
      </Box>
      {error === null ? null : (
        <Alert color="red" mt="sm" title="没有授权" variant="light">
          <Text className={styles.errorText} size="sm">
            {error}
          </Text>
        </Alert>
      )}
    </ConfirmModal>
  );
};

export default SigningAuthModal;
