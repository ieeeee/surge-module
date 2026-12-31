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
