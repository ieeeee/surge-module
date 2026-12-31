import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { pageFor } from '../../shared/asus-parents/fixtures.mjs';

function loadPanel(id, host, product, firmware, header) {
  const dir = new URL(`../../${id}-parents/`, import.meta.url);
  const read = file => readFileSync(new URL(file, dir), 'utf8');
  const manifest = read(`${id.toUpperCase()}-Parents.sgmodule`);
  const token = `mock-${id}-session`, key = `mock-${id}-panel-key`;
  const params = { router: host, asus_token: token, panel_key: key, admin_user: 'off', admin_password: 'off' };
  const config = manifest.replace(/\{\{\{(\w+)\}\}\}/g, (_, name) => params[name]);
  const pattern = new RegExp(config.match(/pattern=([^,]+)/)[1]);
  const argument = config.match(/argument="([^"]+)"/)[1];
  const filename = `${id}-parents.js`;
  const script = new Script(read(filename) + '\n;({ parseRouter, buildForm })', { filename });
  const origin = 'http://' + host;
  return {
    id, product, firmware, header, manifest, pattern, argument, script, origin, token, key,
    entry: `http://${id}.surge/`, root: `${origin}/${id}/`
  };
}

const xd4 = loadPanel('xd4', '192.168.71.1', 'XD4PRO', '3.0.0.4', 'X-XD4-Panel');
const tuf = loadPanel('tuf', '192.168.82.1', 'TUF-BE6500', '3.0.0.6', 'X-Tuf-Panel');

// 两台路由器管理同一批虚构设备。独立列出固件字段，避免用被测函数生成预期值。
function fields(panel) {
  return {
    productid: panel.product, current_page: 'ParentalControl.asp', next_page: '', modified: '0',
    action_wait: '5', action_mode: 'apply', action_script: 'restart_firewall', firmver: panel.firmware,
    MULTIFILTER_ALL: '1', MULTIFILTER_ENABLE: '1>0>2',
    MULTIFILTER_MAC: '02:00:00:00:00:01>02:00:00:00:00:02>02:00:00:00:00:03',
    MULTIFILTER_DEVICENAME: '客厅电视>平板 A+B & C>备用机',
    MULTIFILTER_MACFILTER_DAYTIME_V2: 'W13E21000700<W14122000800>M17F09002100>W07F08001700',
    system_time: '', PC_mac: ''
  };
}

function serve(panel, url, payload, header = panel.header) {
  const calls = [];
  const record = method => (options, callback) => {
    calls.push({ method, ...options });
    callback(null, { status: 200 }, method === 'GET' ? pageFor(fields(panel)) : 'OK');
  };
  let result;
  const router = panel.script.runInNewContext({
    $argument: panel.argument,
    $request: {
      url, method: payload ? 'POST' : 'GET', body: JSON.stringify(payload),
      headers: payload ? { Origin: panel.origin, [header]: panel.key, 'Content-Type': 'application/json' } : {}
    },
    $httpClient: { get: record('GET'), post: record('POST') },
    $done(value) { result = value; }
  });
  assert.ok(result, '脚本应调用 $done');
  return { ...router, response: result.response, calls };
}

for (const [panel, other] of [[xd4, tuf], [tuf, xd4]]) {
  const { product, firmware, origin, root, entry, pattern } = panel;
  const api = root + 'api';

  test(`${product} 的清单和脚本只接管自己的入口、面板及接口`, () => {
    const version = panel.manifest.match(/^#!version=(.+)$/m)[1];
    assert.ok(panel.manifest.includes(`/${panel.id}-parents/${panel.id}-parents.js?v=${version},`));
    assert.doesNotMatch(panel.manifest, /,\s*DIRECT\b/i);
    for (const url of [entry, root, api]) assert.ok(pattern.test(url), url);
    const redirect = serve(panel, entry);
    assert.equal(redirect.response.status, 302);
    assert.equal(redirect.response.headers.Location, root);
    assert.deepEqual(redirect.calls, []);
    const page = serve(panel, root);
    assert.equal(page.response.status, 200);
    assert.ok(page.response.body.includes(`/${panel.id}/api`));
    assert.ok(page.response.body.toLowerCase().includes(panel.header.toLowerCase()));
    assert.deepEqual(page.calls, []);

    for (const url of [other.entry, other.root, other.root + 'api', origin + '/' + other.id + '/',
      origin + '/' + other.id + '/api', other.origin + '/' + panel.id + '/api',
      origin + '/ParentalControl.asp', origin + '/start_apply.htm']) {
      assert.equal(pattern.test(url), false, url);
      const ignored = serve(panel, url, url.endsWith('/api') ? { action: 'state' } : undefined);
      assert.equal(ignored.response, undefined, url);
      assert.deepEqual(ignored.calls, [], url);
    }
    const wrongHeader = serve(panel, api, { action: 'state' }, other.header);
    assert.equal(wrongHeader.response.status, 403);
    assert.deepEqual(wrongHeader.calls, []);
  });

  test(`${product} 的令牌请求按 Surge 分流，不接受调用方传入的策略`, () => {
    const state = serve(panel, root).parseRouter(pageFor(fields(panel)));
    for (const action of ['state', 'clients', 'apply']) {
      const { calls } = serve(panel, api, {
        action, data: state, policy: 'DIRECT', 'policy-descriptor': 'DIRECT'
      });
      assert.equal(calls.length, 1);
      assert.equal(Object.hasOwn(calls[0], 'policy'), false);
      assert.equal(Object.hasOwn(calls[0], 'policy-descriptor'), false);
    }
  });

  test(`${product} 拒绝解析和提交 ${other.product}，仅替换型号也不能写入`, () => {
    const { parseRouter, buildForm } = serve(panel, root);
    const own = parseRouter(pageFor(fields(panel)));
    for (const firmver of [other.firmware, firmware]) {
      const foreign = { ...fields(other), firmver };
      assert.throws(() => parseRouter(pageFor(foreign)), /型号/);
      const data = { ...own, product: other.product, firmware: firmver };
      assert.throws(() => buildForm(data), /型号/);
      const rejected = serve(panel, api, { action: 'apply', data });
      assert.equal(rejected.response.status, 400);
      assert.deepEqual(rejected.calls, []);
    }
  });

  test(`${product} 只向指定地址写入同一 MAC 的新模式，保留禁用和封锁设备的时段`, () => {
    const { response, calls, parseRouter, buildForm } = serve(panel, api, { action: 'state' });
    assert.equal(response.status, 200);
    assert.deepEqual(calls.map(c => [c.method, c.url]), [['GET', origin + '/ParentalControl.asp']]);
    assert.equal(calls[0].headers.Cookie, 'asus_token=' + panel.token);
    const state = parseRouter(response.body);
    assert.deepEqual(structuredClone(state), {
      product, firmware, enabled: true, blockAll: false,
      devices: [
        { mac: '02:00:00:00:00:01', name: '客厅电视', mode: '1', raw: 'W13E21000700<W14122000800' },
        { mac: '02:00:00:00:00:02', name: '平板 A+B & C', mode: '0', raw: 'M17F09002100' },
        { mac: '02:00:00:00:00:03', name: '备用机', mode: '2', raw: 'W07F08001700' }
      ]
    });
    const paused = buildForm({ ...state, enabled: false });
    assert.deepEqual(Object.fromEntries(new URLSearchParams(paused)), { ...fields(panel), MULTIFILTER_ALL: '0' });

    const data = structuredClone(state);
    data.devices[0].mode = panel === xd4 ? '2' : '0';
    const body = buildForm(data);
    const params = new URLSearchParams(body);
    const expected = { ...fields(panel), MULTIFILTER_ENABLE: panel === xd4 ? '2>0>2' : '0>0>2' };
    assert.equal(params.size, Object.keys(expected).length);
    assert.deepEqual(Object.fromEntries(params), expected);
    const saved = serve(panel, api, { action: 'apply', data });
    assert.equal(saved.response.status, 200);
    assert.deepEqual(saved.calls.map(c => [c.method, c.url]), [['POST', origin + '/start_apply.htm']]);
    const [post] = saved.calls;
    assert.equal(post.headers.Cookie, 'asus_token=' + panel.token);
    assert.equal(post.headers.Origin, origin);
    assert.equal(post['auto-redirect'], false);
    assert.equal(post.body, body);
    const readback = parseRouter(pageFor(Object.fromEntries(new URLSearchParams(post.body))));
    assert.deepEqual(structuredClone(readback), data);
  });
}
