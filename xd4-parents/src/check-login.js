  const match = /var login_info\s*=\s*tryParseJSON\('([^']+)'\)/.exec(html);
  const unsupported = new PanelError(409, '未识别到灵耀 AX 魔方 Pro 的登录页，请检查路由器地址或使用浏览器登录。');
  const model = /class=["']prod_madelName["']>\s*(?:灵耀\s*AX\s*魔方\s*Pro|XD4PRO)\s*<\/div>/i.test(html);
  if (!match || !model || !/action=["']\/?login\.cgi["']/.test(html) ||
      !/login_authorization\.value\s*=\s*btoa\(/.test(html) || /login_v2\.cgi|get_Nonce\.cgi/.test(html)) throw unsupported;
