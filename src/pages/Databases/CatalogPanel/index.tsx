/**
 * 左栏目录：选库 + 搜对象 + 按 schema 分段的表 / 视图清单。
 *
 * 只负责「选」，不取表数据；选中的对象由页面交给右侧视图。
 */

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Loader,
  ScrollArea,
  Select,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import {
  IconEye,
  IconStack2,
  IconTable,
  IconTableFilled,
} from '@tabler/icons-react';

import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import GroupHeader from '@/components/panels/GroupHeader';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { cx } from '@/utils/cx';
import { onPageRefresh } from '@/utils/page-refresh';

import { useDbCatalog } from '../hooks/useDbCatalog';
import type {
  DbDatabase,
  DbObject,
  DbObjectKind,
  DbSchema,
  DbTarget,
} from '../types';
import { targetKeyOf } from '../utils';

import styles from './index.scss';

/** 每种对象一个图标：视图和表在清单里得一眼分得开 */
const KIND_ICONS: Record<DbObjectKind, typeof IconTable> = {
  table: IconTable,
  partitioned: IconTableFilled,
  view: IconEye,
  matview: IconStack2,
};

type CatalogPanelProps = {
  /** 实例上的库 */
  databases: DbDatabase[];
  /** 当前库 */
  database: string | null;
  /** 换库 */
  onDatabaseChange: (database: string) => void;
  /** 当前选中的对象 */
  active: DbTarget | null;
  /** 选中对象 */
  onSelect: (target: DbTarget) => void;
};

const CatalogPanel = ({
  active,
  database,
  databases,
  onDatabaseChange,
  onSelect,
}: CatalogPanelProps) => {
  const { error, loading, reload, schemas } = useDbCatalog(database);
  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>();
  const [keyword, setKeyword] = useState('');

  // 页面级刷新（顶栏刷新）也要把目录带上
  useEffect(() => onPageRefresh(reload), [reload]);

  const activeKey = active ? targetKeyOf(active) : '';

  /** 当前库：下拉标签只露用户对象合计，整库口径挂悬停提示 */
  const selected = databases.find((item) => item.name === database);

  /** 搜索时按对象名过滤；命中的 schema 强制展开，收起状态只在无关键词时生效 */
  const visibleSchemas = useMemo(() => {
    const text = keyword.trim().toLowerCase();

    if (!text) {
      return schemas;
    }

    return schemas
      .map((schema) => ({
        ...schema,
        objects: schema.objects.filter((object) =>
          object.name.toLowerCase().includes(text),
        ),
      }))
      .filter((schema) => schema.objects.length > 0);
  }, [keyword, schemas]);

  const searching = keyword.trim().length > 0;
  const totalObjects = schemas.reduce(
    (sum, schema) => sum + schema.objects.length,
    0,
  );

  /** 一段的展开内容：空的 schema 也说一句，不然只有段头会让人以为没读到 */
  const renderGroupBody = (schema: DbSchema, collapsed: boolean) => {
    if (collapsed) {
      return null;
    }

    if (schema.objects.length === 0) {
      return (
        <Text c="dimmed" className={styles.emptyGroup} size="xs">
          还没有对象
        </Text>
      );
    }

    return (
      <div className={styles.objects}>
        {schema.objects.map((object) => renderObject(schema.name, object))}
      </div>
    );
  };

  const renderObject = (schema: string, object: DbObject) => {
    const target: DbTarget = {
      database: database ?? '',
      kind: object.kind,
      name: object.name,
      schema,
    };
    const Icon = KIND_ICONS[object.kind];
    const selected = activeKey === targetKeyOf(target);

    return (
      <UnstyledButton
        className={cx(styles.object, selected && styles.objectActive)}
        key={`${schema}.${object.name}`}
        onClick={() => onSelect(target)}
        title={object.comment ?? object.name}
      >
        <Icon className={styles.kindIcon} size={14} stroke={1.8} />
        <Text className={styles.objectName} size="sm">
          {object.name}
        </Text>
        <Text c="dimmed" size="xs">
          {object.sizePretty}
        </Text>
      </UnstyledButton>
    );
  };

  let listContent: ReactNode;

  if (loading && visibleSchemas.length === 0) {
    listContent = (
      <div className={styles.center}>
        <Loader size="xs" />
      </div>
    );
  } else if (visibleSchemas.length === 0) {
    listContent = (
      <FreeEmpty
        compact
        description={searching ? '换个关键词试试' : '这个库还没有用户对象'}
        icon={searching ? 'searchOff' : 'inbox'}
        message={searching ? '没有匹配的表或视图' : '空的'}
      />
    );
  } else {
    listContent = visibleSchemas.map((schema) => {
      const collapsed = !searching && collapsedGroups.has(schema.name);

      return (
        <section className={styles.group} key={schema.name}>
          <GroupHeader
            collapsed={collapsed}
            count={schema.objects.length}
            label={schema.name}
            onToggle={() => toggleGroup(schema.name)}
          />
          {renderGroupBody(schema, collapsed)}
        </section>
      );
    });
  }

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <Tooltip
          disabled={!selected}
          label={`整库 ${selected?.sizePretty ?? ''}（含系统目录）；用户对象 ${selected?.userPretty ?? ''}`}
          position="bottom-start"
          transitionProps={{ duration: 80 }}
          withArrow
        >
          <Select
            allowDeselect={false}
            aria-label="数据库"
            data={databases.map((item) => ({
              label: `${item.name} · ${item.userPretty}`,
              value: item.name,
            }))}
            onChange={(next) => {
              if (next) {
                onDatabaseChange(next);
              }
            }}
            placeholder="选择数据库"
            size="xs"
            value={database}
          />
        </Tooltip>
        <FreeSearchInput
          ariaLabel="搜表名"
          onChange={setKeyword}
          placeholder="搜表名"
          value={keyword}
        />
      </div>
      {error ? (
        <Alert color="red" title="读取失败" variant="light">
          <Text size="sm">{error}</Text>
        </Alert>
      ) : null}
      <ScrollArea className={styles.list} offsetScrollbars type="hover">
        {listContent}
      </ScrollArea>
      <Text c="dimmed" className={styles.foot} size="xs">
        {`${schemas.length} 个 schema · ${totalObjects} 个对象`}
      </Text>
    </div>
  );
};

export default CatalogPanel;
