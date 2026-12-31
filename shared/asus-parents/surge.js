// Surge WebView. No credential is embedded in the returned page.
(function serve() {
  const request = $request;
  const args = typeof $argument === 'string' ? $argument : '';
  const [router, value, configuredKey = '', adminUser = '', ...passwordParts] = args.split('|');
  const key = configuredKey === 'off' ? '' : configuredKey;
  const user = adminUser === 'off' ? '' : adminUser;
  const rawPassword = passwordParts.join('|');
  const password = rawPassword === 'off' ? '' : rawPassword;
  const admin = !!(user || password);
  const ORIGIN = 'http://' + router;
  const token = value === 'browser' ? '' : value;
  const url = request.url.replace(/:80\//, '/').split('?')[0];
  const headers = {};
  for (const key of Object.keys(request.headers)) headers[key.toLowerCase()] = request.headers[key];
  const common = {
    'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'sha256-__HASH__'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  };
  function respond(status, body, extra = {}) {
    $done({ response: { status, headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, common, extra), body } });
  }
  if (!privateRouter(router)) return respond(400, '请在 Surge 模块中填写路由器的内网 IPv4 地址');
  if (key && !/^[a-zA-Z0-9_-]{12,128}$/.test(key)) return respond(400, 'panel_key 请使用 12 至 128 位字母、数字、下划线或短横线，或设为 off 关闭面板访问码。');
  let account;
  if (admin) {
    if (token) return respond(400, '使用管理员账号时请将 asus_token 改回 browser。');
    if (!user || !password) return respond(400, '请同时填写 admin_user 和 admin_password。');
    try { account = adminSettings(user, password); }
    catch { return respond(400, '请检查管理员账号和密码的字符及编码。'); }
    if (account.secret === key) return respond(400, '面板访问码不能与路由器密码相同。');
  }
  const root = ORIGIN + '/__SLUG__/';
  if (request.method === 'GET' && (url === 'http://__SLUG__.surge/' || url === ORIGIN + '/__SLUG__')) {
    return respond(302, '', { Location: root });
  }
  if (!url.startsWith(root)) return $done({});
  if (url === root && request.method === 'GET') {
    const html = __HTML__;
    const page = html.replace('__AUTH__', admin ? 'admin' : token ? 'module' : 'browser')
      .replace('__PANEL_KEY__', key ? 'required' : 'off');
    return respond(200, page, { 'Content-Type': 'text/html; charset=utf-8' });
  }
  if (url !== root + 'api' || !(token || admin || key)) return respond(404, 'Not found');
  // Without a key the header is only a same-origin panel marker, not a credential.
  if (request.method !== 'POST' || headers.origin !== ORIGIN || headers['x-__SLUG__-panel'] !== (key || '1') ||
      !/^application\/json(?:;|$)/i.test(headers['content-type'] || '')) return respond(403, 'Forbidden');
  try {
    const { action, data, handle } = JSON.parse(request.body);
    if (!token && !admin) {
      // Browser sessions keep their own router cookies. Only verify the panel code here.
      return action === 'verify' ? respond(200, 'verified') : respond(404, 'Not found');
    }
    if (admin) {
      if (!['unlock', 'lock', 'state', 'clients', 'apply'].includes(action)) return respond(400, '无效操作');
      const form = action === 'apply' ? buildForm(data) : undefined;
      const json = { 'Content-Type': 'application/json; charset=utf-8' };
      adminRequest({ origin: ORIGIN, router, account, action, handle, form })
        .then(data => respond(200, JSON.stringify(data), json))
        .catch(error => error instanceof PanelError
          ? respond(error.status, JSON.stringify({ error: error.message }), json)
          : respond(502, JSON.stringify({ error: '无法识别路由器响应，请检查原页或使用浏览器登录。' }), json));
      return;
    }
    if (!/^[A-Za-z0-9_~.+/=\-]{8,512}$/.test(token)) return respond(400, '会话参数格式有误，请只填写 asus_token 的值');
    if (!['state', 'clients', 'apply'].includes(action)) return respond(400, '无效操作');
    const options = {
      url: ORIGIN + routes[action], timeout: 10,
      'auto-redirect': false, 'auto-cookie': false,
      headers: {
        Cookie: 'asus_token=' + token, Referer: ORIGIN + routes.state,
        'User-Agent': headers['user-agent'] || 'Mozilla/5.0'
      }
    };
    if (action === 'apply') {
      options.body = buildForm(data);
      options.headers.Origin = ORIGIN;
      options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
    }
    $httpClient[action === 'apply' ? 'post' : 'get'](options, (err, res, body) => {
      if (err || !res) return respond(502, '路由器无响应');
      if (res.status !== 200) return respond(401, '请更新会话令牌或将 asus_token 改回 browser');
      return respond(200, action === 'apply' ? 'OK' : body);
    });
  } catch { return respond(400, '提交内容无效'); }
})();
