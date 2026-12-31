// Sony BRAVIA for Surge. Entry point for an http-request script.
(function () {
  'use strict';
  const page = /*HTML*/'';
  const headers = {
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'sha256-JS_HASH'; style-src 'sha256-CSS_HASH'; connect-src 'self' https://raw.githubusercontent.com/ieeeee/quan/main/Icons/surge_icons.json; img-src https: http: data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff'
  };
  function respond(status, data, html) {
    headers['Content-Type'] = (html ? 'text/html' : 'application/json') + '; charset=utf-8';
    $done({response:{status, headers, body:html ? data : JSON.stringify(data)}});
  }
  const fail = (status, error) => respond(status, {error});
  const match = /^http:\/\/sony-bravia\.surge(?::80)?(\/[^?#]*)/i.exec($request.url);
  const h = {};
  for (const name of Object.keys($request.headers)) h[name.toLowerCase()] = $request.headers[name];
  if (!match || (h.host && !/^sony-bravia\.surge(?::80)?$/i.test(h.host))) return fail(403,'域名错误');
  if (match[1] === '/' && $request.method === 'GET') return respond(200,page,true);
  if (['/notice','/notice/download'].includes(match[1]) && $request.method === 'GET') {
    // The self-contained display page has its own CSP and never receives the TV key.
    headers['Content-Security-Policy']="default-src 'none'; script-src 'sha256-BOARD_HASH'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
    headers['Referrer-Policy']='no-referrer';
    if(match[1]==='/notice/download')headers['Content-Disposition']='attachment; filename="index.html"';
    return respond(200,/*NOTICE*/'',true);
  }
  if (match[1] !== '/api') return fail(404,'未找到该路径');
  if ($request.method !== 'POST') return fail(405,'仅支持 POST');
  if (h.origin !== 'http://sony-bravia.surge' || h['x-bravia'] !== '1' ||
      !/^application\/json(?:;|$)/i.test(h['content-type'] || '')) return fail(403,'请从本机控制页操作');

  let req;
  try { req = JSON.parse($request.body); } catch (_) { return fail(400,'请求格式错误'); }
  if (!req || typeof req.ip !== 'string' || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(req.ip) ||
      req.ip.split('.').length !== 4 || !req.ip.split('.').every(x => /^(0|[1-9]\d{0,2})$/.test(x) && +x <= 255))
    return fail(400,'请填写正确的局域网 IPv4 地址');
  if (typeof req.psk !== 'string' || !/^[\x21-\x7e]{1,128}$/.test(req.psk))
    return fail(400,'预共享密钥须为 1 至 128 个可见英文字符、数字或符号');
  const {action, value} = req;
  if (value !== null && typeof value === 'object') return fail(400,'不支持此参数类型');
  const operations = {
    power: ['system','getPowerStatus'],
    model: ['system','getInterfaceInformation'],
    audio: ['audio','getVolumeInformation'],
    current: ['avContent','getPlayingContentInfo'],
    inputs: ['avContent','getCurrentExternalInputsStatus'],
    apps: ['appControl','getApplicationList'],
    keyboard: ['appControl','getApplicationStatusList'],
    setText: ['appControl','setTextForm',value],
    keys: ['system','getRemoteControllerInfo'],
    setPower: ['system','setPowerStatus',{status:value}],
    setMute: ['audio','setAudioMute',{status:value}],
    setVolume: ['audio','setAudioVolume',{target:'speaker', volume:String(value)}],
    input: ['avContent','setPlayContent',{uri:value}],
    launch: ['appControl','setActiveApp',{uri:value}],
    openUrl: ['appControl','setActiveApp',{}],
    key: ['IRCC']
  };
  if (typeof action !== 'string' || !Object.prototype.hasOwnProperty.call(operations,action))
    return fail(400,'未知操作');
  if (['setPower','setMute'].includes(action) && typeof value !== 'boolean') return fail(400,'需要开关值');
  if (action === 'setVolume' && !(Number.isInteger(value) && value >= 0 && value <= 100))
    return fail(400,'音量须为 0 至 100 的整数');
  if (action === 'setText' && (typeof value !== 'string' || !value.trim() ||
      value.length > 1024 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)))
    return fail(400,'请填写有效文本，最多 1024 个字符');
  if (['launch','input'].includes(action) && (typeof value !== 'string' ||
      !/^[^\x00-\x1f\x7f]{1,2048}$/.test(value) || (action === 'input' && !/^extInputs?:/.test(value))))
    return fail(400,'无效的电视资源');
  const [service,method,params] = operations[action];
  if (action === 'openUrl') {
    // JSC has no browser URL parser. Accept HTTP(S) with a host and no user info.
    const url = typeof value === 'string' && value.length <= 4096 &&
      !/[\s\\\x00-\x1f\x7f]/.test(value) &&
      /^https?:\/\/(?:\[[0-9a-f:.]+\]|[^\s/?#:@\[\]%]+)(?::(\d{1,5}))?(?:[/?#].*)?$/i.exec(value);
    if (!url || Number(url[1]) > 65535) return fail(400,'请填写有效的 HTTP 或 HTTPS 网址');
    try { params.uri = 'localapp://webappruntime?url=' + encodeURIComponent(value); }
    catch (_) { return fail(400,'网址包含无效字符'); }
  }
  const ircc = action === 'key';
  if (ircc && (typeof value !== 'string' || !/^[A-Za-z0-9+/]{18}==$/.test(value))) return fail(400,'遥控码无效');
  const authError = '认证失败，请检查电视的 IP 控制认证方式和预共享密钥';
  // Leave policy selection to Surge so subnet rules can choose a trusted tunnel.
  const options = {
    headers:{'X-Auth-PSK':req.psk, 'Content-Type':'application/json'},
    body:JSON.stringify({method, id:1, params:params ? [params] : [], version:'1.0'}),
    timeout:4, 'auto-redirect':false, 'auto-cookie':false
  };
  if (ircc) {
    options.headers['Content-Type'] = 'text/xml; charset=UTF-8';
    options.headers.SOAPACTION = '"urn:schemas-sony-com:service:IRCC:1#X_SendIRCC"';
    options.body = '<?xml version="1.0"?>' +
      '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">' +
      '<s:Body><u:X_SendIRCC xmlns:u="urn:schemas-sony-com:service:IRCC:1"><IRCCCode>' + value +
      '</IRCCCode></u:X_SendIRCC></s:Body></s:Envelope>';
  }

  function send(endpoint,version='1.0') {
    options.url = 'http://' + req.ip + '/sony/' + endpoint;
    $httpClient.post(options, (err,res,data) => {
      const status = res && res.status;
      if (status === 401 || status === 403) return fail(403,authError);
      if (ircc && status === 404 && endpoint === 'IRCC') return send('ircc');
      if (err || !status) return fail(502,'无法连接电视，请检查电视电源、IP 地址和远程控制设置');
      if (status < 200 || status >= 300) return fail(502,'电视返回 HTTP ' + status);
      if (ircc) {
        if (data && !/X_SendIRCCResponse/i.test(data)) return fail(502,'电视未确认遥控按键');
        return respond(200,{result:[]});
      }
      let packet;
      try { packet = JSON.parse(data); } catch (_) {}
      if (packet && Array.isArray(packet.error)) {
        const code = Number(packet.error[0]);
        if (code === 403 || /forbidden|authenticat|unauthorized/i.test(packet.error[1])) return fail(403,authError);
        if (action === 'setText') {
          // Never repeat a write after a timeout or ambiguous result.
          if (code === 14 && version === '1.0') {
            options.body=JSON.stringify({method,id:2,params:[{text:value,encKey:''}],version:'1.1'});
            return send(endpoint,'1.1');
          }
          if (code === 7) return fail(409,'电视键盘未激活。请在电视上选中输入框，调出系统键盘后重试。');
          if ([12,14,15].includes(code)) return fail(502,'电视或当前输入法不支持远程文字输入（' + code + '）');
          if (code === 40003) return fail(409,'电视正在处理上次输入，请稍后再试。');
        }
        if (method === 'setActiveApp') {
          if (code === 41400) return fail(409,'电视正在处理上一次请求，请稍后再试（41400）');
          if (code === 41401) return fail(502,'启动失败，请关闭电视上正在运行的应用后重试（41401）');
          if (code === 41402) return respond(202,{result:[],pending:true});
          if (action === 'openUrl' && [3,12,14,15].includes(code))
            return fail(502,'电视未接受网址，请检查链接及机型是否支持 Web App Runtime（' + code + '）');
        }
        if (code === 12 || code === 15 || code === 14) return fail(502,'电视不支持此操作（' + code + '）');
        return fail(502,'电视拒绝操作，错误码 ' + code);
      }
      if (!packet || !Array.isArray(packet.result)) return fail(502,'响应格式异常，请确认 IP 对应 BRAVIA 电视');
      if (action === 'keyboard') {
        const list=packet.result[0];
        const input=Array.isArray(list) && list.find(item=>item && item.name==='textInput');
        return respond(200,{result:[input && ['on','off'].includes(input.status)?input.status:'unknown']});
      }
      if (action === 'setText') {
        if (packet.result.length && !(packet.result.length===1 && packet.result[0]===0))
          return fail(502,'未能确认输入结果，请先查看电视上的内容。');
        return respond(200,{result:[]});
      }
      if (action === 'power' && (!packet.result[0] || typeof packet.result[0].status !== 'string'))
        return fail(502,'未能读取电视电源状态');
      respond(200,{result:packet.result});
    });
  }
  send(service);
})();
