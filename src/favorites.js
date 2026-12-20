// One URL validator for manual pushes, saved links and the editor.
function webAddress(input) {
  const raw=typeof input==='string'?input.trim():'';
  let url;
  try{url=new URL(raw);}catch(_){}
  if(!url || !/^https?:\/\/[^/?#\s\\]/i.test(raw) || /[\\\x00-\x1f\x7f]/.test(raw) || url.username || url.password)
    throw new Error('请填写以 http:// 或 https:// 开头、不含账号密码的完整网址。');
  if(url.href.length>4096)throw new Error('网址过长，编码后的网址最多支持 4096 个字符。');
  return url;
}

const favoritesKey='sony-bravia.favorites.v1';
function iconSource(value){
  if(!value)return '';
  if(typeof value==='string' && value.length<65536 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value))return value;
  try{return webAddress(value).href;}
  catch(_){throw new Error('请使用有效的 HTTP 或 HTTPS 图片链接。');}
}
function readFavorites(){
  let entries;
  try{entries=JSON.parse(localStorage.getItem(favoritesKey) ?? '[]');}
  catch(_){throw new Error('无法读取收藏，请检查浏览器的本地存储设置。');}
  if(!Array.isArray(entries))throw new Error('收藏数据格式异常。');
  return entries.map(entry=>{
    const url=webAddress(entry?.url);
    let image='';
    try{image=iconSource(entry.image);}catch(_){ /* Keep the link usable with a default icon. */ }
    return {url:url.href,name:typeof entry.name==='string' && entry.name.trim() || url.host,image};
  });
}

function updateFavorites(action,original,raw,name,image=original?.image){
  const list=readFavorites();
  const index=original?list.findIndex(item=>item.url===original.url):-1;
  if(original && (index<0 || list[index].name!==original.name || list[index].image!==(original.image || '')))
    throw new Error('这条收藏已在其他页面更改，请关闭后重新打开。');
  if(action==='save'){
    const url=webAddress(raw);
    if(list.some((item,i)=>i!==index && item.url===url.href))throw new Error('该网址已收藏，可在「管理」中编辑。');
    const entry={url:url.href,name:name.trim() || url.host,image:iconSource(image)};
    if(original)list[index]=entry;
    else list.unshift(entry);
  }else if(action==='first' && original){
    list.unshift(...list.splice(index,1));
  }else if(action==='delete' && original){
    list.splice(index,1);
  }else throw new Error('无效的收藏操作。');
  try{
    if(list.length)localStorage.setItem(favoritesKey,JSON.stringify(list));
    else localStorage.removeItem(favoritesKey);
  }catch(_){throw new Error('无法保存收藏，请检查浏览器的存储权限和剩余空间。');}
  return list;
}
