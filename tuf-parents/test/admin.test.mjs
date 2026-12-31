import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { serve, model, host, panel, pageFor } from '../dev/fixtures.mjs';
import { buildForm, routes } from '../../shared/asus-parents/router.mjs';

const src = new Script(readFileSync(new URL('../tuf-parents.js', import.meta.url), 'utf8'));
const key = 'fixture-panel-1234';
const user = 'fixture-user';
const password = 'fixture%,|=: pwd+secret';
const args = [host, 'browser', key, user, password].join('|');
const token = 'only-a-test-session';
const html = pageFor(Object.fromEntries(new URLSearchParams(buildForm(model))));
const nonce = 'offline-login-challenge';

function mockRouter({ info = {}, reject = false, stale = false, challenge = nonce, page, params = args } = {}) {
  const store = new Map();
  const requests = [];
  function send(options, cb) {
    const path = options.url.slice(('http://' + host).length);
    requests.push({ path, options });
    let fields = {};
    let status = 200;
    let body = '';
    if (path === '/Main_Login.asp') {
      const flags = { lock_time: -1, error_status: 0, error_num: 0, ...info };
      body = page ?? `var login_info = tryParseJSON('${JSON.stringify(flags)}');
        var based_modelid = 'TUF-BE6500'; fetch('get_Nonce.cgi')
        <form method="post" name="form" action="login_v2.cgi">`;
    } else if (path === '/get_Nonce.cgi') {
      body = JSON.stringify({ nonce: challenge });
    } else if (path === '/login_v2.cgi') {
      status = 302;
      if (!reject) fields = [{ field: 'Set-Cookie', value: 'other=value' }, { field: 'set-cookie', value: 'asus_token=' + token + '; HttpOnly; Path=/' }];
      body = 'ignored-login-response';
    } else if (path === routes.state) body = stale ? 'Main_Login.asp' : html + '<!-- private-note -->';
    else if (path === routes.clients) body = '{"get_clientlist":{"maclist":[]}}';
    else if (path === routes.apply) body = 'ok';
    else status = 404;
    cb(null, { status, headers: fields }, body);
  }
  function call(action, { handle, data, access = key } = {}) {
    return new Promise(resolve => {
      src.runInNewContext({
        crypto: webcrypto,
        $argument: params,
        $request: { url: panel + 'api', method: 'POST', body: JSON.stringify({ action, handle, data }),
          headers: { Origin: 'http://' + host, 'X-Tuf-Panel': access, 'Content-Type': 'application/json' } },
        $httpClient: { get: send, post: send },
        $persistentStore: {
          read(k) { return store.get(k); },
          write(s, k) { store.set(k, s); return true; }
        },
        $done({ response }) {
          const { status, headers, body } = response;
          resolve({ status, value: headers['Content-Type'].includes('json') ? JSON.parse(body) : body });
        }
      });
    });
  }
  return { call, requests, store };
}

test('浏览器与旧参数兼容，管理员模式不暴露账号、密码和访问码', () => {
  for (const suffix of ['|browser|off', '|browser|off|off|off']) {
    assert.match(serve({ args: host + suffix }).response.body, /data-auth="browser"/);
  }
  const { response } = serve({ args });
  assert.match(response.body, /data-auth="admin"/);
  for (const secret of [key, user, password, 'get_Nonce.cgi', 'login_v2.cgi']) assert.ok(!response.body.includes(secret));
  for (const bad of [
    [host, 'browser', 'short', user, password], [host, 'browser', key, user, 'off'],
    [host, 'browser', key, '', password], [host, 'browser', key, user, key],
    [host, 'browser', key, user, 'url:%XX'], [host, token, key, user, password]
  ]) {
    const result = serve({ args: bad.join('|') });
    assert.equal(result.response.status, 400);
    assert.equal(result.sent, undefined);
    assert.ok(!result.response.body.includes(password));
  }
});

test('需验证访问码和主动解锁，禁止随意代发和未登录写入', async () => {
  const { call, requests } = mockRouter();
  assert.equal((await call('unlock', { access: 'wrong' })).status, 403);
  assert.equal((await call('login')).status, 400);
  assert.equal((await call('state')).status, 401);
  assert.equal((await call('apply', { data: model })).status, 401);
  assert.equal(requests.length, 0);
});

test('V2 表单符合原生格式，临时会话只用于约定接口，锁定后失效', async () => {
  const { call, requests, store } = mockRouter();
  const response = await call('unlock');
  assert.equal(response.status, 200);
  assert.deepEqual(response.value.state, model);
  assert.deepEqual(requests.map(r => r.path), ['/Main_Login.asp', '/get_Nonce.cgi', '/login_v2.cgi', routes.state]);
  const { handle } = response.value;
  assert.ok(handle && handle !== token);
  const challenge = JSON.parse(requests[1].options.body);
  const login = Object.fromEntries(new URLSearchParams(requests[2].options.body));
  assert.equal(login.id, challenge.id);
  assert.match(login.id, /^[A-Za-z0-9]{10}$/);
  assert.match(login.cnonce, /^[A-Za-z0-9]{32}$/);
  assert.equal(login.login_authorization, createHash('sha256').update([user, nonce, password, login.cnonce].join(':'), 'latin1').digest('hex'));
  assert.equal(login.login_captcha, '');
  assert.equal(login.next_page, 'ParentalControl.asp');
  assert.equal((await call('state', { handle: 'wrong-handle' })).status, 401);
  assert.deepEqual((await call('clients', { handle })).value.clients, []);
  assert.equal((await call('apply', { handle, data: model })).status, 200);
  assert.equal(requests.at(-1).options.body, buildForm(model));
  assert.equal(requests.filter(r => r.path === '/login_v2.cgi').length, 1);
  for (const { options } of requests) {
    assert.equal(Object.hasOwn(options, 'policy'), false);
    assert.equal(Object.hasOwn(options, 'policy-descriptor'), false);
    assert.equal(options['auto-redirect'], false);
    assert.equal(options['auto-cookie'], false);
    assert.ok(options.url.startsWith('http://' + host + '/'));
    assert.ok(!JSON.stringify(options).includes(password));
    assert.ok(!JSON.stringify(options).includes(user));
  }
  for (const r of requests.slice(3)) assert.equal(r.options.headers.Cookie, 'asus_token=' + token);
  for (const secret of [password, user, key, token, 'private-note', login.login_authorization]) {
    assert.ok(!JSON.stringify(response).includes(secret));
  }
  assert.ok(!JSON.stringify([...store.values()]).includes(password));
  assert.equal((await call('lock', { handle })).status, 200);
  assert.ok(!JSON.stringify([...store.values()]).includes(token));
  assert.equal((await call('state', { handle })).status, 401);
});

test('验证码、风险提示、锁定、其他登录或错误机型都会在发送登录请求之前停止', async () => {
  for (const mock of [{ info: { error_num: 2 } }, { info: { error_status: 7 } }, { info: { error_status: 9 } },
    { info: { last_time_lock_warning: 1 } }, { info: { lock_time: 90 } }, { page: 'unsupported router' }]) {
    const { call, requests } = mockRouter(mock);
    assert.ok([409, 423].includes((await call('unlock')).status));
    assert.deepEqual(requests.map(r => r.path), ['/Main_Login.asp']);
  }
  const { call, requests } = mockRouter({ challenge: '' });
  assert.equal((await call('unlock')).status, 502);
  assert.equal(requests.length, 2);
});

test('并发解锁与错误密码最多尝试一次，刷新、核对、保存不触发重试', async () => {
  const { call, requests } = mockRouter({ reject: true });
  const results = await Promise.all([call('unlock'), call('unlock')]);
  assert.deepEqual(results.map(r => r.status), [401, 429]);
  assert.equal((await call('unlock')).status, 429);
  for (const action of ['state', 'clients', 'apply']) assert.equal((await call(action, { data: model })).status, 401);
  assert.equal(requests.filter(r => r.path === '/login_v2.cgi').length, 1);
});

test('兼容特殊字符参数编码，路由器拒绝会话后不重复登录', async () => {
  const params = [host, 'browser', key, user, 'url:' + encodeURIComponent(password)].join('|');
  const { call, requests, store } = mockRouter({ params, stale: true });
  assert.equal((await call('unlock')).status, 401);
  assert.equal(requests.length, 4);
  assert.ok(!JSON.stringify([...store.values()]).includes(token));
  const login = Object.fromEntries(new URLSearchParams(requests[2].options.body));
  assert.equal(login.login_authorization, createHash('sha256').update([user, nonce, password, login.cnonce].join(':'), 'latin1').digest('hex'));
});

test('本地管理员会话过期后不再向路由器发送请求，立即清理缓存', async () => {
  const { call, requests, store } = mockRouter();
  const { handle } = (await call('unlock')).value;
  const [[storage, raw]] = store;
  const session = JSON.parse(raw);
  assert.ok(session.expires > Date.now() && session.expires <= Date.now() + 600000);
  store.set(storage, JSON.stringify({ ...session, expires: Date.now() - 1 }));
  assert.equal((await call('state', { handle })).status, 401);
  assert.equal(requests.length, 4);
  assert.ok(!store.get(storage).includes(token));
});
