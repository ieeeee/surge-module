// The XD4PRO uses ASUSWRT's original HTML login form. Verify its identity
// and risk flags before submitting anything. Never fall back from V2.
async function loginOnce(origin, account) {
  const page = await routerRequest(origin, '/Main_Login.asp', { login: true });
  if (page.status !== 200) throw new PanelError(409, '无法读取登录页，请检查路由器原页。');
  checkLoginPage(page.text);
  const fields = {
    group_id: '', action_mode: '', action_script: '', action_wait: '5',
    current_page: 'Main_Login.asp', next_page: 'ParentalControl.asp',
    login_authorization: btoa(account.username + ':' + account.secret), login_captcha: ''
  };
  const body = Object.entries(fields).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  const res = await routerRequest(origin, '/login.cgi', { login: true, body });
  const token = sessionCookie(res.headers);
  if (!token || ![200, 301, 302, 303].includes(res.status)) {
    throw new PanelError(401, '管理员登录未成功。请检查模块账号、密码或原页验证提示，不会自动重试。');
  }
  return token;
}
