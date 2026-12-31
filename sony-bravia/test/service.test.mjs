import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';

const script = new Script(readFileSync(new URL('../sony-bravia.js',import.meta.url),'utf8'));
const origin = 'http://sony-bravia.surge';
const headers = {Host:'sony-bravia.surge',Origin:origin,'Content-Type':'application/json','X-Bravia':'1'};
const device = {ip:'192.168.8.10',psk:'fake-secret'};
function run(body, override={}, mock=()=>[null,{status:200},'{"result":[]}']){
  const requests=[];
  let response;
  script.runInNewContext({
    $request:{url:origin+'/api',method:'POST',headers,body:JSON.stringify({...device,...body}),...override},
    $httpClient:{post(opt,cb){
      assert.equal(Object.hasOwn(opt,'policy'),false);
      assert.equal(Object.hasOwn(opt,'policy-descriptor'),false);
      requests.push(structuredClone(opt));
      cb(...mock(opt));
    }},
    $done(reply){assert.equal(response,undefined);response=reply.response;}
  });
  assert.ok(response);
  assert.ok(!response.body.includes(device.psk));
  return {response,requests};
}

test('HTML is self-contained and CSP allows exactly the bundled script and styles',()=>{
  const {response}=run({},{url:origin+'/',method:'GET'});
  assert.equal(response.status,200);
  for(const tag of ['style','script']){
    const content=response.body.split('<'+tag+'>')[1].split('</'+tag+'>')[0];
    const digest=createHash('sha256').update(content).digest('base64');
    assert.ok(response.headers['Content-Security-Policy'].includes("'sha256-"+digest+"'"));
  }
});

test('reject unauthorized requests before contacting another device',()=>{
  for(const override of [{method:'GET'},{method:'OPTIONS'},{url:origin+'/other'},{body:'{'},...[
    {Origin:'http://other.surge'},{Host:'other.surge'},{'X-Bravia':''},{'Content-Type':'text/plain'}
  ].map(change=>({headers:{...headers,...change}}))]){
    const {response,requests}=run({action:'model'},override);
    assert.ok(response.status>=400);
    assert.equal(requests.length,0);
  }
});

test('only allow private IPv4, known operations, and validated parameters',()=>{
  for(const invalid of [
    ...['127.0.0.1','172.32.0.1','192.168.0.1:99','10.256.1.2','10.0.00.1','10.0.0.1@foo','1.1.1.1','::1'].map(ip=>({ip})),
    {psk:'abc\r\nHeader: 1'},{psk:''},{action:'__proto__'},{action:'setPower',value:'false'},
    {action:'setVolume',value:{toString:'bad'}},{action:'setVolume',value:-1},{action:'setVolume',value:101},
    {action:'key',value:'<xml/>'},{action:'input',value:'https://example.com/'}
  ]){
    const {response,requests}=run({action:'model',...invalid});
    assert.equal(response.status,400);
    assert.equal(requests.length,0);
  }
});

test('Sony 1.0 endpoints, authentication and RPC parameters follow Surge routing',()=>{
  const input='extInput:hdmi?port=2',app='com.sony.dtv.example';
  for(const [action,service,method,value,params] of [
    ['power','system','getPowerStatus'],['model','system','getInterfaceInformation'],
    ['keys','system','getRemoteControllerInfo'],['audio','audio','getVolumeInformation'],
    ['current','avContent','getPlayingContentInfo'],['inputs','avContent','getCurrentExternalInputsStatus'],
    ['apps','appControl','getApplicationList'],['input','avContent','setPlayContent',input,{uri:input}],
    ['launch','appControl','setActiveApp',app,{uri:app}],['setVolume','audio','setAudioVolume',12,{target:'speaker',volume:'12'}],
    ['setPower','system','setPowerStatus',false,{status:false}],['setMute','audio','setAudioMute',true,{status:true}]
  ]){
    const {requests,response}=run({action,value},{},()=>[null,{status:200},'{"result":[{"status":"active"}]}']);
    assert.equal(response.status,200);
    const [r]=requests;
    assert.equal(r.url,'http://'+device.ip+'/sony/'+service);
    assert.equal(r.headers['X-Auth-PSK'],device.psk);
    assert.equal(r['auto-redirect'],false);
    assert.equal(r['auto-cookie'],false);
    assert.deepEqual(JSON.parse(r.body),{method,params:params?[params]:[],id:1,version:'1.0'});
  }
});

test('TV requests leave routing to Surge even if a caller supplies a policy',()=>{
  for(const ip of ['10.1.1.20','10.2.2.30']){
    const {requests}=run({ip,action:'model',policy:'DIRECT','policy-descriptor':'DIRECT'});
    assert.equal(requests.length,1);
    assert.equal(requests[0].url,'http://'+ip+'/sony/system');
  }
});

test('IRCC sends SOAP and retries lowercase endpoint only after HTTP 404',()=>{
  const value='AAAAAQAAAAEAAABgAw==';
  const {response,requests}=run({action:'key',value},{},opt=>opt.url.endsWith('IRCC')?
    [null,{status:404},'']:[null,{status:200},'<u:X_SendIRCCResponse/>']);
  assert.equal(response.status,200);
  assert.deepEqual(requests.map(r=>r.url.split('/').pop()),['IRCC','ircc']);
  assert.ok(requests[0].body.includes('<IRCCCode>'+value+'</IRCCCode>'));
  assert.ok(requests[0].headers.SOAPACTION.includes('#X_SendIRCC'));
});

test('network, HTTP and Sony errors are mapped to safe messages',()=>{
  for(const [reply,status] of [
    [['timeout'],502],[[null,{status:302},''],502],[[null,{status:401},''],403],
    [[null,{status:200},'{"error":[403,"Forbidden"]}'],403],
    [[null,{status:200},'{"error":[15,"Unsupported Operation"]}'],502],
    [[null,{status:200},'<html>'],502],[[null,{status:200},'{"result":[]}'],502]
  ]){
    const {response}=run({action:'power'},{},()=>reply);
    assert.equal(response.status,status);
    assert.ok(JSON.parse(response.body).error);
  }
});

test('push URLs through the TV web runtime, preserving all nested URL components',()=>{
  for(const value of ['http://example.com/', 'https://example.org/视频?a=1&b=a%2Fb+c#片段',
                      'http://192.168.1.2:8080/?url=https%3A%2F%2Fexample.com', 'https://[::1]:8080/']){
    const {requests,response}=run({action:'openUrl',value});
    assert.equal(response.status,200);
    assert.equal(requests.length,1);
    const [r]=requests;
    assert.equal(r.url,'http://'+device.ip+'/sony/appControl');
    assert.equal(r.headers['X-Auth-PSK'],device.psk);
    const packet=JSON.parse(r.body);
    assert.deepEqual(packet,{method:'setActiveApp',version:'1.0',id:1,
      params:[{uri:'localapp://webappruntime?url='+encodeURIComponent(value)}]});
    assert.equal(new URL(packet.params[0].uri).searchParams.get('url'),value);
  }
});

test('invalid URLs never reach the TV',()=>{
  for(const value of [null,123,'','http://','https:///x','file:///x','javascript:alert(1)','https://a:b@example.com',
      'http://example.com:65536/','https://example.org/\r\nHeader','https://example.org/\ud800','https://a/'+'a'.repeat(4096)]){
    const {response,requests}=run({action:'openUrl',value});
    assert.equal(response.status,400);
    assert.equal(requests.length,0);
  }
});

test('report setActiveApp errors without repeating a launch request',()=>{
  for(const [code,status] of [[41400,409],[41401,502],[41402,202],[15,502]]){
    const {response,requests}=run({action:'openUrl',value:'https://example.org/'},{},
      ()=>[null,{status:200},JSON.stringify({id:1,error:[code,'TV error']})]);
    assert.equal(requests.length,1);
    assert.equal(response.status,status);
    const data=JSON.parse(response.body);
    if(code===41402)assert.deepEqual(data,{result:[],pending:true});
    else assert.ok(data.error.includes(String(code)));
  }
});

test('keyboard status checks only textInput and never returns field contents',()=>{
  for(const status of ['on','off','unknown']){
    const list=[{name:'webBrowse',status:'on'}];
    if(status!=='unknown')list.push({name:'textInput',status,text:'private value'});
    const {requests,response}=run({action:'keyboard'},{},()=>[null,{status:200},JSON.stringify({result:[list]})]);
    assert.equal(requests.length,1);
    assert.equal(requests[0].url,'http://'+device.ip+'/sony/appControl');
    assert.deepEqual(JSON.parse(requests[0].body),{id:1,method:'getApplicationStatusList',version:'1.0',params:[]});
    assert.deepEqual(JSON.parse(response.body),{result:[status]});
  }
});

test('setTextForm preserves literal UTF-8 and does not submit or launch an app',()=>{
  for(const value of ['  搜索 中文 🎬\nhttps://example.org/?q=a+b&next=%23  ','字'.repeat(1024)]){
    const {requests,response}=run({action:'setText',value},{},()=>[null,{status:200},'{"result":[0]}']);
    assert.equal(response.status,200);
    assert.deepEqual(JSON.parse(response.body),{result:[]});
    assert.equal(requests.length,1);
    const [r]=requests;
    assert.equal(r.url,'http://'+device.ip+'/sony/appControl');
    assert.equal(r.headers['X-Auth-PSK'],device.psk);
    assert.deepEqual(JSON.parse(r.body),{id:1,method:'setTextForm',version:'1.0',params:[value]});
  }
});

test('text is retried in Sony 1.1 format only on explicit unsupported version',()=>{
  const value='查找电影';
  const {requests,response}=run({action:'setText',value},{},r=>[null,{status:200},
    JSON.parse(r.body).version==='1.0'?'{"error":[14,"Unsupported Version"]}':'{"result":[]}']);
  assert.equal(requests.length,2);
  assert.deepEqual(JSON.parse(requests[1].body),{id:2,method:'setTextForm',version:'1.1',params:[{text:value,encKey:''}]});
  assert.equal(response.status,200);
  for(const reply of [['timeout'],[null,{status:200},'{"result":[1]}'],[null,{status:403},''],
    ...[7,12,15,40003].map(code=>[null,{status:200},JSON.stringify({error:[code,value]})])]){
    const failed=run({action:'setText',value},{},()=>reply);
    assert.equal(failed.requests.length,1);
    assert.ok(failed.response.status>=400);
    assert.ok(!failed.response.body.includes(value));
    if(reply[2]?.includes('[7,'))assert.match(failed.response.body,/键盘未激活/);
  }
});

test('reject invalid or empty text before contacting the TV',()=>{
  for(const value of [null,undefined,1,false,'','  ','\n','字'.repeat(1025),'a\x00b']){
    const {requests,response}=run({action:'setText',value});
    assert.equal(response.status,400);
    assert.equal(requests.length,0);
  }
});
