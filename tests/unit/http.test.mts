import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { HttpError, fetchJson, fetchResponse } from '../../src/utils/http.ts';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

/** 顶掉 fetch，记下调用参数，回一个准备好的响应 */
function stubFetch(
  response: Response,
): { calls: Array<{ init?: RequestInit; url: string }> } {
  const calls: Array<{ init?: RequestInit; url: string }> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ init, url: String(input) });

    return response;
  }) as typeof fetch;

  return { calls };
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    status,
  });

describe('fetchResponse', () => {
  it('2xx 原样返回响应，不读 body', async () => {
    stubFetch(jsonResponse({ ok: true }));

    const response = await fetchResponse('/api/x', { failureMessage: '请求失败' });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
  });

  it('非 2xx 抛 HttpError：状态、回包 message 与 code 都带出来', async () => {
    stubFetch(jsonResponse({ code: 'INVALID_TOKEN', message: '会话已失效' }, 403));

    await assert.rejects(
      fetchResponse('/api/x', { failureMessage: '请求失败' }),
      (error: unknown) => {
        assert.ok(error instanceof HttpError);
        assert.equal(error.status, 403);
        assert.equal(error.code, 'INVALID_TOKEN');
        assert.equal(error.message, '会话已失效');

        return true;
      },
    );
  });

  it('回包没有 message 时用兜底文案 + 状态码', async () => {
    stubFetch(new Response('', { status: 502 }));

    await assert.rejects(
      fetchResponse('/api/x', { failureMessage: '读取目录失败' }),
      /读取目录失败（HTTP 502）/u,
    );
  });

  it('allowNotFound 时 404 不抛错', async () => {
    stubFetch(jsonResponse({ message: '不存在' }, 404));

    const response = await fetchResponse('/api/x', {
      allowNotFound: true,
      failureMessage: '读取失败',
    });

    assert.equal(response.status, 404);
  });

  it('有 body 时按 JSON 发：序列化并补 Content-Type', async () => {
    const { calls } = stubFetch(jsonResponse({ ok: true }));

    await fetchResponse('/api/x', {
      body: { dir: '/tmp' },
      failureMessage: '操作失败',
      method: 'POST',
    });

    const [call] = calls;

    assert.equal(call?.init?.method, 'POST');
    assert.equal(call?.init?.body, JSON.stringify({ dir: '/tmp' }));
    assert.equal(
      new Headers(call?.init?.headers).get('Content-Type'),
      'application/json',
    );
  });
});

describe('fetchJson', () => {
  it('按 parse 收窄回包', async () => {
    stubFetch(jsonResponse({ items: ['a'] }));

    const items = await fetchJson<string[]>('/api/x', {
      failureMessage: '读取失败',
      parse: (payload) =>
        typeof payload === 'object' &&
        payload !== null &&
        'items' in payload &&
        Array.isArray(payload.items)
          ? (payload.items as string[])
          : null,
      payloadLabel: '列表数据',
    });

    assert.deepEqual(items, ['a']);
  });

  it('parse 认不出形状时给「格式不符合预期」', async () => {
    stubFetch(jsonResponse({ items: 'not-array' }));

    await assert.rejects(
      fetchJson('/api/x', {
        failureMessage: '读取失败',
        parse: () => null,
        payloadLabel: '列表数据',
      }),
      /^Error: 列表数据格式不符合预期$/u,
    );
  });

  it('回包不是 JSON 时给「不是有效的 JSON」', async () => {
    stubFetch(new Response('<html>404</html>', { status: 200 }));

    await assert.rejects(
      fetchJson('/api/x', {
        failureMessage: '读取失败',
        parse: () => null,
        payloadLabel: '笔记数据',
      }),
      /^Error: 笔记数据不是有效的 JSON$/u,
    );
  });
});