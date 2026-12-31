import test from 'node:test';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { pageFor } from './fixtures.mjs';

const host = '192.168.51.1';
const origin = 'http://' + host;
const goodKey = 'fixture-key-1234';
const token = 'example-fixture-session';

// Exercise both the HTML returned by Surge and the JS it runs in the page.
// Only the DOM nodes used for initial loading, refresh and locking are needed.
function fixture(slug, auth, key, failLogin = false) {
  const file = new URL(`../../${slug}-parents/${slug}-parents.js`, import.meta.url);
  const script = new Script(readFileSync(file, 'utf8'));
  const admin = auth === 'admin', tuf = slug === 'tuf';
  const params = [host, auth === 'module' ? token : 'browser', key,
    admin ? 'test-user' : 'off', admin ? 'test-password' : 'off'].join('|');
  const api = '/' + slug + '/api';
  const calls = [], store = new Map();
  const state = pageFor({
    productid: tuf ? 'TUF-BE6500' : 'XD4PRO', firmver: tuf ? '3.0.0.6' : '3.0.0.4',
    MULTIFILTER_ALL: '1', MULTIFILTER_ENABLE: '', MULTIFILTER_MAC: '',
    MULTIFILTER_DEVICENAME: '', MULTIFILTER_MACFILTER_DAYTIME_V2: ''
  });
  function router({ url }, callback) {
    const path = new URL(url).pathname;
    calls.push(path);
    if (path === '/Main_Login.asp') {
      const login = tuf ? `var based_modelid = 'TUF-BE6500'; fetch('get_Nonce.cgi');<form action="login_v2.cgi">` :
        `<div class="prod_madelName">灵耀AX魔方Pro</div><form action="login.cgi">document.form.login_authorization.value = btoa(...);`;
      return callback(null, { status: 200 }, `var login_info = tryParseJSON('{"error_num":0,"error_status":0}');${login}`);
    }
    if (path === '/get_Nonce.cgi') return callback(null, { status: 200 }, '{"nonce":"offline-only"}');
    if (path === '/login.cgi' || path === '/login_v2.cgi') {
      return callback(null, { status: 302, headers: failLogin ? {} : { 'Set-Cookie': 'asus_token=' + token } }, '');
    }
    callback(null, { status: 200 }, path === '/ParentalControl.asp' ? state : '{}');
  }
  function surge(path, options = {}, source = origin) {
    return new Promise(resolve => script.runInNewContext({
      $argument: params, btoa, crypto: webcrypto,
      $request: { url: origin + path, method: options.method || 'GET', body: options.body,
        headers: { Origin: source, ...options.headers } },
      $httpClient: { get: router, post: router },
      $persistentStore: { read: k => store.get(k), write: (v, k) => !!store.set(k, v) },
      $done: ({ response }) => resolve(response)
    }));
  }
  const nodes = Object.fromEntries(['app','key','unlock','edit','out','brand','refresh','toast','retry'].map(id => ['#' + id, {}]));
  nodes['#edit'].replaceChildren = () => {};
  const root = nodes['#app'];
  async function load() {
    const { body, status } = await surge('/' + slug + '/');
    assert.equal(status, 200);
    assert.ok(!body.includes(goodKey));
    const dataset = { auth: body.match(/data-auth="(\w+)"/)[1], panelKey: body.match(/data-panel-key="(\w+)"/)[1] };
    assert.equal(dataset.auth, auth);
    assert.equal(dataset.panelKey, key === goodKey ? 'required' : 'off');
    const app = new Script(body.split('<script>')[1].split('</script>')[0]);
    await app.runInNewContext({
      document: { documentElement: { dataset }, body: { classList: { toggle() {} } },
        querySelector: id => id === '#unlock' && !root.innerHTML?.includes('id="unlock"') ? null : nodes[id] },
      window: { addEventListener() {} }, location: { hostname: host },
      AbortController, setTimeout() {}, clearTimeout() {},
      async fetch(path, options) {
        if (path === api) {
          const res = await surge(path, options);
          return new Response(res.body, { status: res.status });
        }
        assert.equal(auth, 'browser');
        assert.equal(options.credentials, 'same-origin');
        assert.equal(options.headers, undefined);
        return new Promise(resolve => router({ url: origin + path }, (_, __, body) => resolve(new Response(body))));
      }
    });
  }
  return { load, calls, root, nodes, surge, api };
}

for (const slug of ['tuf', 'xd4']) {
  for (const mode of ['browser', 'module', 'admin']) {
    test(`${slug} / ${mode}：off 或空值不显示访问码，刷新复用会话`, async () => {
      for (const key of ['off', '']) {
        const { load, root, nodes, calls } = fixture(slug, mode, key);
        await load();
        assert.match(root.innerHTML, /id="master"/);
        assert.doesNotMatch(root.innerHTML, /id="(?:key|lock|unlock)"/);
        await nodes['#refresh'].onclick();
        assert.equal(calls.filter(p => p === '/ParentalControl.asp').length, 2);
        assert.equal(calls.filter(p => p === '/Main_Login.asp').length, mode === 'admin' ? 1 : 0);
      }
    });
    test(`${slug} / ${mode}：配置访问码时先验证，错码不接触路由器，锁定后重新验证`, async () => {
      const { load, root, nodes, calls } = fixture(slug, mode, goodKey);
      await load();
      assert.match(root.innerHTML, /id="key"/);
      nodes['#key'].value = 'wrong-access-code';
      await nodes['#unlock'].onclick();
      assert.match(nodes['#toast'].textContent, /访问码不正确/);
      assert.deepEqual(calls, []);
      nodes['#key'].value = goodKey;
      await nodes['#unlock'].onclick();
      assert.match(root.innerHTML, /id="lock"/);
      assert.ok(calls.includes('/ParentalControl.asp'));
      await root.onclick({ target: { closest: () => ({ id: 'lock' }) } });
      assert.match(root.innerHTML, /id="key"/);
      assert.doesNotMatch(root.innerHTML, /id="master"/);
    });
  }
  test(`${slug}：免码模式仍校验来源、请求头和请求方法`, async () => {
    const { surge, api, calls } = fixture(slug, 'module', 'off');
    const headers = { 'Content-Type': 'application/json', ['x-' + slug + '-panel']: '1' };
    const opts = { method: 'POST', headers, body: '{"action":"state"}' };
    assert.equal((await surge(api, opts, 'http://example.org')).status, 403);
    assert.equal((await surge(api, { ...opts, method: 'GET' })).status, 403);
    assert.equal((await surge(api, { ...opts, headers: { 'Content-Type': 'application/json' } })).status, 403);
    assert.deepEqual(calls, []);
  });
  test(`${slug}：管理员免码登录失败后不循环重试，遵守冷却期`, async () => {
    const { load, root, nodes, calls } = fixture(slug, 'admin', 'off', true);
    await load();
    assert.match(root.innerHTML, /登录未成功/);
    assert.doesNotMatch(root.innerHTML, /面板访问码|返回解锁/);
    await nodes['#retry'].onclick();
    assert.equal(calls.filter(p => p === '/Main_Login.asp').length, 1);
  });
}
