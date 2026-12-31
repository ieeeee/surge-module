import { parseSchedule } from './schedule.mjs';
import { PRODUCT_ID } from './model.mjs';

export function privateRouter(host) {
  if (!/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)) return false;
  const bytes = host.split('.');
  return bytes.length === 4 && bytes.every(b => /^(0|[1-9]\d{0,2})$/.test(b) && Number(b) <= 255);
}
export const routes = {
  state: '/ParentalControl.asp',
  clients: '/appGet.cgi?hook=get_clientlist()%3Bget_clientlist_from_json_database()',
  apply: '/start_apply.htm'
};

export function normalizeMac(input) {
  const raw = String(input).trim().toUpperCase();
  return /^[A-F\d]{12}$/.test(raw) ? raw.match(/../g).join(':') : raw.replace(/-/g, ':');
}

export function validate(model) {
  const { enabled, devices, product, firmware } = model;
  if (product !== PRODUCT_ID || !/^\d+(?:\.\d+){2,4}$/.test(firmware)) throw Error('路由器型号或固件不匹配，已停止操作');
  if (typeof enabled !== 'boolean' || !Array.isArray(devices)) throw Error('时间计划数据不完整');
  if (devices.length > 64) throw Error('最多添加 64 台设备');
  const seen = new Set();
  let count = 0;
  for (const { mac, name, mode, raw } of devices) {
    if (typeof mac !== 'string' || !/^[\dA-F][02468ACE](:[\dA-F]{2}){5}$/.test(mac) || mac === '00:00:00:00:00:00') throw Error('请输入有效的单播 MAC 地址');
    if (seen.has(mac)) throw Error('这个 MAC 地址已在列表中');
    seen.add(mac);
    if (typeof name !== 'string' || /[<>\x00-\x1F\x7F]|&#6[02]/.test(name)) throw Error('设备名称含有不支持的字符');
    if (!['0', '1', '2'].includes(mode)) throw Error('设备模式无效');
    count += parseSchedule(raw).periods.length;
  }
  if (count > 256) throw Error('所有设备合计最多 256 个时段');
  return model;
}

// Read the JS literals, never evaluate firmware JS. Its unterminated &#62
// entities consume following digits in an HTML parser, corrupting mode values.
export function parseRouter(html) {
  if (!html.includes('name="MULTIFILTER_ALL"')) {
    if (/Main_Login|login_authorization|login_username|login\.cgi|login_error/i.test(html)) throw Error('需要登录路由器，请登录后刷新');
    throw Error('未读到时间安排，请检查路由器连接及登录状态');
  }
  const required = re => {
    const match = re.exec(html);
    if (!match) throw Error('无法完整识别路由器设置，已停止操作');
    return match[1];
  };
  const field = name => required(new RegExp('name="' + name + '" value="([^"]*)"'));
  const literal = key => required(new RegExp("var MULTIFILTER_" + key + " = '([^']*)'\\.replace")).replace(/&#62/g, '>').replace(/&#60/g, '<');
  const all = field('MULTIFILTER_ALL');
  if (!/^[01]$/.test(all) || field('action_script') !== 'restart_firewall' || field('current_page') !== 'ParentalControl.asp') throw Error('路由器表单版本不匹配');
  const blockAll = required(/radio_block_all['"]\)\.iphoneSwitch\(['"]([01])['"]/);
  const macs = literal('MAC').toUpperCase();
  const modes = literal('ENABLE');
  const schedules = literal('MACFILTER_DAYTIME_V2');
  const names = decodeURIComponent(required(/var MULTIFILTER_DEVICENAME = decodeURIComponent\('([^']*)'\)/)).replace(/&#62/g, '>');
  const columns = [macs, names, modes, schedules].map(s => s.split('>'));
  if (columns.some(c => c.length !== columns[0].length) || (!macs && (names || modes || schedules))) throw Error('路由器的设备和时间条目数量不一致，已停止操作');
  const devices = !macs ? [] : columns[0].map((mac, i) => ({ mac, name: columns[1][i], mode: columns[2][i], raw: columns[3][i] }));
  return validate({ product: field('productid'), firmware: field('firmver'), enabled: all === '1', blockAll: blockAll === '1', devices });
}

export function buildForm(data) {
  const { product, firmware, enabled, devices } = validate(data);
  const column = k => devices.map(d => d[k]).join('>');
  const fields = {
    productid: product, current_page: 'ParentalControl.asp', next_page: '', modified: '0',
    action_wait: '5', action_mode: 'apply', action_script: 'restart_firewall', firmver: firmware,
    MULTIFILTER_ALL: enabled ? '1' : '0', MULTIFILTER_ENABLE: column('mode'),
    MULTIFILTER_MAC: column('mac'), MULTIFILTER_DEVICENAME: column('name'),
    MULTIFILTER_MACFILTER_DAYTIME_V2: column('raw'), system_time: '', PC_mac: ''
  };
  const encode = s => encodeURIComponent(s).replace(/%20/g, '+');
  return Object.entries(fields).map(([key, val]) => key + '=' + encode(val)).join('&');
}

export function listClients(data) {
  const clients = new Map();
  for (const group of [data.get_clientlist_from_json_database, data.get_clientlist]) {
    for (const key of group?.maclist || []) {
      const c = group[key];
      if (!c) continue;
      const mac = normalizeMac(c.mac || key);
      if (String(c.isGateway) === '1') { clients.delete(mac); continue; }
      const name = String(c.nickName || c.name || clients.get(mac)?.name || mac);
      clients.set(mac, { mac, name, ip: c.ip || '', online: String(c.isOnline ?? c.online) === '1' });
    }
  }
  return [...clients.values()].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, 'zh'));
}

export async function commitChange(current, next, readState, send, wait) {
  const same = (a, b) => buildForm(a) === buildForm(b) && a.blockAll === b.blockAll;
  if (same(current, next)) return current;
  const latest = await readState();
  if (!same(current, latest)) throw Error('路由器设置已被修改。本次没有提交，请刷新后重试');
  // The firewall may interrupt the POST response. Never retry a write.
  try { await send(next); } catch { /* only a subsequent read can confirm the change */ }
  for (const delay of [1300, 1800, 2500, 3000]) {
    await wait(delay);
    let now;
    try { now = await readState(); } catch { continue; }
    if (same(next, now)) return now;
    if (!same(current, now)) break;
  }
  throw Error('尚未确认保存结果，请刷新核对后再操作');
}
