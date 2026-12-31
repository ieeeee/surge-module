// Surge JavaScriptCore. No credential is embedded in the returned page.
(function serve() {
  const request = $request;
  const args = typeof $argument === 'string' ? $argument : '';
  const [router, value, key] = args.split('|');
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
  if (token && !/^[a-zA-Z0-9_-]{12,128}$/.test(key || '')) return respond(400, '请在模块参数中设置独立的 panel_key，使用 12 至 128 位字母、数字、下划线或短横线');
  const root = ORIGIN + '/tuf/';
  if (request.method === 'GET' && (url === 'http://tuf.surge/' || url === ORIGIN + '/tuf')) {
    return respond(302, '', { Location: root });
  }
  if (!url.startsWith(root)) return $done({});
  if (url === root && request.method === 'GET') {
    const html = __HTML__;
    return respond(200, html.replace('__AUTH__', token ? 'module' : 'browser'), { 'Content-Type': 'text/html; charset=utf-8' });
  }
  // The optional session is valid only for this exact host and these three operations.
  if (url !== root + 'api' || !token) return respond(404, 'Not found');
  if (request.method !== 'POST' || headers.origin !== ORIGIN || headers['x-tuf-panel'] !== key ||
      !/^application\/json(?:;|$)/i.test(headers['content-type'] || '')) return respond(403, 'Forbidden');
  if (!/^[A-Za-z0-9_~.+/=\-]{8,512}$/.test(token)) return respond(400, '会话参数格式有误，请只填写 asus_token 的值');
  try {
    const { action, data } = JSON.parse(request.body);
    if (!['state', 'clients', 'apply'].includes(action)) return respond(400, '无效操作');
    const options = {
      url: ORIGIN + routes[action], timeout: 10, policy: 'DIRECT',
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
