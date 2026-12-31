import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { pageFor } from '../../shared/asus-parents/fixtures.mjs';

const script = new Script(readFileSync(new URL('../xd4-parents.js', import.meta.url), 'utf8'));
const router = '192.168.58.1';
const origin = 'http://' + router;
const key = 'private-test-only';
const user = 'synthetic-fixture';
const password = 'sample!+/|,=:?%';
const token = 'fixture-session-xd4';
const settings = pageFor({
  productid: 'XD4PRO', firmver: '3.0.0.4', MULTIFILTER_ALL: '0', MULTIFILTER_MAC: '02:00:00:00:00:33',
  MULTIFILTER_DEVICENAME: '模拟设备', MULTIFILTER_ENABLE: '2', MULTIFILTER_MACFILTER_DAYTIME_V2: 'W17F21300630'
});
function loginPage(flags = {}) {
  const status = { error_num: 0, lock_time: -12, error_status: 0, ...flags };
  return `<div class="prod_madelName">灵耀AX魔方Pro</div>
    <form action="login.cgi"></form>
    var login_info = tryParseJSON('${JSON.stringify(status)}');
    document.form.login_authorization.value = btoa(...);`;
}

function fixture({ login = loginPage(), reject = false } = {}) {
  const calls = [];
  const storage = new Map([['tuf-parents.v2.' + router, 'must-not-change']]);
  function send(options, cb) {
    const path = options.url.slice(origin.length);
    calls.push({ ...options, path });
    if (path === '/Main_Login.asp') return cb(null, { status: 200 }, login);
    if (path === '/login.cgi') return cb(null, {
      status: 302, headers: reject ? {} : [{ field: 'Set-Cookie', value: 'asus_token=' + token + '; HttpOnly; Path=/' }]
    }, '');
    if (path === '/ParentalControl.asp') return cb(null, { status: 200 }, settings);
    cb('unexpected request');
  }
  const call = (action, handle, access = key) => new Promise(resolve => {
    const page = !action;
    script.runInNewContext({
      btoa, crypto: webcrypto,
      $argument: [router, 'browser', key, user, 'url:' + encodeURIComponent(password)].join('|'),
      $request: {
        method: page ? 'GET' : 'POST', url: origin + '/xd4/' + (page ? '' : 'api'),
        headers: { Origin: origin, 'Content-Type': 'application/json', 'X-XD4-Panel': access },
        body: JSON.stringify({ action, handle })
      },
      $persistentStore: {
        read: k => storage.get(k),
        write: (v, k) => !!storage.set(k, v)
      },
      $httpClient: { get: send, post: send },
      $done: ({ response }) => resolve(response)
    });
  });
  return { call, calls, storage };
}

test('面板不包含管理员凭据，网页脚本的内容安全策略与实际内容一致', async () => {
  const { call, calls } = fixture();
  const { body, headers } = await call();
  assert.match(body, /data-auth="admin"/);
  const code = body.split('<script>')[1].split('</script>')[0];
  const hash = createHash('sha256').update(code).digest('base64');
  assert.ok(headers['Content-Security-Policy'].includes('sha256-' + hash));
  for (const value of [key, user, password, token, 'login_v2.cgi', 'get_Nonce.cgi']) assert.ok(!body.includes(value));
  assert.equal((await call('unlock', '', 'wrong')).status, 403);
  assert.equal((await call('state')).status, 401);
  assert.equal(calls.length, 0);
});

test('XD4PRO 使用原生表单，正确编码特殊字符，锁定后不重复使用临时会话', async () => {
  const { call, calls, storage } = fixture();
  const result = await call('unlock');
  assert.equal(result.status, 200);
  const { state, handle } = JSON.parse(result.body);
  assert.equal(state.product, 'XD4PRO');
  assert.equal(state.enabled, false);
  assert.equal(state.devices[0].mode, '2');
  assert.deepEqual(calls.map(r => r.path), ['/Main_Login.asp', '/login.cgi', '/ParentalControl.asp']);
  const login = calls[1];
  const form = Object.fromEntries(new URLSearchParams(login.body));
  const authorization = Buffer.from(user + ':' + password, 'latin1').toString('base64');
  assert.deepEqual(form, {
    group_id: '', action_mode: '', action_script: '', action_wait: '5', current_page: 'Main_Login.asp',
    next_page: 'ParentalControl.asp', login_authorization: authorization, login_captcha: ''
  });
  assert.equal(login.headers.Origin, origin);
  assert.equal(login.headers.Referer, origin + '/Main_Login.asp');
  assert.equal(calls[2].headers.Cookie, 'asus_token=' + token);
  for (const r of calls) {
    assert.equal(Object.hasOwn(r, 'policy'), false);
    assert.equal(Object.hasOwn(r, 'policy-descriptor'), false);
    assert.equal(r['auto-redirect'], false);
    assert.equal(r['auto-cookie'], false);
  }
  for (const secret of [token, user, password, authorization]) assert.ok(!result.body.includes(secret));
  assert.equal((await call('state', handle)).status, 200);
  assert.equal((await call('lock', handle)).status, 200);
  assert.equal((await call('state', handle)).status, 401);
  assert.equal(storage.get('tuf-parents.v2.' + router), 'must-not-change');
  assert.ok(!JSON.stringify([...storage.values()]).includes(token));
  assert.equal(calls.filter(r => r.path === '/login.cgi').length, 1);
});

test('识别到错误机型、V2 页面、锁定或验证码时不发起登录', async () => {
  for (const login of [loginPage().replace('灵耀AX魔方Pro', 'TUF-BE6500'),
    loginPage().replace('login.cgi', 'login_v2.cgi'), loginPage({ error_num: 2 }),
    loginPage({ error_status: 7 }), loginPage({ last_time_lock_warning: 1 })]) {
    const { call, calls } = fixture({ login });
    assert.ok([409, 423].includes((await call('unlock')).status));
    assert.deepEqual(calls.map(r => r.path), ['/Main_Login.asp']);
  }
});

test('管理员登录失败后进入冷却期，刷新不会重试', async () => {
  const { call, calls } = fixture({ reject: true });
  assert.equal((await call('unlock')).status, 401);
  assert.equal((await call('unlock')).status, 429);
  assert.equal((await call('state')).status, 401);
  assert.equal(calls.length, 2);
});
