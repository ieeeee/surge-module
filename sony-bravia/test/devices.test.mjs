import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const code=readFileSync(new URL('../src/devices.js',import.meta.url),'utf8');
function open(store=new Map()){
  const localStorage={
    getItem:key=>store.get(key) ?? null,
    setItem:(key,value)=>store.set(key,value),
    removeItem:key=>store.delete(key)
  };
  return runInNewContext(code+'\n({loadDevices,writeDevices,mergeDevice,oldDeviceKey,deviceKey})',{localStorage});
}
const living={name:'客厅',ip:'192.168.1.21',psk:'test1',saved:true};
const bedroom={name:'主卧',ip:'192.168.1.22',psk:'test2',saved:true};
test('read the old single TV and migrate after successful storage',()=>{
  const store=new Map(),lib=open(store);
  store.set(lib.oldDeviceKey,JSON.stringify({ip:living.ip,psk:living.psk}));
  const old=lib.loadDevices();
  assert.equal(old[0].ip,living.ip);
  assert.equal(old[0].saved,true);
  assert.ok(store.has(lib.oldDeviceKey));
  lib.writeDevices(lib.mergeDevice(old,null,bedroom),old);
  assert.ok(!store.has(lib.oldDeviceKey));
  assert.equal(lib.loadDevices()[0].ip,bedroom.ip);
  assert.equal(lib.loadDevices()[1].psk,living.psk);
});
test('each saved TV keeps its own credentials. Temporary sessions never persist',()=>{
  const store=new Map(),lib=open(store);
  const temporary={name:'临时',ip:'10.1.0.3',psk:'session-only',saved:false};
  lib.writeDevices([living,temporary,bedroom],[]);
  assert.ok(!store.get(lib.deviceKey).includes('session-only'));
  const list=lib.loadDevices();
  assert.equal(list.length,2);
  const next=lib.mergeDevice(list,list[1],list[1]);
  lib.writeDevices(next,list);
  assert.equal(lib.loadDevices()[0].psk,bedroom.psk);
  assert.equal(lib.loadDevices()[1].psk,living.psk);
  assert.throws(()=>lib.mergeDevice(list,null,living),/已在列表/);
  assert.throws(()=>lib.mergeDevice(list,bedroom,living),/已在列表/);
  const edited=lib.mergeDevice(next,bedroom,{...bedroom,ip:'10.1.0.4',psk:'changed'});
  lib.writeDevices(edited,next);
  assert.equal(lib.loadDevices()[0].psk,'changed');
  assert.equal(lib.loadDevices()[1].ip,living.ip);
});
test('deletion removes one key and stale tabs cannot undo it',()=>{
  const store=new Map(),lib=open(store);
  store.set('sony-bravia.favorites.v1','keep');
  lib.writeDevices([living,bedroom],[]);
  const stale=lib.loadDevices();
  lib.writeDevices([bedroom],stale);
  assert.throws(()=>lib.writeDevices(stale,stale),/其他页面/);
  assert.equal(lib.loadDevices().length,1);
  lib.writeDevices([],[bedroom]);
  assert.equal(store.size,1);
  assert.equal(store.get('sony-bravia.favorites.v1'),'keep');
});
