const catalogUrl='https://raw.githubusercontent.com/ieeeee/quan/main/Icons/surge_icons.json';
let selectedImage='',catalog=[],catalogLoading=false;
function roundIcon(source,seed,onError){
  const node=document.createElement('span');
  node.className='roundIcon';
  node.setAttribute('aria-hidden','true');
  // The local symbol is also the placeholder for missing and offline images.
  let hash=2166136261;
  for(const c of seed)hash=Math.imul(hash^c.codePointAt(0),16777619)>>>0;
  const shapes=['tv','globe','play','home','send','network','app','link','port'];
  const path=paths[shapes[hash%shapes.length]];
  const hue=(hash>>>8)%360;
  node.innerHTML='<svg viewBox="0 0 44 44" stroke="#fff"><circle cx="22" cy="22" r="22" fill="hsl('+hue+',44%,39%)" stroke="none"/><path transform="translate(10 10)" d="'+path+'"/></svg>';
  if(source){
    node.classList.add('loading');
    const img=new Image();
    img.alt='';
    img.referrerPolicy='no-referrer';
    img.decoding='async';
    img.loading='lazy';
    img.onload=()=>{
      node.replaceChildren(img);
      node.classList.remove('loading');
    };
    img.onerror=()=>{
      img.remove();
      node.classList.remove('loading');
      if(node.isConnected)onError?.();
    };
    node.append(img);
    img.src=source;
  }
  return node;
}
function previewIcon(source){
  selectedImage=source;
  $('favoriteError').textContent='';
  $('iconPreview').replaceChildren(roundIcon(source,$('favoriteUrl').value,()=>{
    $('favoriteError').textContent='图片加载失败，将显示默认图标。';
  }));
}
function chooseImage(source){
  previewIcon(source);
  $('iconPicker').close();
}
function renderCatalog(){
  const filter=$('iconSearch').value.trim().toLowerCase();
  const grid=$('iconGrid');
  grid.replaceChildren();
  for(const entry of catalog){
    if(!entry.name.toLowerCase().includes(filter))continue;
    const option=document.createElement('button');
    option.title=entry.name;
    option.setAttribute('aria-label',entry.name);
    option.setAttribute('aria-pressed',String(selectedImage===entry.url));
    option.append(roundIcon(entry.url,entry.name,()=>{
      option.title=entry.name+' · 图片加载失败';
      option.disabled=true;
      $('catalogStatus').textContent='部分图片未能加载，可切换到自定义图标。';
    }));
    option.onclick=()=>chooseImage(entry.url);
    grid.append(option);
  }
  grid.scrollTop=0;
  $('catalogStatus').textContent=grid.childElementCount?'':'未找到匹配的图标';
}
async function loadCatalog(){
  if(catalog.length)return renderCatalog();
  if(catalogLoading)return;
  catalogLoading=true;
  $('catalogStatus').textContent='正在读取图标集…';
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),10000);
  try{
    const response=await fetch(catalogUrl,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!response.ok)throw new Error();
    const data=await response.json();
    const entries=[];
    for(const entry of data.icons){
      if(typeof entry?.name!=='string' || typeof entry.url!=='string')continue;
      try{
        const url=webAddress(entry.url);
        if(url.protocol==='https:')entries.push({name:entry.name,url:url.href});
      }catch(_){ /* Skip only the malformed entry. */ }
    }
    if(!entries.length)throw new Error();
    catalog=entries;
    if($('iconPicker').open && !$('catalogPanel').hidden)renderCatalog();
  }catch(_){
    $('catalogStatus').textContent='图标集暂时不可用。点击「图标集」重试，或使用自定义图片。';
  }finally{
    clearTimeout(timeout);
    catalogLoading=false;
  }
}
function iconMode(custom){
  $('catalogMode').setAttribute('aria-pressed',String(!custom));
  $('customMode').setAttribute('aria-pressed',String(custom));
  $('catalogPanel').hidden=custom;
  $('customPanel').hidden=!custom;
  if(!custom)loadCatalog();
}
$('chooseIcon').onclick=()=>{
  $('imageError').textContent='';
  $('iconSearch').value='';
  $('imageUrl').value=selectedImage.startsWith('http')?selectedImage:'';
  $('iconPicker').showModal();
  iconMode(false);
};
$('iconPicker').onclose=()=>{
  $('iconGrid').replaceChildren();
  $('imageFile').value='';
  $('imageUrl').value='';
};
$('catalogMode').onclick=()=>iconMode(false);
$('customMode').onclick=()=>iconMode(true);
$('iconSearch').oninput=()=>{if(catalog.length)renderCatalog();};
$('cancelIcon').onclick=()=>$('iconPicker').close();
$('resetIcon').onclick=()=>chooseImage('');
$('iconForm').onsubmit=event=>{
  event.preventDefault();
  try{chooseImage(webAddress($('imageUrl').value).href);}
  catch(_){$('imageError').textContent='请填写有效的 HTTP 或 HTTPS 图片链接。';}
};
$('localImage').onclick=()=>$('imageFile').click();
$('imageFile').onchange=async event=>{
  const file=event.target.files[0];
  if(!file)return;
  const source=URL.createObjectURL(file);
  const image=new Image();
  image.src=source;
  try{
    await image.decode();
    if(!$('iconPicker').open || $('imageFile').files[0]!==file)return;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const w=image.naturalWidth,h=image.naturalHeight,side=Math.min(w,h);
    canvas.getContext('2d').drawImage(image,(w-side)/2,(h-side)/2,side,side,0,0,96,96);
    chooseImage(iconSource(canvas.toDataURL('image/png')));
  }catch(_){
    $('imageError').textContent='无法读取这张图片，请更换图片或使用图片链接。';
  }finally{
    URL.revokeObjectURL(source);
  }
};
