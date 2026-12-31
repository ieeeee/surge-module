import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { panel, serve, host, shared, model } from '../dev/fixtures.mjs';
import { buildForm } from '../../shared/asus-parents/router.mjs';

const api = {
  args: shared, method: 'POST', url: panel + 'api',
  headers: { Origin: 'http://' + host, 'X-Tuf-Panel': shared.split('|')[2], 'Content-Type': 'application/json' },
  body: '{"action":"state"}'
};

test('入口跳转限定在指定路由器，脚本哈希与页面匹配', () => {
  const url = 'http://tuf.surge/';
  assert.equal(serve({ url }).response.headers.Location, panel);
  assert.equal(serve({ url, args: 'example.org|browser|off' }).response.status, 400);
  const { response, sent } = serve();
  assert.equal(sent, undefined);
  assert.match(response.body, /data-auth="browser"/);
  const js = response.body.split('<script>')[1].split('</script>')[0];
  const digest = createHash('sha256').update(js).digest('base64');
  assert.ok(response.headers['Content-Security-Policy'].includes('sha256-' + digest));
  assert.equal(response.headers['X-Frame-Options'], 'DENY');
  assert.equal(response.headers['Cache-Control'], 'no-store');
});

test('模块会话与面板访问码不进入页面，默认没有代发接口', () => {
  const html = serve({ args: shared }).response.body;
  assert.match(html, /data-auth="module"/);
  for (const value of shared.split('|').slice(1)) assert.ok(!html.includes(value));
  assert.equal(serve({ ...api, args: undefined }).response.status, 404);
  assert.equal(serve({ ...api, args: host + '|example-test-session|invalid' }).response.status, 400);
  for (const headers of [{}, { ...api.headers, Origin: 'https://example.org' }, { ...api.headers, 'X-Tuf-Panel': 'wrong' }]) {
    assert.equal(serve({ ...api, headers }).response.status, 403);
  }
  assert.equal(serve({ ...api, body: '{"action":"unknown"}' }).response.status, 400);
});

test('仅代发固定读取与经过校验的表单，不跟随跳转', () => {
  const { sent } = serve(api);
  assert.equal(sent.url, 'http://' + host + '/ParentalControl.asp');
  assert.equal(sent['auto-redirect'], false);
  assert.equal(sent['auto-cookie'], false);
  assert.equal(Object.hasOwn(sent, 'policy'), false);
  assert.equal(Object.hasOwn(sent, 'policy-descriptor'), false);
  assert.equal(sent.headers.Cookie, 'asus_token=' + shared.split('|')[1]);
  const submit = data => serve({ ...api, body: JSON.stringify({ action: 'apply', data }) });
  const apply = submit({ ...model, action_script: 'invalid' });
  assert.equal(apply.sent.body, buildForm(model));
  assert.equal(apply.sent.url, 'http://' + host + '/start_apply.htm');
  assert.equal(submit({}).sent, undefined);
});

test('发布版指向模块自有脚本且能匹配两个 HTTP 入口', () => {
  const file = readFileSync(new URL('../TUF-Parents.sgmodule', import.meta.url), 'utf8');
  assert.ok(file.includes('script-path=https://raw.githubusercontent.com/ieeeee/surge-module/main/tuf-parents/tuf-parents.js?v='));
  const pattern = new RegExp(file.replaceAll('{{{router}}}',host).match(/pattern=([^,]+)/)[1]);
  assert.ok(pattern.test(panel) && pattern.test('http://tuf.surge/') && pattern.test(panel+'api'));
  assert.ok(!pattern.test('http://' + host + '/ParentalControl.asp'));
});
