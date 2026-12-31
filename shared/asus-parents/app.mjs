import { parseRouter, routes, buildForm, commitChange, listClients, normalizeMac, validate } from './router.mjs';
import { parseSchedule, encodeSchedule, dayLabel } from './schedule.mjs';

let panelKey = '';
let sessionHandle = '';
const adminMode = document.documentElement.dataset.auth === 'admin';
const viaSurge = adminMode || document.documentElement.dataset.auth === 'module';
const needsKey = document.documentElement.dataset.panelKey === 'required';
async function request(action, data) {
  const panelRequest = viaSurge || action === 'verify';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), action === 'unlock' ? 29000 : 12500);
  try {
    const options = { signal: controller.signal, cache: 'no-store', redirect: 'error', credentials: 'same-origin' };
    if (panelRequest) {
      Object.assign(options, { credentials: 'omit', method: 'POST', headers: { 'Content-Type': 'application/json', 'X-__HEADER__-Panel': needsKey ? panelKey : '1' }, body: JSON.stringify({ action, data, handle: sessionHandle }) });
    } else if (action === 'apply') {
      Object.assign(options, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: buildForm(data) });
    }
    const res = await fetch(panelRequest ? '/__SLUG__/api' : routes[action], options);
    if (panelRequest && res.status === 403) {
      if (needsKey) panelKey = '';
      throw Error(needsKey ? '面板访问码不正确，请检查 panel_key。' : '面板请求被拒绝，请重新打开面板。');
    }
    if (action === 'verify') {
      if (!res.ok || await res.text() !== 'verified') throw Error('面板验证失败，请检查模块参数。');
      return;
    }
    if (adminMode) {
      const result = await res.json();
      if (!res.ok) throw Error(result.error || '管理员会话不可用，请检查模块参数。');
      return result;
    }
    if (!res.ok) throw Error(viaSurge ? '请检查会话令牌和路由器连接' : '无法访问路由器，请检查登录状态');
    return await res.text();
  } catch (error) {
    if (error.name === 'AbortError' || error instanceof TypeError) throw Error('路由器连接失败，请检查网络与登录状态');
    throw error;
  } finally { clearTimeout(timer); }
}

async function readState() {
  const result = await request('state');
  return adminMode ? validate(result.state) : parseRouter(result);
}
async function readClients() {
  const result = await request('clients');
  return adminMode ? result.clients : listClients(JSON.parse(result));
}
const root = document.querySelector('#app');

const $ = selector => document.querySelector(selector);
const editor = $('#edit');
const escapeHTML = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paths = {
  shield: 'M12 2 3.8 5v6C4 17 8 20 12 22c4-2 8-5 8.2-11V5z M8.5 12l2.2 2.2L16 9',
  refresh: 'M20 11a8 8 0 1 0-2.4 6.7M20 4v7h-7',
  out: 'M8 16 19 5 M8 5h11v11',
  clock: 'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 7v5l3 2',
  add: 'M12 5v14M5 12h14',
  edit: 'm4 16 12-12q1.5-1.5 3 0l1 1q1.5 1.5 0 3L8 20l-5 1zM14 6l4 4',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2zM11 18h2M10 5h4',
  tv: 'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2zM8 21h8',
  tablet: 'M5 2h14q2 0 2 2v16q0 2-2 2H5q-2 0-2-2V4q0-2 2-2zM11 19h2',
  devices: 'M9 17H3V4h16v3M6 20h3M14 10h6q1 0 1 1v9q0 1-1 1h-6q-1 0-1-1v-9q0-1 1-1M17 18h.01',
  close: 'M6 6l12 12M18 6 6 18',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
};
function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
$('#brand').innerHTML = icon('shield', 22);
$('#out').innerHTML = icon('out', 16);
$('#refresh').innerHTML = icon('refresh', 19);
let state, busy = false, clients = [], clientsLoaded = false, toastTimer;
const modeNames = ['关闭', '时间', '封锁'];
function toast(text, persistent = false) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  el.textContent = text;
  el.hidden = !text;
  if (!persistent) toastTimer = setTimeout(() => el.hidden = true, 3000);
}
function lock(active) {
  busy = active;
  root.inert = active;
  editor.inert = active;
  if (editor.open) $('#save').textContent = active ? '正在核对…' : '保存并应用';
  $('#refresh').disabled = active;
  document.body.classList.toggle('busy', active);
}
function modes(mode, label) {
  return `<div class="modes" role="group" aria-label="${escapeHTML(label)}的控制模式">${modeNames.map((name, i) =>
    `<button type="button" data-mode="${i}" aria-pressed="${String(i) === mode}">${name}</button>`).join('')}</div>`;
}
function summary(device) {
  const { type, periods } = parseSchedule(device.raw);
  const active = periods.filter(p => p.active);
  if (device.mode === '2') return '<b class="red">全天封锁</b><small>暂停互联网访问</small>';
  if (device.mode === '0') return '<b>不限制上网</b><small>已保留原有时段</small>';
  if (!active.length) return '<b>没有启用的时段</b><small>点此编辑时间安排</small>';
  const first = active[0];
  return `<b>${first.start}<i>–</i>${first.end < first.start ? '<em>次日</em>' : ''}${first.end}${active.length > 1 ? `<em> +${active.length-1} 段</em>` : ''}</b>
    <small>${dayLabel(first.days)} · ${type === 'W' ? '离线' : '在线'}</small>`;
}
function row(device, index) {
  const { name, mac, mode } = device;
  const title = escapeHTML(name || mac);
  const kind = /tv|电视|投影/i.test(name) ? 'tv' : /pad|平板/i.test(name) ? 'tablet' : /phone|手机|小米|华为|oppo|vivo|android/i.test(name) ? 'phone' : 'devices';
  const client = clients.find(c => c.mac === mac);
  return `<article data-index="${index}">
    <button class="identity" data-edit aria-label="编辑 ${title}"><span class="icon ${kind}">${icon(kind, 24)}${client?.online ? '<span title="在线" class="online"></span>' : ''}</span>
      <span><strong>${title}</strong><small class="mac">${mac}</small></span></button>
    <button class="summary" data-edit aria-label="设置 ${title} 的时间">${summary(device)}</button>
    ${modes(mode, name || mac)}
    <button class="square" data-edit aria-label="修改 ${title}" title="编辑或删除">${icon('edit')}</button>
  </article>`;
}
function render() {
  const { enabled, devices, blockAll, product } = state;
  const count = mode => devices.filter(d => d.mode === mode).length;
  const status = enabled ? `${count('1')} 台按时段管理　·　${count('2')} 台全天封锁` : '计划已暂停，设备和时段均已保留';
  root.innerHTML = `<section class="hero ${enabled ? '' : 'paused'}">
      <div><div class="eyebrow">${icon('clock', 16)}${product} <span> / </span> ${enabled ? '已启用' : '已停用'}</div>
      <h1>时间安排</h1><p>${status}</p></div>
      <button role="switch" class="switch" id="master" aria-checked="${enabled}" aria-label="开启时间计划"></button>
    </section>
    ${blockAll ? '<p class="warning">路由器已启用「阻止所有设备」。该开关独立于时间计划，请到原页处理。</p>' : ''}
    <div class="toolbar"><h2>受控设备 <span>${devices.length}</span></h2>
      <button class="primary" id="add">${icon('add')}添加设备</button></div>
    <section class="rows">${devices.map(row).join('') || '<p class="empty">还没有受控设备，点「添加设备」开始设置。</p>'}</section>
    <footer><span>时间以路由器为准 · 切换模式立即保存</span><span>${adminMode ? '管理员会话' : viaSurge ? '模块会话' : '浏览器会话'} · ${escapeHTML(location.hostname)}
    ${needsKey ? '<button id="lock">锁定面板</button>' : ''}</span></footer>`;
}
function showUnlock() {
  root.innerHTML = '<section class="empty"><h2>解锁家长控制</h2><p>请输入 Surge 模块中设置的面板访问码。</p><input aria-label="面板访问码" id="key" type="password" autocomplete="off" placeholder="面板访问码"><button id="unlock" class="primary">解锁</button></section>';
  $('#unlock').onclick = () => {
    if (busy) return;
    panelKey = $('#key').value.trim();
    if (!/^[a-zA-Z0-9_-]{12,128}$/.test(panelKey)) {
      panelKey = '';
      return toast('请填写模块中设置的 12 至 128 位面板访问码');
    }
    $('#key').value = '';
    return refresh();
  };
  $('#key').onkeydown = e => { if (e.key === 'Enter') $('#unlock').click(); };
}
async function refresh() {
  if (busy) return;
  if (needsKey && !panelKey) return showUnlock();
  lock(true);
  toast('');
  try {
    if (needsKey && !viaSurge) await request('verify');
    if (adminMode && !sessionHandle) {
      if ($('#unlock')) $('#unlock').textContent = '登录中…';
      const result = await request('unlock');
      sessionHandle = result.handle;
      state = validate(result.state);
    } else state = await readState();
    clientsLoaded = false;
    clients = [];
    render();
    const snapshot = state;
    readClients().then(items => {
      if (state !== snapshot) return;
      clientsLoaded = true;
      clients = items;
      render();
      if (editor.open) editor.updateOptions();
    }).catch(() => {});
  } catch (err) {
    state = null;
    sessionHandle = '';
    if (needsKey && !panelKey) {
      showUnlock();
      toast(err.message);
      return;
    }
    if (viaSurge) panelKey = '';
    root.innerHTML = `<section class="empty"><h2>暂时无法读取时间安排</h2><p>${escapeHTML(err.message)}</p>
      <p>${adminMode ? '请检查 Surge 模块中的管理员账号和密码。' : viaSurge ? '检查模块参数，或将 asus_token 改回 browser。' : '请在同一浏览器中登录路由器后返回面板。'}</p>
      <a class="primary" href="/ParentalControl.asp" target="_blank" rel="noopener">登录路由器 ${icon('out')}</a>
      <button id="retry">${needsKey && !panelKey ? '返回解锁' : '重新读取'}</button></section>`;
    $('#retry').onclick = () => refresh();
  } finally { lock(false); }
}
function cloneState() { return JSON.parse(JSON.stringify(state)); }
async function save(next, message) {
  if (busy) return;
  lock(true);
  toast('正在保存并核对…', true);
  try {
    state = await commitChange(state, next, readState, data => request('apply', data), ms => new Promise(resolve => setTimeout(resolve, ms)));
    editor.close();
    render();
    toast(message + (state.enabled || message === '时间计划已停用' ? '' : '，总开关仍已停用'));
  } catch (err) {
    if (editor.open) {
      toast('');
      $('#error').textContent = err.message;
    } else toast(err.message);
  } finally { lock(false); }
}
$('#refresh').onclick = () => refresh();
window.addEventListener('focus', () => {
  if (!viaSurge && $('#retry')) refresh();
});
root.onclick = e => {
  const btn = e.target.closest('button');
  if (!btn || busy || !state) return;
  if (btn.id === 'lock') {
    if (adminMode) request('lock').catch(() => toast('面板已锁定，未确认临时会话是否清除'));
    state = null;
    clients = [];
    panelKey = sessionHandle = '';
    editor.replaceChildren();
    editor.updateOptions = editor.onclick = editor.oninput = null;
    return refresh();
  }
  if (btn.id === 'master') {
    const next = cloneState();
    next.enabled = !state.enabled;
    if (next.enabled && state.devices.some(d => d.mode === '2') && !confirm('启用后，设为「封锁」的设备将无法上网。继续启用？')) return;
    return save(next, next.enabled ? '时间计划已启用' : '时间计划已停用');
  }
  if (btn.id === 'add') return openEditor(-1);
  const index = Number(btn.closest('article')?.dataset.index);
  if (!state.devices[index]) return;
  if (btn.hasAttribute('data-edit')) return openEditor(index);
  const mode = btn.dataset.mode;
  const { name, mac, raw } = state.devices[index];
  if (!mode || mode === state.devices[index].mode) return;
  if (mode === '1' && !parseSchedule(raw).periods.some(p => p.active)) return openEditor(index, mode);
  if (mode === '2' && !confirm(`将「${name || mac}」设为全天封锁？时间计划启用时设备将无法上网。`)) return;
  const next = cloneState();
  next.devices[index].mode = mode;
  save(next, `${name || mac} · 已切换为${modeNames[Number(mode)]}`);
};


function freshPeriod() {
  return { active: true, days: 127, start: '22:00', end: '07:00' };
}
function periodView(p, index) {
  const days = ['一','二','三','四','五','六','日'].map((label, i) => {
    const mask = 1 << ((i + 1) % 7);
    return `<button data-day="${mask}" aria-label="周${label}" aria-pressed="${!!(p.days & mask)}">${label}</button>`;
  });
  const presets = [[127,'每天'],[62,'周一至五'],[65,'周末']].map(([mask, label]) =>
    `<button data-preset="${mask}" aria-pressed="${mask === p.days}">${label}</button>`).join('');
  return `<section class="period" data-period="${index}">
    <div class="line"><label class="inline"><input type="checkbox" data-field="active" ${p.active ? 'checked' : ''}>时段 ${index + 1}</label>
    <button data-remove class="remove" aria-label="移除时段 ${index + 1}">${icon('trash', 17)}</button></div>
    <div class="times">
    <input aria-label="开始时间" type="time" data-field="start" value="${p.start}">
    <span class="overnight">${p.end < p.start ? '次日' : '至'}</span>
    <input aria-label="结束时间" type="time" data-field="end" value="${p.end === '24:00' ? '00:00' : p.end}">
    <button data-allday aria-pressed="${p.start === '00:00' && p.end === '24:00'}">全天</button></div>
    <div class="days">${days.join('')}</div><div class="presets">${presets}</div></section>`;
}
function openEditor(index, override) {
  const adding = index === -1;
  const original = state.devices[index];
  let mode = override || original?.mode || '1';
  const plan = adding ? { type: 'W', periods: [freshPeriod()] } : parseSchedule(original.raw);
  if (override && !plan.periods.length) plan.periods.push(freshPeriod());
  let options = [];
  editor.updateOptions = () => {
    options = clients.filter(c => !state.devices.some((d, i) => i !== index && d.mac === c.mac));
    const tip = clientsLoaded ? '选择设备或在下方手动输入' : '列表暂未就绪，可手动输入';
    $('#pick').innerHTML = '<option value="">' + tip + '</option>' + options.map((c, i) =>
      `<option value="${i}">${c.online ? '在线' : '历史'} · ${escapeHTML(c.name)} · ${escapeHTML(c.ip || c.mac)}</option>`).join('');
  };
  editor.innerHTML = `<div class="line top"><h2 id="edit-title">${adding ? '添加设备' : '编辑设备'}</h2>
    <button data-close class="square" aria-label="关闭编辑">${icon('close', 20)}</button></div>
    <div class="body">
    <label>从路由器选择<select id="pick"></select></label>
    <div class="fields"><label>设备名称<input id="name" maxlength="64" placeholder="自定义名称"></label>
    <label>MAC 地址<input id="mac" autocapitalize="characters" spellcheck="false" maxlength="17" placeholder="AA:BB:CC:DD:EE:FF"></label></div>
    <div class="line"><b>控制模式</b>${modes(mode, '设备')}</div>
    <div id="schedules"><div class="line"><b>时间安排</b><select id="type" aria-label="计划类型"><option value="W">离线计划</option><option value="M">在线计划</option></select></div>
    <p id="hint"></p><div id="periods"></div>
    <button id="more">${icon('add', 16)}添加时段</button></div>
    <p id="disabled-hint"></p>
    </div>
    <div class="bottom"><div id="error" role="alert"></div><div class="line">
    ${adding ? '<span></span>' : `<button class="red" id="delete">${icon('trash', 16)}删除设备</button>`}
    <div><button data-close>取消</button><button class="primary" id="save">保存并应用</button></div></div></div>`;
  editor.updateOptions();
  $('#name').value = original?.name || '';
  $('#mac').value = original?.mac || '';
  $('#type').value = plan.type;
  function showPlan() {
    $('#schedules').hidden = mode !== '1';
    $('#disabled-hint').hidden = mode === '1';
    $('#disabled-hint').textContent = (mode === '2' ? '全天禁止这台设备访问互联网。' : '这台设备不受时间限制。') + '原有时段会保留。';
    $('#hint').textContent = (plan.type === 'W' ? '所选时段禁止上网，其余时间允许。' : '仅在所选时段允许上网。') + '跨日时按开始日重复。';
    $('#periods').innerHTML = plan.periods.map(periodView).join('');
    for (const button of editor.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', button.dataset.mode === mode);
  }
  editor.oninput = e => {
    const el = e.target;
    $('#error').textContent = '';
    if (el.id === 'pick' && el.value === '') {
      $('#mac').value = original?.mac || '';
      $('#name').value = original?.name || '';
    }
    if (el.id === 'pick' && el.value !== '') {
      const item = options[Number(el.value)];
      $('#mac').value = item.mac;
      $('#name').value = item.name;
    }
    if (el.id === 'mac') $('#pick').value = '';
    if (el.id === 'type') { plan.type = el.value; showPlan(); }
    const row = el.closest('[data-period]');
    if (!row) return;
    const p = plan.periods[Number(row.dataset.period)];
    const key = el.dataset.field;
    if (key === 'active') p.active = el.checked;
    if (key === 'start' || key === 'end') {
      p[key] = key === 'end' && el.value === '00:00' ? '24:00' : el.value;
      row.querySelector('.overnight').textContent = p.end < p.start ? '次日' : '至';
      row.querySelector('[data-allday]').setAttribute('aria-pressed', p.start === '00:00' && p.end === '24:00');
    }
  };
  editor.onclick = e => {
    const btn = e.target.closest('button');
    if (busy || !btn) return;
    if (btn.hasAttribute('data-close')) return editor.close();
    $('#error').textContent = '';
    if (btn.id === 'delete') {
      if (!confirm(`从时间安排中删除「${original.name || original.mac}」和它的所有时段？`)) return;
      const next = cloneState();
      next.devices.splice(index, 1);
      return save(next, '已移除设备');
    }
    if (btn.id === 'save') {
      try {
        const name = $('#name').value.trim() || (adding ? '新设备' : original.name);
        const mac = normalizeMac($('#mac').value);
        if (name.length > 64) throw Error('设备名称最多 64 个字符');
        if (mode === '1' && !plan.periods.some(p => p.active)) throw Error('时间模式需至少启用一个时段');
        // The stock UI adds two disabled periods for an unrestricted device.
        const raw = mode === '1' ? encodeSchedule(plan) : original?.raw ?? 'W03E21000700<W04122000800';
        const next = cloneState();
        const item = { name, mac, mode, raw };
        if (adding) next.devices.push(item);
        else next.devices[index] = item;
        validate(next);
        if (mode === '2' && (original?.mode !== '2' || original?.mac !== mac) &&
            !confirm(`将「${name || mac}」设为全天封锁？时间计划启用时设备将无法上网。`)) return;
        return save(next, adding ? '已添加设备' : '设备设置已保存');
      } catch (err) { $('#error').textContent = err.message; }
      return;
    }
    if (btn.dataset.mode) {
      mode = btn.dataset.mode;
      if (mode === '1' && !plan.periods.length) plan.periods.push(freshPeriod());
    }
    if (btn.id === 'more') plan.periods.push(freshPeriod());
    const row = btn.closest('[data-period]');
    if (row) {
      const n = Number(row.dataset.period);
      const p = plan.periods[n];
      if (btn.hasAttribute('data-remove')) plan.periods.splice(n, 1);
      if (btn.dataset.preset) p.days = Number(btn.dataset.preset);
      if (btn.dataset.day) p.days ^= Number(btn.dataset.day);
      if (btn.hasAttribute('data-allday')) { p.start = '00:00'; p.end = '24:00'; }
    }
    showPlan();
    if (btn.id === 'more') $('#periods').lastElementChild.scrollIntoView({ block: 'nearest' });
  };
  editor.oncancel = e => { if (busy) e.preventDefault(); };
  showPlan();
  editor.showModal();
  editor.querySelector('.body').scrollTop = 0;
}
refresh();
