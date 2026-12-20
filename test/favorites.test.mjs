import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../src/favorites.js',import.meta.url),'utf8');
function openLibrary(store=new Map()){
  const localStorage={
    getItem:key=>store.get(key) ?? null,
    setItem:(key,value)=>store.set(key,value),
    removeItem:key=>store.delete(key)
  };
  return runInNewContext(source+'\n({read:readFavorites,update:updateFavorites,key:favoritesKey})',{URL,localStorage});
}

test('persist named links across reloads, normalize for duplicate detection and preserve queries',()=>{
  const storage=new Map();
  const link='https://Example.org/节目?date=周一&item=1%2B2#直播';
  const {update}=openLibrary(storage);
  update('save',null,link,'  每日节目  ');
  const lib=openLibrary(storage);
  assert.equal(lib.read()[0].name,'每日节目');
  assert.equal(lib.read()[0].url,new URL(link).href);
  assert.throws(()=>lib.update('save',null,new URL(link).href,'另一个名称'),/已收藏/);
  lib.update('save',null,'http://example.com',' ');
  assert.equal(lib.read()[0].name,'example.com');
  assert.equal(lib.read().length,2);
});

test('move, change, and delete safely, without changing saved TV credentials',()=>{
  const storage=new Map([['sony-bravia.connection.v1','keep']]);
  const {read,update,key}=openLibrary(storage);
  const [a]=update('save',null,'https://a.example','A');
  const [b]=update('save',null,'https://b.example','B');
  assert.equal(update('first',a)[0].name,'A');
  assert.throws(()=>update('save',a,b.url,'B2'),/已收藏/);
  const [c]=update('save',a,'https://c.example','C');
  assert.equal(c.name,'C');
  assert.equal(c.url,'https://c.example/');
  assert.throws(()=>update('delete',a),/已在其他页面更改/);
  assert.equal(update('delete',c)[0].name,'B');
  update('delete',b);
  assert.equal(read().length,0);
  assert.equal(storage.has(key),false);
  assert.equal(storage.get('sony-bravia.connection.v1'),'keep');
});

test('invalid URLs, corrupted or unavailable storage do not overwrite existing data',()=>{
  const storage=new Map();
  const {read,update,key}=openLibrary(storage);
  for(const url of ['javascript:alert(1)','file:///a','http://user:pass@example.org/','https://','https://example.org/'+'a'.repeat(4096)]){
    assert.throws(()=>update('save',null,url,'x'));
  }
  assert.equal(storage.size,0);
  storage.set(key,'{bad');
  assert.throws(()=>update('save',null,'https://example.org','x'),/无法读取/);
  assert.equal(storage.get(key),'{bad');
  storage.set(key,'[]');
  storage.set=()=>{throw Error('Quota exceeded');};
  assert.throws(()=>update('save',null,'https://example.org','x'),/无法保存/);
  assert.equal(read().length,0);
});
