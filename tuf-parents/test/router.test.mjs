import test from 'node:test';
import assert from 'node:assert/strict';
import { buildForm, parseRouter, commitChange, listClients, validate, normalizeMac, privateRouter } from '../../shared/asus-parents/router.mjs';
import { model, pageFor } from '../dev/fixtures.mjs';

const fields = data => Object.fromEntries(new URLSearchParams(buildForm(data)));
const sample = fields(model);
const next = { ...model, enabled: false };
const noWait = async () => {};

test('还原固件未带分号的分隔符、中文及多个时段，不改变顺序', () => {
  const html = pageFor(sample);
  assert.match(html, /1&#620/);
  assert.deepEqual(parseRouter(html), model);
  assert.deepEqual(parseRouter(pageFor(fields({ ...model, devices: [] }))).devices, []);
  const empty = { ...model, devices: [...model.devices, { mac: '02:00:00:00:00:03', name: '', mode: '2', raw: '' }] };
  assert.deepEqual(parseRouter(pageFor(fields(empty))), empty);
});

test('总开关仅改 MULTIFILTER_ALL，永不提交阻止所有设备开关', () => {
  assert.deepEqual(fields(next), { ...sample, MULTIFILTER_ALL: '0' });
  assert.equal(sample.MULTIFILTER_BLOCK_ALL, undefined);
  assert.equal(sample.action_script, 'restart_firewall');
  assert.equal(parseRouter(pageFor(sample).replace("iphoneSwitch('0'", "iphoneSwitch('1'")).blockAll, true);
});

test('不接受登录页面、字段错位、未知模式和设备型号', () => {
  assert.throws(() => parseRouter('location.href="Main_Login.asp"'), /登录/);
  assert.throws(() => parseRouter(pageFor({ ...sample, MULTIFILTER_ENABLE: '1' })), /数量/);
  assert.throws(() => parseRouter(pageFor({ ...sample, MULTIFILTER_ENABLE: '1>9' })), /模式/);
  assert.throws(() => parseRouter(pageFor({ ...sample, productid: 'unknown' })), /型号/);
  assert.throws(() => parseRouter(pageFor(sample).replace('restart_firewall', 'other')), /版本/);
});

test('检查地址、分隔符、重复设备与容量上限', () => {
  const [device] = model.devices;
  assert.equal(normalizeMac('02-aa-00-00-00-ff'), '02:AA:00:00:00:FF');
  assert.equal(normalizeMac('02aa000000ff'), '02:AA:00:00:00:FF');
  for (const mac of ['00:00:00:00:00:00', '01:00:00:00:00:04', 'unknown']) {
    assert.throws(() => validate({ ...model, devices: [{ ...device, mac }] }), /MAC/);
  }
  for (const name of ['A>B', 'A<B', 'A&#62B', 'X\nY']) {
    assert.throws(() => validate({ ...model, devices: [{ ...device, name }] }), /名称/);
  }
  assert.throws(() => validate({ ...model, devices: [device, device] }), /已在/);
  assert.throws(() => validate({ ...model, devices: Array(65).fill(device) }), /64/);
  assert.throws(() => validate({ ...model, devices: [{ ...device, raw: Array(257).fill('W17F08001700').join('<') }] }), /256/);
});

test('仅支持私有 IPv4 地址', () => {
  for (const value of ['192.168.50.1', '172.16.1.1', '10.0.0.1']) assert.equal(privateRouter(value), true);
  for (const value of ['192.168.1.1@host', '172.32.0.1', '10.00.0.1', '10.1.1.256', '127.0.0.1', '10.1.2.1:80']) assert.equal(privateRouter(value), false);
});

test('优先在线设备别名，去重并排除网关', () => {
  const [a, b] = model.devices.map(d => d.mac);
  const result = listClients({
    get_clientlist_from_json_database: { maclist: [a,b], [a]: { name: '历史' }, [b]: {} },
    get_clientlist: { maclist: [a,b], [a]: { name: 'A', nickName: '电脑', isOnline: '1' }, [b]: { isGateway: '1' } }
  });
  assert.deepEqual(result, [{ name: '电脑', mac: a, online: true, ip: '' }]);
});

test('无改动、其他页面先修改或登录过期时不写入', async () => {
  let writes = 0;
  const send = async () => writes++;
  assert.deepEqual(await commitChange(model, model, async () => model, send, noWait), model);
  await assert.rejects(commitChange(model, next, async () => next, send, noWait), /没有提交/);
  await assert.rejects(commitChange(model, next, async () => { throw Error('登录过期'); }, send, noWait), /登录/);
  assert.equal(writes, 0);
});

test('保存断线后按读回结果确认，只写一次', async () => {
  let writes = 0, reads = 0;
  const send = async () => { writes++; throw Error('disconnected'); };
  const read = async () => ++reads <= 2 ? model : next;
  assert.deepEqual(await commitChange(model, next, read, send, noWait), next);
  assert.equal(writes, 1);
  await assert.rejects(commitChange(model, next, async () => model, send, noWait), /尚未确认/);
  assert.equal(writes, 2);
});
