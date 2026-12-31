
const noticeKey='sony-bravia.notice-host.v1';
const themeButtons=Array.from(document.querySelectorAll('#themeOptions button'));
let textMode=false,theme='sun';
let hostAddress='';
try{hostAddress=templateAddress(localStorage.getItem(noticeKey) || '');}catch(_){}
$('noticeHost').value=hostAddress;
function clearNotice(){
  $('messageText').value='';
  $('noticePreview').querySelector('.boardText').textContent='';
  $('noticeHost').value=hostAddress;
}
function syncNoticeControls(s){
  const busy=!!s.sendingUrl;
  for(const el of [$('textMode'),$('urlMode'),$('messageText'),$('noticeHost'),$('saveHost'),...themeButtons])
    el.disabled=busy;
}
function previewMessage(){
  if(!textMode || !$('webDialog').open)return;
  const message=$('messageText').value;
  $('messageCount').textContent=message.length+' / 120';
  renderBoard($('noticePreview').firstElementChild,{theme,text:message.trim() || '晚饭好啦，来吃饭吧！'});
}
function setPushMode(isText){
  textMode=isText;
  $('urlMode').setAttribute('aria-pressed',String(!isText));
  $('textMode').setAttribute('aria-pressed',String(isText));
  $('urlField').hidden=$('addFavorite').hidden=isText;
  $('textPanel').hidden=!isText;
  $('webDialog').scrollTop=0;
  if(isText){
    $('webUrl').blur();
    $('targetHint').textContent=active.demo?'演示模式仅模拟全屏提示。':
      '将在「'+(active.name || active.ip)+'」全屏打开提示页，切走当前画面。';
    $('hostSummary').textContent=hostAddress?'模板页地址 · '+new URL(hostAddress).host:'设置模板页地址';
    $('noticeSettings').open=!active.demo && !hostAddress;
    previewMessage();
  }else $('webUrl').focus();
  resetWebStatus();
}
$('urlMode').onclick=()=>setPushMode(false);
$('textMode').onclick=()=>setPushMode(true);
themeButtons.forEach(button=>button.onclick=()=>{
  theme=button.dataset.theme;
  themeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  previewMessage();
});
$('messageText').oninput=()=>{previewMessage();resetWebStatus();};
window.addEventListener('resize',previewMessage);
function templateAddress(value){
  if(!value.trim())throw new Error('请先设置已部署的模板页地址。');
  const base=webAddress(value);
  if(base.href.includes('#'))throw new Error('模板页地址不能含有 #，请填写页面本身的地址。');
  return base.href;
}
function hostError(error){
  $('noticeSettings').open=true;
  webStatus(error.message,true);
  $('noticeHost').focus();
}
$('saveHost').onclick=()=>{
  let url='';
  try{if($('noticeHost').value.trim())url=templateAddress($('noticeHost').value);}
  catch(error){hostError(error);return;}
  try{
    if(url)localStorage.setItem(noticeKey,url);
    else localStorage.removeItem(noticeKey);
  }catch(_){webStatus('无法保存模板地址，仍可直接推送。',true);return;}
  hostAddress=url;
  $('noticeHost').value=url;
  setPushMode(true);
  webStatus(url?'已保存模板页地址。':'已清除模板页地址。');
};
$('noticeHost').oninput=resetWebStatus;
$('noticeHost').onkeydown=event=>{
  if(event.key==='Enter'){event.preventDefault();$('saveHost').click();}
};
function pushMessage(){
  let fragment,base;
  try{fragment=boardFragment(theme,$('messageText').value);}
  catch(error){webStatus(error.message,true);return;}
  try{base=active.demo?'http://sony-bravia.surge/notice':templateAddress($('noticeHost').value);}
  catch(error){hostError(error);return;}
  pushWebUrl(base+fragment,'message');
}
