// Surge-only code. The browser bundle does not contain the router credentials or login flow.
function digestLogin(bytes) {
  // Surge WebView has crypto.getRandomValues but does not always expose crypto.subtle.
  const module = { exports: {} };
  __DIGEST_LIBRARY__
  return module.exports.sha256(bytes);
}

function randomText(length) {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let value = '';
  while (value.length < length) {
    const bytes = new Uint8Array(48);
    globalThis.crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte < 248) value += alphabet[byte % 62];
      if (value.length === length) break;
    }
  }
  return value;
}

function adminSettings(user, password) {
  const decode = value => value.startsWith('url:') ? decodeURIComponent(value.slice(4)) : value;
  const username = decode(user);
  const secret = decode(password);
  // Match Main_Login.asp's one-byte input. Reject unsupported characters before authenticating.
  if (!username || !secret || /[:\s]/.test(username) || /[^\x20-\x7e\xa0-\xff]/.test(username + secret)) throw Error();
  return { username, secret };
}

function sessionCookie(fields) {
  const entries = Array.isArray(fields) ? fields : Object.entries(fields || {}).map(([field, value]) => ({ field, value }));
  for (const { field, value } of entries) {
    if (String(field).toLowerCase() !== 'set-cookie') continue;
    const m = /(?:^|,\s*)asus_token=([A-Za-z0-9_~.+/=\-]{8,512})(?:;|,|$)/i.exec(String(value).trim());
    if (m) return m[1];
  }
  return '';
}

class PanelError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function checkLoginPage(html) {
  const match = /var login_info\s*=\s*tryParseJSON\('([^']+)'\)/.exec(html);
  const unsupported = new PanelError(409, '未识别到 TUF-BE6500 的新版登录页，请检查路由器地址或使用浏览器登录。');
  if (!match || !/var based_modelid\s*=\s*['"]TUF-BE6500['"]/.test(html) ||
      !/action=["']\/?login_v2\.cgi["']/.test(html) || !html.includes('get_Nonce.cgi')) throw unsupported;
  let info;
  try { info = JSON.parse(match[1]); } catch { throw unsupported; }
  const status = Number(info?.error_status);
  if (!Number.isInteger(Number(info?.error_num)) || !Number.isFinite(status)) throw unsupported;
  if ([7, 11].includes(status) || Number(info.last_time_lock_warning) > 0 || Number(info.lock_time) > 0) {
    throw new PanelError(423, '路由器已锁定或提示登录风险。请在路由器原页处理。');
  }
  if (Number(info.error_num) >= 2 || ![0, 1, 2, 3].includes(status)) {
    throw new PanelError(409, '路由器要求验证或已有其他登录，请先到原页处理。');
  }
}

function routerRequest(origin, path, { token, body, json, login } = {}) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
    Referer: origin + (login ? '/Main_Login.asp' : routes.state)
  };
  const options = {
    url: origin + path, headers, timeout: 6, policy: 'DIRECT',
    'auto-redirect': false, 'auto-cookie': false, 'full-header-mode': true
  };
  if (token) headers.Cookie = 'asus_token=' + token;
  if (body !== undefined) {
    options.body = body;
    headers.Origin = origin;
    headers['Content-Type'] = json ? 'application/json' : 'application/x-www-form-urlencoded';
  }
  return new Promise((resolve, reject) => {
    $httpClient[body === undefined ? 'get' : 'post'](options, (err, res, text) => {
      if (err || !res) return reject(new PanelError(502, '路由器无响应，请检查局域网连接。'));
      resolve({ status: Number(res.status), headers: res.headers, text: text || '' });
    });
  });
}

async function loginOnce(origin, account) {
  const page = await routerRequest(origin, '/Main_Login.asp', { login: true });
  if (page.status !== 200) throw new PanelError(409, '无法读取登录页，请检查路由器原页。');
  checkLoginPage(page.text);
  const id = randomText(10);
  const cnonce = randomText(32);
  const challenge = await routerRequest(origin, '/get_Nonce.cgi', { login: true, json: true, body: JSON.stringify({ id }) });
  let nonce;
  try { nonce = JSON.parse(challenge.text).nonce; } catch { /* rejected below */ }
  if (challenge.status !== 200 || typeof nonce !== 'string' || !/^[\x21-\x7e]{1,512}$/.test(nonce)) {
    throw new PanelError(502, '无法获取路由器登录验证信息。');
  }
  const input = [account.username, nonce, account.secret, cnonce].join(':');
  const authorization = digestLogin(Uint8Array.from(input, c => c.charCodeAt(0)));
  const fields = {
    group_id: '', action_mode: '', action_script: '', action_wait: '5',
    current_page: 'Main_Login.asp', next_page: 'ParentalControl.asp',
    login_authorization: authorization, id, cnonce, login_captcha: ''
  };
  const body = Object.entries(fields).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  const res = await routerRequest(origin, '/login_v2.cgi', { login: true, body });
  const token = sessionCookie(res.headers);
  if (!token || ![200, 301, 302, 303].includes(res.status)) {
    throw new PanelError(401, '管理员登录未成功。请检查模块账号、密码或原页验证提示，不会自动重试。');
  }
  return token;
}

// One session per router. A fresh page has no handle and cannot reuse another tab's session.
// Only an explicit unlock can start a login. Reads, writes and verification never log in.
async function adminRequest({ origin, router, account, action, handle, form }) {
  const storage = 'tuf-parents.v2.' + router;
  const read = () => {
    try { return JSON.parse($persistentStore.read(storage)) || {}; } catch { return {}; }
  };
  const write = record => {
    if (!$persistentStore.write(JSON.stringify(record), storage)) throw new PanelError(503, '无法保存临时会话，请使用浏览器登录。');
  };
  let session = read();
  if (action === 'unlock') {
    if (session.waitUntil > Date.now()) throw new PanelError(429, '登录进行中或刚刚失败，请稍后再试。');
    write({ waitUntil: Date.now() + 30000 });
    try {
      const token = await loginOnce(origin, account);
      session = { token, handle: randomText(32), expires: Date.now() + 600000 };
      write(session);
    } catch (error) {
      write({ waitUntil: Date.now() + 60000 });
      throw error;
    }
  } else {
    if (session.expires <= Date.now()) { write({}); session = {}; }
    if (!session.token || !session.handle || session.handle !== handle) {
      throw new PanelError(401, '管理员会话已失效，请重新解锁。');
    }
    if (action === 'lock') { write({}); return {}; }
  }
  const route = action === 'unlock' ? 'state' : action;
  const result = await routerRequest(origin, routes[route], { token: session.token, body: form });
  if ([301, 302, 303, 401, 403].includes(result.status) ||
      (!result.text.includes('name="MULTIFILTER_ALL"') && /Main_Login\.asp|login_authorization/.test(result.text))) {
    if (read().handle === session.handle) write({});
    throw new PanelError(401, '路由器没有接受当前会话，请重新解锁或检查原页。');
  }
  if (route === 'apply') return {};
  if (result.status !== 200) throw new PanelError(502, '读取路由器设置失败。');
  // Only release the fields used by the editor, never upstream HTML or response headers.
  if (route === 'clients') return { clients: listClients(JSON.parse(result.text)) };
  return { state: parseRouter(result.text), handle: session.handle };
}
