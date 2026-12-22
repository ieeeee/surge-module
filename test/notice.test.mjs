import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const script=read('sony-bravia.js'), document=read('docs/index.html');
const {boardFragment,readBoardFragment}=runInNewContext(read('src/board.js')+'\n({boardFragment,readBoardFragment})');
const origin='http://sony-bravia.surge';

test('self-hosted and downloadable templates match and carry a valid script hash',()=>{
  const runtime=document.split('<script>')[1].split('</script>')[0];
  const hash=createHash('sha256').update(runtime).digest('base64');
  assert.ok(document.includes('sha256-'+hash));
  assert.doesNotMatch(document,/X-Auth-PSK|localStorage|fetch\(|<script src=/);
  for(const path of ['/notice','/notice/download']){
    let reply;
    runInNewContext(script,{$request:{method:'GET',url:origin+path,headers:{}},$done:out=>reply=out.response});
    assert.equal(reply.status,200);
    assert.equal(reply.body,document);
    assert.ok(reply.headers['Content-Security-Policy'].includes('sha256-'+hash));
    if(path.endsWith('download'))assert.match(reply.headers['Content-Disposition'],/attachment.*index.html/);
  }
});

test('each notice template sends a self-hosted URL with plain text only in its fragment',()=>{
  const text='准备吃饭啦！\n100% 🎉 # /?& + <script>';
  for(const theme of ['sun','night','mint','alert']){
    const base='https://example.org/tv/index.html';
    const value=base+boardFragment(theme,text);
    let count=0;
    const request={method:'POST',url:origin+'/api',headers:{Origin:origin,'X-Bravia':'1','Content-Type':'application/json'},
      body:JSON.stringify({ip:'192.168.1.32',psk:'example-test',action:'openUrl',value})};
    runInNewContext(script,{$request:request,$done:out=>assert.equal(out.response.status,200),$httpClient:{post(options,done){
      count++;
      assert.equal(options.url,'http://192.168.1.32/sony/appControl');
      const body=JSON.parse(options.body);
      assert.equal(body.method,'setActiveApp');
      const target=new URL(new URL(body.params[0].uri).searchParams.get('url'));
      const message=readBoardFragment(target.hash);
      assert.equal(message.text,text);
      assert.equal(message.theme,theme);
      target.hash='';
      assert.equal(target.href,base);
      done(null,{status:200},'{"id":1,"result":[]}');
    }}});
    assert.equal(count,1);
  }
});

test('reject empty, malformed or oversized notices',()=>{
  for(const input of [' ','\n','长'.repeat(121),'a\nb\nc\nd\ne\nf\ng'])assert.throws(()=>boardFragment('sun',input));
  assert.throws(()=>boardFragment('unknown','demo'));
  assert.throws(()=>readBoardFragment('#mint/%XX'));
  assert.equal(readBoardFragment(boardFragment('night','长'.repeat(120))).text.length,120);
});

test('BRAVIA Chrome 71 rounds 100% text width to 1421 while its frame reports 1420',()=>{
  const renderBoard=runInNewContext(read('src/board.js')+'\nrenderBoard');
  const text={
    style:{},clientWidth:1421,
    get size(){return parseInt(this.style.fontSize,10);},
    get scrollWidth(){
      return this.style.whiteSpace==='pre'?Math.max(this.clientWidth,this.textContent.length*this.size):this.clientWidth;
    },
    get scrollHeight(){
      const columns=Math.max(1,Math.floor(this.clientWidth/this.size));
      return Math.ceil(this.textContent.length/columns)*this.size*1.35;
    }
  };
  const frame={clientWidth:1420,clientHeight:562,firstElementChild:text};
  const board={clientWidth:1920,setAttribute(){},querySelector(){return frame;}};
  renderBoard(board,{theme:'sun',text:'晚饭好啦，来吃饭吧！'});
  assert.equal(text.size,140);
  renderBoard(board,{theme:'sun',text:'消息'.repeat(60)});
  assert.equal(text.size,69);
  assert.ok(text.scrollHeight<=frame.clientHeight);
});
