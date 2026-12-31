  const match = /var login_info\s*=\s*tryParseJSON\('([^']+)'\)/.exec(html);
  const unsupported = new PanelError(409, '未识别到 TUF-BE6500 的新版登录页，请检查路由器地址或使用浏览器登录。');
  if (!match || !/var based_modelid\s*=\s*['"]TUF-BE6500['"]/.test(html) ||
      !/action=["']\/?login_v2\.cgi["']/.test(html) || !html.includes('get_Nonce.cgi')) throw unsupported;
