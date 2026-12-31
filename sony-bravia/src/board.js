// Keep the TV renderer compatible with older Web App Runtime browsers.
function validTheme(value){
  return ['sun','night','mint','alert'].indexOf(value)!==-1;
}
function boardContent(theme,message){
  if(!validTheme(theme))throw new Error('请选择提示模板。');
  var text=String(message).replace(/\r\n?/g,'\n').trim();
  if(!text)throw new Error('请输入提示文字。');
  if(text.length>120 || text.split('\n').length>6)throw new Error('请控制在 120 个字符、6 行以内。');
  return {theme:theme,text:text};
}
function boardFragment(theme,message){
  var data=boardContent(theme,message);
  return '#'+data.theme+'/'+encodeURIComponent(data.text);
}
function readBoardFragment(fragment){
  var split=fragment.indexOf('/');
  if(split===-1)throw new Error('缺少提示内容');
  return boardContent(fragment.slice(1,split),decodeURIComponent(fragment.slice(split+1)));
}
function renderBoard(board,data){
  board.setAttribute('data-theme',data.theme);
  var frame=board.querySelector('.boardCopy'), text=frame.firstElementChild;
  text.textContent=data.text;
  if(!frame.clientWidth || !frame.clientHeight)return;
  var lo=1,hi=Math.ceil(board.clientWidth*.092);
  // Keep short messages on a single line when a modest reduction suffices.
  if(data.text.indexOf('\n')===-1){
    text.style.whiteSpace='pre';
    text.style.fontSize=hi+'px';
    var width=text.scrollWidth,available=text.clientWidth;
    text.style.whiteSpace='';
    if(width>available+1){
      var single=Math.floor(hi*.99*available/width);
      if(single>=board.clientWidth*.06)hi=Math.min(hi,single);
    }
  }
  while(lo<hi){
    var size=Math.ceil((lo+hi)/2);
    text.style.fontSize=size+'px';
    // Older BRAVIA Chromium may round the frame down and its 100% child up.
    // Measure horizontal overflow on the text box itself, not against its parent.
    if(text.scrollHeight<=frame.clientHeight && text.scrollWidth<=text.clientWidth+1)lo=size;
    else hi=size-1;
  }
  text.style.fontSize=lo+'px';
}
