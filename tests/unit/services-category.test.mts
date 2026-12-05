import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  classifyRuntimeRow,
  classifyService,
  isOwnService,
  matchesFilter,
  runtimeRowVisible,
  summarizeCategories,
} from '../../src/pages/Services/utils/category.ts';
import type { RuntimeRowView } from '../../src/pages/Services/types.ts';

/** 造一条最小运行时条目：tone 与自启标记可覆盖 */
const runtimeRow = (
  over: Partial<RuntimeRowView> = {},
): RuntimeRowView => ({
  key: 'host',
  name: '页面宿主',
  status: { label: '运行中', tone: 'ok' },
  description: '',
  ports: [{ label: '4173' }],
  autoStart: true,
  checks: [],
  ...over,
});

describe('服务页归类口径', () => {
  it('登记服务按运行态、编译 / 部署失败、自启标记归类', () => {
    assert.deepEqual(
      classifyService({
        running: true,
        autoStart: true,
        build: 'ok',
        deployOutcome: null,
        canStop: true,
      }),
      { running: true, failed: false, autoStart: true },
    );

    assert.deepEqual(
      classifyService({
        running: false,
        autoStart: false,
        build: 'fail',
        deployOutcome: 'failed',
        canStop: true,
      }),
      { running: false, failed: true, autoStart: false },
    );
  });

  it('不可停止的登记服务判为本站自身，可停止的归外部登记服务', () => {
    assert.equal(isOwnService({ canStop: false }), true);
    assert.equal(isOwnService({ canStop: true }), false);
  });

  it('运行时条目跟随行上的自启标记，不再被一刀切 false', () => {
    const auto = classifyRuntimeRow(runtimeRow());
    assert.equal(auto.autoStart, true);
    assert.equal(auto.running, true);

    const manual = classifyRuntimeRow(
      runtimeRow({ autoStart: false, status: { label: '已停止', tone: 'muted' } }),
    );
    assert.equal(manual.autoStart, false);
    assert.equal(manual.running, false);
  });

  it('开机自启筛选只保留自启条目，计数一并纳入运行时条目', () => {
    const categories = [
      classifyService({ running: true, autoStart: true, build: 'ok', deployOutcome: null, canStop: true }),
      classifyRuntimeRow(runtimeRow()),
      classifyService({ running: true, autoStart: false, build: 'ok', deployOutcome: null, canStop: true }),
    ];

    const summary = summarizeCategories(categories);
    assert.equal(summary.autoStart, 2);

    const autoOnly = categories.filter((c) => matchesFilter(c, 'autoStart'));
    assert.equal(autoOnly.length, 2);
  });

  it('运行时条目在「登记服务」筛选下隐藏，兜底不可用条目除外', () => {
    const row = runtimeRow();
    assert.equal(runtimeRowVisible(row, 'autoStart'), true);
    assert.equal(runtimeRowVisible(row, 'registered'), false);

    const fallback = runtimeRow({ status: { label: '不可用', tone: 'muted' } });
    assert.equal(runtimeRowVisible(fallback, 'registered'), true);
  });
});
