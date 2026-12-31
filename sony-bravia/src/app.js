'use strict';
const $ = id => document.getElementById(id);
const paths = {
  keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8',
  edit:'M4 16 17 3a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  close:'M6 6l12 12M18 6 6 18',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  send:'M21 3 3 10l8 3 3 8zM11 13 21 3',
  first:'M5 4h14M12 21V8m-6 6 6-6 6 6',
  link:'M10 13a5 5 0 0 0 7 .1l3.5-3.5a5 5 0 0 0-7-7L11.6 5M14 11a5 5 0 0 0-7-.1l-3.5 3.5a5 5 0 0 0 7 7l2-2',
  tv:'M3 4h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V5q0-1 1-1M8 21h8M6 14l4-4 3 3 5-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
  network:'M2 8q10-9 20 0M5 12q7-6.5 14 0M8.5 16q3.5-3 7 0M12 20h.01',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  eye:'M2 12q10-15 20 0-10 15-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden:'M3 3l18 18M3 8l-1 4q6 8 12 7M8 5q7-3 14 7l-2 3',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  power:'M12 2v10M6 5a9 9 0 1 0 12 0',
  minus:'M5 12h14',plus:'M5 12h14m-7-7v14',
  refresh:'M20 4v6h-6M4 20v-6h6M20 10a8.4 8.4 0 0 0-16-1m0 5a8.4 8.4 0 0 0 16 1',
  back:'M9 5l-6 6 6 6m-6-6h11q7 0 7 8',
  home:'M3 10l9-8 9 8v11h-6v-7H9v7H3z',menu:'M4 6h16M4 12h16M4 18h16',
  up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
  prev:'M5 5v14M19 5 8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',
  play:'M6 4v16l13-8z',pause:'M8 5v14m8-14v14',
  port:'M2 7h20v7l-4 4H6l-4-4zM7 11h10',
  app:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML=icon(el.dataset.icon));

// Original landscape drawn locally, including reflected ridges and ripples.
function sunset() {
  const ctx = document.querySelector('canvas').getContext('2d');
  let seed = 34;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sky = ctx.createLinearGradient(0,0,0,470);
  ['#292048','#673765','#bb536c','#ff8a64','#ffd38b'].forEach((c,i)=>sky.addColorStop(i/4,c));
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,1280,470);
  for(let i=0;i<230;i++){
    ctx.fillStyle='rgba(255,249,224,'+random()*.7+')';
    ctx.fillRect(random()*1280,random()*180,2,2);
  }
  const glow=ctx.createRadialGradient(770,340,70,770,340,460);
  glow.addColorStop(0,'#ffbf6499');
  glow.addColorStop(1,'#ff6d5700');
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,1280,470);
  ctx.fillStyle='#fff0be';
  ctx.beginPath();ctx.arc(770,329,88,0,2*Math.PI);ctx.fill();
  function ridge(points,color) {
    ctx.beginPath();ctx.moveTo(0,470);
    function line(a,b,c,d,noise) {
      if (c-a<3) return ctx.lineTo(c,d);
      const mid=(a+c)/2, y=(b+d)/2+(random()-.5)*noise;
      line(a,b,mid,y,noise*.65);
      line(mid,y,c,d,noise*.65);
    }
    ctx.lineTo(...points[0]);
    points.slice(1).forEach(([x,y],i)=>line(...points[i],x,y,40));
    ctx.lineTo(1280,470);ctx.fillStyle=color;ctx.fill();
  }
  ridge([[0,280],[280,355],[462,292],[580,350],[700,387],[862,341],[910,310],[1090,335],[1280,280]],'#ce6664');
  ridge([[0,294],[300,228],[380,315],[540,371],[752,423],[935,367],[1120,225],[1280,200]],'#954663');
  ridge([[0,182],[105,222],[238,346],[420,370],[632,432],[795,445],[1030,352],[1210,315],[1280,265]],'#5e3058');
  ridge([[0,260],[124,314],[217,393],[386,415],[530,452],[827,466],[1060,428],[1280,320]],'#35234a');
  ridge([[0,365],[240,449],[414,468],[950,470],[1180,433],[1280,417]],'#201936');
  for(let y=470;y<720;y++){
    const offset=(random()-.5)*(y-470)*.18;
    ctx.drawImage(ctx.canvas,0,939-y,1280,1,offset-24,y,1328,1);
    ctx.fillStyle='rgba(38,16,55,'+(.1+(y-470)/390)+')';
    ctx.fillRect(0,y,1280,1);
    ctx.fillStyle='rgba(255,219,161,'+random()*.7+')';
    ctx.fillRect(762+(random()-.5)*(y-400),y,random()*68,1.7);
  }
  for(let i=0;i<3000;i++){
    ctx.fillStyle=random()>.5?'#ffe7d01a':'#25183824';
    ctx.fillRect(random()*1280,470+random()*250,random()*65,1.4);
  }
}
sunset();

const keyButtons = Array.from(document.querySelectorAll('[data-key]'));
/*DEVICES*/
let active, toastTimer;
function notice(message) {
  clearTimeout(toastTimer);
  $('toast').textContent=message;
  $('toast').hidden=false;
  toastTimer=setTimeout(()=> $('toast').hidden=true,3200);
}
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('eye').onclick=()=>{
  const visible=$('psk').type==='password';
  $('psk').type=visible?'text':'password';
  $('eye').innerHTML=icon(visible?'hidden':'eye');
  $('eye').setAttribute('aria-label',visible?'隐藏密钥':'显示密钥');
};
async function rpc(s,action,value) {
  if(s!==active && !(s===pending && ['power','current'].includes(action))) throw new Error('连接已断开');
  if(s.demo) return simulate(s,action,value);
  const timer=new AbortController();
  const id=setTimeout(()=>timer.abort(),13500);
  let data,response;
  try{
    response=await fetch('/api',{
      method:'POST',redirect:'error',signal:timer.signal,credentials:'omit',
      headers:{'Content-Type':'application/json','X-Bravia':'1'},
      body:JSON.stringify({ip:s.ip,psk:s.psk,action,value})
    });
    data=await response.json();
  }catch(_){throw new Error('未收到 Surge 响应，请检查代理和脚本是否开启');}
  finally{clearTimeout(id);}
  if(data.error)throw Object.assign(new Error(data.error),{status:response.status});
  if(!Array.isArray(data.result))throw new Error('未收到有效的电视响应');
  if(action==='openUrl' || action==='launch')return {pending:!!data.pending};
  return data.result;
}
function simulate(s,action,value){
  const d=s.sim;
  switch(action){
    case 'power':return [{status:d.on?'active':'standby'}];
    case 'model':return [{modelName:'BRAVIA XR'}];
    case 'audio':return [[{target:'speaker',volume:d.volume,mute:d.mute}]];
    case 'keyboard':return ['on'];
    case 'setText':return [];
    case 'current':return [d.current];
    case 'keys':return [{},keyButtons.map(b=>({name:b.dataset.key,value:b.dataset.key}))];
    case 'inputs':return [[1,2,3,4].map(n=>({title:'HDMI '+n,label:['游戏主机','机顶盒','',''][n-1],uri:'extInput:hdmi?port='+n,connection:n<=2}))];
    case 'apps':return [['YouTube','Netflix','音乐','相册'].map(title=>({title,uri:title}))];
    case 'setPower':d.on=value;break;
    case 'setVolume':d.volume=value;break;
    case 'setMute':d.mute=value;break;
    case 'openUrl':d.current={title:new URL(value).host};return {pending:false};
    case 'launch':d.current=s.list.find(x=>x.uri===value);return {pending:false};
    case 'input':d.current=s.list.find(x=>x.uri===value);break;
    case 'key':
      if(value==='Home')d.current={title:'电视主页'};
      notice('演示按键 · '+keyButtons.find(b=>b.dataset.key===value).getAttribute('aria-label'));
      break;
  }
  return [];
}

function paint(s){
  if(active!==s)return;
  const on=s.power==='active', audio=on && s.audio;
  if(!s.demo)$('badge').textContent=s.power?'已连接':'连接异常';
  $('powerState').textContent=on?'已开机':s.power==='standby'?'待机中':'状态未知';
  $('power').classList.toggle('on',on);
  $('power').disabled=s.busy || !['active','standby'].includes(s.power);
  $('power').title=on?'待机':'开机';
  $('tv').classList.toggle('standby',!on);
  $('now').textContent=on ? s.current?.title || s.current?.source || '电视画面' : s.power==='standby'?'按电源键开机':'请刷新状态';
  $('vol').textContent=audio?audio.volume:'—';
  $('level').min=audio?.minVolume ?? 0;
  $('level').max=Math.min(100,audio?.maxVolume ?? 100);
  $('level').value=audio?audio.volume:0;
  $('mute').textContent=audio?.mute?'取消静音':'静音';
  $('mute').setAttribute('aria-pressed',String(!!audio?.mute));
  for(const id of ['level','less','more','mute'])$(id).disabled=!audio || s.busy;
  $('less').disabled ||= +$('level').value <= +$('level').min;
  $('more').disabled ||= +$('level').value >= +$('level').max;
  keyButtons.forEach(b=>b.disabled=!on || !s.keys.has(b.dataset.key));
  $('keyInfo').textContent=!on || s.keys.size?'':s.keyError || '正在读取遥控按键…';
  $('refresh').disabled=s.busy;
  $('openKeyboard').disabled=!on || s.busy;
  $('pushUrl').disabled=!on || s.busy;
  $('webUrl').disabled=!!s.sendingUrl;
  syncNoticeControls(s);
  syncFavoriteButtons();
  renderList(s);
}
function renderList(s){
  const apps=s.tab==='apps';
  $('apps').setAttribute('aria-pressed',String(apps));
  $('inputs').setAttribute('aria-pressed',String(!apps));
  $('search').hidden=!apps;
  const items=$('items');
  items.replaceChildren();
  if(s.power!=='active') {items.textContent='电视开机后可用';return;}
  if(!s.list){items.textContent=s.listError || '正在读取…';return;}
  const filter=apps?$('search').value.trim().toLowerCase():'';
  for(const entry of s.list){
    if(!entry || typeof entry.uri!=='string')continue;
    const title=String(entry.title || entry.label || entry.uri);
    if(!title.toLowerCase().includes(filter))continue;
    const b=document.createElement('button');
    b.innerHTML=icon(apps?'app':'port');
    const span=document.createElement('span');
    span.textContent=title;
    if(!apps){
      const selected=entry.uri===s.current?.uri;
      b.setAttribute('aria-pressed',String(selected));
      const info=document.createElement('small');
      info.textContent=[entry.label,selected?'使用中':entry.connection?'已连接':''].filter(Boolean).join(' · ');
      span.append(info);
    }
    b.append(span);
    b.disabled=s.busy;
    b.onclick=()=>control(s,apps?'launch':'input',entry.uri,title);
    items.append(b);
  }
  if(!items.childElementCount)items.textContent=filter?'没有匹配的应用':'电视未返回可用项目';
}
async function loadList(s,tab){
  const token=++s.listToken;
  s.tab=tab;s.list=null;s.listError='';
  renderList(s);
  if(s.power!=='active')return;
  try{
    const [entries]=await rpc(s,tab);
    if(token!==s.listToken || active!==s)return;
    s.list=Array.isArray(entries)?entries:[];
  }catch(error){
    if(token!==s.listToken || active!==s)return;
    s.listError=error.message;
  }
  renderList(s);
}
async function details(s){
  s.busy=true;
  paint(s);
  try{
    const [model]=await rpc(s,'model').catch(()=>[]);
    if(s!==active)return;
    displayDevice(s,model?.modelName);
    if(s.power!=='active')return;
    const [[audio],[current]]=await Promise.all([rpc(s,'audio').catch(()=>[]),s.firstCurrent ?? rpc(s,'current').catch(()=>[])]);
    delete s.firstCurrent;
    if(s!==active)return;
    s.audio=Array.isArray(audio) && audio.find(a=>a.target==='speaker' && Number.isFinite(a.volume));
    s.current=current;
    if(!s.audio)notice('未能读取扬声器音量，其他功能仍可使用');
    paint(s);
    const [,keys]=await rpc(s,'keys').catch(()=>[]);
    if(s!==active)return;
    s.keys.clear();
    if(Array.isArray(keys)){
      for(const k of keys)if(k && k.value)s.keys.set(k.name,k.value);
      if(!s.keys.has('Confirm') && s.keys.has('Enter'))s.keys.set('Confirm',s.keys.get('Enter'));
    }
    s.keyError='未获取到电视支持的遥控按键';
    await loadList(s,s.tab);
  }finally{s.busy=false;paint(s);}
}
async function refresh(s){
  if(active!==s || s.busy)return;
  s.busy=true;paint(s);
  try{
    s.power=(await rpc(s,'power'))[0].status;
    if(s===active)await details(s);
  }catch(error){
    if(s===active){s.power='';notice(error.message);}
  }finally{s.busy=false;paint(s);}
}
async function control(s,action,value,title){
  if(s!==active || s.busy)return;
  s.busy=true;
  paint(s);
  try{
    const reply=await rpc(s,action,value);
    if(s!==active)return;
    if(reply.pending){notice('电视已接收请求，尚未确认启动（41402）');return;}
    if(action==='setPower'){
      notice(value?'已发送开机指令':'已发送待机指令');
      await new Promise(resolve=>setTimeout(resolve,1200));
      s.busy=false;
      await refresh(s);
      return;
    }
    if(action==='input' || action==='launch'){
      notice((action==='input'?'已切换至 ':'已启动 ')+title);
      s.current={uri:value,title};
    }else{
      if(action==='setMute')s.audio.mute=value;
      if(action==='setVolume')s.audio.volume=value;
      const [channels]=await rpc(s,'audio').catch(()=>[]);
      const speaker=Array.isArray(channels) && channels.find(a=>a.target==='speaker');
      if(speaker)s.audio=speaker;
    }
  }catch(error){if(s===active)notice(error.message);}
  finally{s.busy=false;paint(s);}
}
function press(s,key){
  if(!s || s.power!=='active' || !s.keys.has(key))return;
  s.queue=s.queue.then(async()=>{
    if(s!==active || s.power!=='active')return;
    await rpc(s,'key',s.keys.get(key));
    if(key==='Home' && s===active){s.current={title:'电视主页'};paint(s);}
  }).catch(e=>{if(s===active)notice(e.message);});
}
keyButtons.forEach(b=>b.onclick=()=>press(active,b.dataset.key));
window.addEventListener('keydown',e=>{
  if(!active || document.querySelector('dialog[open]') || e.target.tagName==='INPUT' || e.metaKey || e.altKey || e.ctrlKey)return;
  if(e.key==='Enter' && e.target.tagName==='BUTTON')return;
  const key={ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Enter:'Confirm',Escape:'Back'}[e.key];
  if(key){e.preventDefault();if(!e.repeat)press(active,key);}
});
$('power').onclick=()=>control(active,'setPower',active.power!=='active');
$('mute').onclick=()=>control(active,'setMute',!active.audio.mute);
$('level').oninput=()=>$('vol').textContent=$('level').value;
$('level').onchange=()=>control(active,'setVolume',+$('level').value);
$('less').onclick=()=>control(active,'setVolume',active.audio.volume-1);
$('more').onclick=()=>control(active,'setVolume',active.audio.volume+1);
$('refresh').onclick=()=>refresh(active);
$('apps').onclick=()=>loadList(active,'apps');
$('inputs').onclick=()=>loadList(active,'inputs');
$('search').oninput=()=>renderList(active);

// Text goes to the focused TV field. Do not read its contents or press OK.
const keyboardDialog=$('keyboardDialog'),keyboardText=$('keyboardText');
let keyboardCheck=0,typingBusy=false;
function updateTyping(){
  $('keyboardCount').textContent=keyboardText.value.length+' / 1024';
  $('sendKeyboard').disabled=typingBusy || !keyboardText.value.trim();
  $('sendKeyboard').querySelector('span').textContent=typingBusy?'正在发送…':'发送到输入框';
  keyboardText.readOnly=typingBusy;
  $('closeKeyboard').disabled=typingBusy;
  $('clearKeyboard').disabled=typingBusy || !keyboardText.value;
  $('checkKeyboard').disabled=typingBusy;
}
async function checkKeyboard(){
  const s=active,token=++keyboardCheck;
  $('checkKeyboard').classList.remove('ready');
  $('keyboardStatus').textContent='检测中…';
  const [status]=await rpc(s,'keyboard').catch(()=>['unknown']);
  if(token!==keyboardCheck || active!==s || !keyboardDialog.open)return;
  $('checkKeyboard').classList.toggle('ready',status==='on');
  $('keyboardStatus').textContent=s.demo?'模拟键盘':status==='on'?'键盘已就绪':
    status==='off'?'键盘未激活':'状态未知，可尝试发送';
}
$('openKeyboard').onclick=()=>{
  if(!active || active.busy || active.power!=='active')return;
  $('toast').hidden=true;
  $('keyboardTarget').textContent=active.demo?'演示模式':active.name || active.ip;
  $('keyboardError').hidden=true;
  updateTyping();
  keyboardDialog.showModal();
  keyboardText.focus();
  checkKeyboard();
};
$('checkKeyboard').onclick=()=>{
  $('keyboardError').hidden=true;
  checkKeyboard();
};
$('closeKeyboard').onclick=()=>keyboardDialog.close();
keyboardDialog.oncancel=event=>{if(typingBusy)event.preventDefault();};
keyboardDialog.onclose=()=>{
  ++keyboardCheck;
  keyboardText.value='';
};
keyboardText.oninput=()=>{
  $('keyboardError').hidden=true;
  updateTyping();
};
keyboardText.onkeydown=event=>{
  if(event.key==='Enter' && !event.isComposing && (event.metaKey || event.ctrlKey)){
    event.preventDefault();
    if(!event.repeat)$('sendKeyboard').click();
  }
};
$('clearKeyboard').onclick=()=>{
  keyboardText.value='';
  keyboardText.oninput();
  keyboardText.focus();
};
$('keyboardForm').onsubmit=async event=>{
  event.preventDefault();
  const s=active,value=keyboardText.value;
  if(!s || s.busy || s.power!=='active' || typingBusy || !value.trim())return;
  typingBusy=true;
  ++keyboardCheck;
  $('keyboardError').hidden=true;
  $('checkKeyboard').classList.remove('ready');
  $('keyboardStatus').textContent='正在发送…';
  updateTyping();
  try{
    await rpc(s,'setText',value);
    if(s!==active)return;
    keyboardDialog.close();
    notice(s.demo?'演示模式 · 已模拟输入文字':'文字已发送，请在电视上确认');
  }catch(error){
    if(s!==active)return;
    $('keyboardError').textContent=error.message;
    $('keyboardError').hidden=false;
    $('keyboardStatus').textContent='刷新状态';
  }finally{
    typingBusy=false;
    updateTyping();
  }
};

/*BOARD_JS*/
function webStatus(message,error=false){
  if(!$('webDialog').open){
    if(message)notice(message);
    return;
  }
  $('webStatus').classList.toggle('error',error);
  $('webStatus').textContent=message;
}
function syncRecent(){
  const url=active?.lastUrl;
  const show=!textMode && url && !$('webUrl').value.trim() && !favorites.some(f=>f.url===url);
  $('saveRecent').hidden=!show;
  $('saveRecent').textContent=show?'收藏上次推送 · '+new URL(url).host:'';
}
function resetWebStatus(){
  webStatus(active.power==='active'?'':textMode?'请先打开电视。':'电视开机后可推送，当前可以添加收藏。');
  syncRecent();
}
$('openWeb').onclick=()=>{
  $('toast').hidden=true;
  $('webDialog').showModal();
  setPushMode(false);
};
$('closeWeb').onclick=()=>$('webDialog').close();
$('webUrl').oninput=resetWebStatus;
$('saveRecent').onclick=()=>openEditor(null,active.lastUrl);
$('webForm').onsubmit=event=>{
  event.preventDefault();
  if(textMode)pushMessage();
  else pushWebUrl($('webUrl').value);
};
async function pushWebUrl(raw,source='manual'){
  const s=active;
  if(!s || s.busy || s.power!=='active')return;
  let url;
  try{url=webAddress(raw);}
  catch(error){webStatus(error.message,true);return;}
  s.busy=s.sendingUrl=true;
  paint(s);
  webStatus('正在发送到电视…');
  try{
    const {pending}=await rpc(s,'openUrl',url.href);
    if(s!==active)return;
    if(source==='manual'){
      $('webUrl').value='';
      s.lastUrl=url.href;
    }
    if(source==='message')$('messageText').value='';
    if(source!=='favorite')$('webDialog').close();
    if(s.demo){
      if(source==='message')s.sim.current={title:'全屏文字提示'};
      s.current=s.sim.current;
      notice(source==='message'?'演示模式 · 已模拟推送提示文字':'演示模式 · 已模拟打开 '+url.host);
    }else{
      notice(pending?'电视已接收请求，尚未确认启动（41402）。请查看电视画面。':
        source==='message'?'已发送提示，请查看电视画面。':'已发送至电视 · '+url.host+'，请在电视上查看。');
    }
  }catch(error){
    if(s===active)webStatus(error.message,true);
  }finally{
    s.busy=s.sendingUrl=false;
    paint(s);
  }
}

/*FAVORITES*/
/*ICONS*/
let favorites=[],editing=null;
function syncFavoriteButtons(){
  const unavailable=!active || active.power!=='active' || active.busy;
  document.querySelectorAll('.savedPush,#shortcuts button').forEach(b=>b.disabled=unavailable);
  $('openWeb').disabled=$('addFavorite').disabled=$('manageFavorites').disabled=!!active?.sendingUrl;
  $('openWeb').classList.toggle('compact',favorites.length>0);
  syncRecent();
}
function favoriteButton(item,full){
  const button=document.createElement('button');
  button.append(roundIcon(item.image,item.url));
  button.setAttribute('aria-label','推送 '+item.name);
  if(full){
    button.className='savedPush';
    const text=document.createElement('span');
    const name=document.createElement('span'),host=document.createElement('small');
    name.className='savedName';
    name.textContent=item.name;
    host.className='savedHost';
    host.textContent=new URL(item.url).host;
    text.append(name,host);
    button.append(text);
  }
  button.onclick=()=>{
    if($('manager').open)$('manager').close();
    pushWebUrl(item.url,'favorite');
  };
  return button;
}
function renderManager(){
  const query=$('favoriteSearch').value.trim().toLowerCase();
  const list=$('favoriteList');
  list.replaceChildren();
  favorites.forEach((item,i)=>{
    if(query && !(item.name+' '+item.url).toLowerCase().includes(query))return;
    const row=document.createElement('div');
    row.className='savedRow';
    const edit=document.createElement('button');
    edit.textContent='编辑';
    edit.setAttribute('aria-label','编辑 '+item.name);
    edit.onclick=()=>openEditor(item);
    const first=document.createElement('button');
    first.innerHTML=icon('first');
    first.title='移到首位';
    first.setAttribute('aria-label','将 '+item.name+' 移到首位');
    first.disabled=i===0;
    first.onclick=()=>{
      try{
        favorites=updateFavorites('first',item);
        $('favoriteSearch').value='';
        renderFavorites();
        list.scrollTop=0;
      }catch(error){$('managerError').textContent=error.message;}
    };
    row.append(favoriteButton(item,true),first,edit);
    list.append(row);
  });
  if(!list.childElementCount)list.textContent=query?'未找到匹配的收藏':'还没有收藏的网址';
  syncFavoriteButtons();
}
function renderFavorites(){
  $('shortcuts').replaceChildren(...favorites.map(item=>favoriteButton(item,false)));
  $('shortcuts').scrollLeft=0;
  $('manageFavorites').hidden=!favorites.length;
  if($('manager').open)renderManager();
  else syncFavoriteButtons();
}
function refreshFavorites(){
  try{favorites=readFavorites();}
  catch(error){favorites=[];notice(error.message);}
  renderFavorites();
}
function openEditor(item,raw=''){
  editing=item;
  $('editorTitle').textContent=item?'编辑收藏':'收藏网址';
  $('favoriteName').value=item?.name || '';
  $('favoriteUrl').value=item?.url || raw;
  previewIcon(item?.image || '');
  $('favoriteError').textContent='';
  $('deleteFavorite').hidden=!item;
  $('editor').showModal();
  $(item || raw?'favoriteName':'favoriteUrl').focus();
}
$('addFavorite').onclick=()=>{
  const raw=$('webUrl').value.trim();
  let match;
  if(raw){
    try{
      const url=webAddress(raw);
      match=favorites.find(item=>item.url===url.href);
    }catch(_){ /* The editor lets the user correct an incomplete URL. */ }
  }
  openEditor(match,raw);
};
$('manageFavorites').onclick=()=>{
  $('favoriteSearch').value='';
  $('managerError').textContent='';
  $('manager').showModal();
  renderManager();
};
$('newFavorite').onclick=()=>openEditor(null);
$('favoriteSearch').oninput=renderManager;
$('closeManager').onclick=()=>$('manager').close();
$('cancelFavorite').onclick=()=>$('editor').close();
$('editor').onclose=()=>{
  editing=null;
  selectedImage='';
  $('iconPreview').replaceChildren();
  $('favoriteForm').reset();
};
function applyEdit(action){
  try{
    favorites=updateFavorites(action,editing,$('favoriteUrl').value,$('favoriteName').value,selectedImage);
  }catch(error){$('favoriteError').textContent=error.message;return;}
  $('editor').close();
  if($('webDialog').open){
    $('webUrl').value='';
    $('webDialog').close();
  }
  $('favoriteSearch').value='';
  renderFavorites();
  if(!$('manager').open)notice(action==='delete'?'已删除收藏':'已保存收藏');
}
$('favoriteForm').onsubmit=event=>{event.preventDefault();applyEdit('save');};
$('deleteFavorite').onclick=()=>{
  if(editing && confirm('确定删除收藏「'+editing.name+'」吗？'))applyEdit('delete');
};
window.addEventListener('storage',event=>{
  if(active && (event.key===favoritesKey || event.key===null))refreshFavorites();
});


let devices=[],pending=null,editingDevice=null;
function showDeviceMessage(id,message=''){
  $(id).textContent=message;
  $(id).hidden=!message;
}
function readSavedDevices(){
  try{
    const saved=loadDevices();
    devices=[...devices.filter(d=>!d.saved && !saved.some(item=>item.ip===d.ip)),...saved];
    return true;
  }catch(_){
    showDeviceMessage('homeError','无法读取本地设备，可临时连接。请检查浏览器存储。');
    return false;
  }
}
function renderDevices(){
  const empty=!devices.length;
  $('homeTitle').textContent=empty?'连接电视':'我的电视';
  $('homeHint').textContent=empty?'请将电视和本机连接到同一局域网。':'点选电视即可连接。';
  $('addDevice').hidden=empty;
  if(!$('deviceEditor').open)(empty?$('firstDevice'):$('deviceSlot')).append($('form'));
  const target=active?$('switchList'):$('homeList');
  $('homeList').replaceChildren();
  $('switchList').replaceChildren();
  for(const [index,device] of devices.entries()){
    const current=active?.ip===device.ip;
    const row=document.createElement('div');
    row.className='deviceRow'+(current?' current':'');
    const pick=document.createElement('button');
    pick.className='pickDevice';
    pick.disabled=current || !!pending;
    const name=device.name || 'Sony BRAVIA';
    pick.setAttribute('aria-label',(current?'当前电视 ':'连接 ')+name+' '+device.ip);
    const symbol=document.createElement('i');
    symbol.className='deviceIcon tone'+(Number(device.ip.split('.').pop())%3);
    symbol.innerHTML=icon('tv');
    const info=document.createElement('span');
    info.className='deviceInfo';
    const title=document.createElement('strong'),address=document.createElement('small');
    title.textContent=name;
    address.textContent=device.ip+(device.saved?'':' · 临时');
    info.append(title,address);
    const mark=document.createElement('span');
    mark.className='deviceMark';
    mark.textContent=pending?.ip===device.ip?'连接中…':current?'当前':!active && !index?'上次使用':'';
    pick.append(symbol,info,mark);
    pick.onclick=()=>startConnection(device,device);
    const edit=document.createElement('button');
    edit.className='editDevice';
    edit.setAttribute('aria-label','编辑 '+name+' '+device.ip);
    edit.innerHTML=icon('edit');
    edit.disabled=!!pending;
    edit.onclick=()=>openDevice(device);
    row.append(pick,edit);
    target.append(row);
  }
}
function clearDeviceForm(){
  editingDevice=null;
  $('form').reset();
  if($('psk').type==='text')$('eye').click();
  $('removeDevice').hidden=true;
  $('connect').innerHTML='连接电视 '+icon('arrow');
  showDeviceMessage('error');
}
function openDevice(device){
  clearDeviceForm();
  editingDevice=device;
  $('deviceSlot').append($('form'));
  $('deviceTitle').textContent=device?'编辑电视':'添加电视';
  if(device){
    $('deviceName').value=device.name;
    $('ip').value=device.ip;
    $('psk').value=device.psk;
    $('remember').checked=device.saved;
    $('removeDevice').hidden=false;
    $('connect').textContent='更新并连接';
  }
  $('deviceEditor').showModal();
  $('deviceEditor').scrollTop=0;
}
$('ip').oninput=()=>{
  if(editingDevice && $('ip').value!==editingDevice.ip && $('psk').value===editingDevice.psk)
    $('psk').value='';
};
$('addDevice').onclick=$('addAnother').onclick=()=>openDevice(null);
$('closeDevice').onclick=()=>$('deviceEditor').close();
$('deviceEditor').onclose=()=>{
  clearDeviceForm();
  renderDevices();
};
$('switchDevice').onclick=()=>{
  if(!active || active.demo)return;
  showDeviceMessage('switchError');
  renderDevices();
  $('switcher').showModal();
  $('switchList').scrollTop=0;
};
$('closeSwitcher').onclick=()=>$('switcher').close();
$('removeDevice').onclick=()=>{
  const device=editingDevice;
  if(!device || !confirm('移除「'+(device.name || device.ip)+'」并清除它的连接信息？'))return;
  const rest=devices.filter(d=>d.ip!==device.ip);
  try{if(device.saved)writeDevices(rest,devices);}
  catch(_){showDeviceMessage('error','移除失败，请检查浏览器存储。');return;}
  devices=rest;
  $('deviceEditor').close();
  if(active?.ip===device.ip)disconnect();
  else renderDevices();
};
function connectionLock(lock){
  for(const id of ['ip','psk','deviceName','eye','remember','demo','addDevice','addAnother','connect','removeDevice','closeDevice','closeSwitcher'])
    $(id).disabled=lock;
  $('connect').textContent=lock?'连接中…':editingDevice?'更新并连接':'连接电视';
  if(!lock && !editingDevice)$('connect').innerHTML='连接电视 '+icon('arrow');
  if(devices.length)renderDevices();
}
for(const dialog of [$('deviceEditor'),$('switcher')]){
  dialog.oncancel=event=>{if(pending)event.preventDefault();};
}
function displayDevice(s,model){
  $('model').textContent=s.name || model || 'Sony BRAVIA';
  $('address').textContent=s.demo?'模拟电视 · 离线体验':s.ip;
  $('switchDevice').disabled=s.demo;
  $('switchDevice').setAttribute('aria-label',s.demo?'模拟电视':'切换电视，当前为 '+$('model').textContent);
}
async function startConnection(device,previous=null,demo=false){
  if(pending)return;
  const errorId=$('deviceEditor').open || !devices.length?'error':active?'switchError':'homeError';
  for(const id of ['homeError','switchError','error'])showDeviceMessage(id);
  let next;
  if(!demo){
    try{next=mergeDevice(devices,previous,device);}
    catch(error){showDeviceMessage(errorId,error.message);return;}
  }
  const s=pending={...device,demo,tab:'inputs',keys:new Map(),listToken:0,queue:Promise.resolve(),
    sim:{on:true,mute:false,volume:24,current:{title:'HDMI 1',uri:'extInput:hdmi?port=1'}}};
  connectionLock(true);
  try{
    s.power=(await rpc(s,'power'))[0].status;
    if(!demo && s.power==='active'){
      try{s.firstCurrent=await rpc(s,'current');}
      catch(error){if(error.status===403)throw error;s.firstCurrent=[];}
    }
  }catch(error){
    showDeviceMessage(errorId,error.message);
    return;
  }finally{
    pending=null;
    connectionLock(false);
  }
  $('toast').hidden=true;
  if(!demo){
    if(device.saved || previous?.saved){
      try{writeDevices(next,devices);}
      catch(_){
        if(previous?.saved && previous!==device){
          showDeviceMessage(errorId,'无法更新已保存的电视，请刷新列表并检查浏览器存储。');
          return;
        }
        if(!previous?.saved)device.saved=false;
        notice('未能更新浏览器存储，本次仍可连接。');
      }
    }
    devices=next;
  }
  // Publish the new session only after the TV has answered. Old callbacks
  // check session identity before touching the page or sending further commands.
  active=s;
  $('deviceEditor').close();
  $('switcher').close();
  clearDeviceForm();
  $('badge').textContent=demo?'演示模式':'已连接';
  $('badge').classList.toggle('demo',demo);
  displayDevice(s);
  $('leave').textContent=demo?'退出演示':'断开连接';
  $('setup').hidden=true;$('dashboard').hidden=false;
  $('search').value=$('webUrl').value='';
  clearNotice();
  refreshFavorites();
  document.querySelector('.mini').append($('tv'));
  window.scrollTo(0,0);
  await details(s);
}
$('form').onsubmit=event=>{
  event.preventDefault();
  startConnection({ip:$('ip').value.trim(),psk:$('psk').value,name:$('deviceName').value.trim(),saved:$('remember').checked},editingDevice);
};
$('demo').onclick=()=>startConnection({ip:'',psk:'',name:''},null,true);
function disconnect(){
  active=null;
  clearNotice();
  $('switcher').close();
  devices=devices.filter(d=>d.saved);
  $('webUrl').value='';
  $('webStatus').textContent=$('saveRecent').textContent='';
  $('dashboard').hidden=$('toast').hidden=true;
  document.querySelector('.scene').append($('tv'));
  $('tv').classList.remove('standby');
  $('setup').hidden=false;
  $('badge').textContent='Surge 已就绪';
  $('badge').classList.remove('demo');
  clearDeviceForm();
  readSavedDevices();
  renderDevices();
  window.scrollTo(0,0);
}
$('leave').onclick=disconnect;
readSavedDevices();
renderDevices();
