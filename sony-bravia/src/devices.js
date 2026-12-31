const deviceKey='sony-bravia.devices.v1';
const oldDeviceKey='sony-bravia.connection.v1';
function loadDevices(){
  const raw=localStorage.getItem(deviceKey);
  const old=raw===null && localStorage.getItem(oldDeviceKey);
  const entries=raw!==null?JSON.parse(raw):old?[JSON.parse(old)]:[];
  const seen=new Set();
  if(!Array.isArray(entries))throw new Error('设备列表无法读取');
  return entries.map(d=>{
    if(!d || typeof d.ip!=='string' || !d.ip || typeof d.psk!=='string' || !d.psk || seen.has(d.ip))
      throw new Error('设备数据格式错误');
    seen.add(d.ip);
    return {name:typeof d.name==='string'?d.name:'',ip:d.ip,psk:d.psk,saved:true};
  });
}
function writeDevices(list,previous){
  // A background tab must never restore a deleted key or overwrite another tab's edits.
  const stored=loadDevices();
  const expected=previous.filter(d=>d.saved);
  if(stored.length!==expected.length || stored.some(d=>!expected.some(e=>
      e.ip===d.ip && e.name===d.name && e.psk===d.psk)))
    throw new Error('设备列表已在其他页面更改，请刷新后重试。');
  const saved=list.filter(d=>d.saved).map(({name,ip,psk})=>({name,ip,psk}));
  if(saved.length)localStorage.setItem(deviceKey,JSON.stringify(saved));
  localStorage.removeItem(oldDeviceKey);
  if(!saved.length)localStorage.removeItem(deviceKey);
}
function mergeDevice(list,previous,device){
  if(list.some(d=>d.ip===device.ip && d.ip!==previous?.ip))
    throw new Error('该 IP 已在列表中，请点对应电视旁的编辑按钮。');
  return [device,...list.filter(d=>d.ip!==previous?.ip)];
}
