import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
const read = file => readFileSync('src/' + file, 'utf8').replaceAll('\r\n','\n');
const hash = text => createHash('sha256').update(text).digest('base64');
const board = read('board.html');
const boardJs = read('board.js');
const boardCss = read('board.css');
const standalone = read('notice.html').replace('<!-- BOARD -->',()=>board)
  .replace('/*BOARD_CSS*/',()=>boardCss).replace('/*BOARD_JS*/',()=>boardJs);
const runtime = standalone.split('<script>')[1].split('</script>')[0];
const notice = standalone.replace('BOARD_HASH',hash(runtime));
const css = read('style.css') + boardCss;
const js = read('app.js')
  .replace('/*DEVICES*/', () => read('devices.js'))
  .replace('/*FAVORITES*/', () => read('favorites.js'))
  .replace('/*ICONS*/', () => read('icons.js'))
  .replace('/*BOARD_JS*/', () => boardJs + read('notice.js'));
const html = read('index.html').replace('<!-- BOARD -->',()=>board)
  .replace('/*STYLE*/', () => css).replace('/*APP*/', () => js);
const code = read('service.js').replace('BOARD_HASH',hash(runtime)).replace('JS_HASH', hash(js)).replace('CSS_HASH', hash(css))
  .replace("/*HTML*/''", () => JSON.stringify(html))
  .replace("/*NOTICE*/''", () => JSON.stringify(notice));
new Script(runtime);
new Script(js);
new Script(code);
mkdirSync('docs',{recursive:true});
writeFileSync('docs/index.html',notice);
writeFileSync('sony-bravia.js', code);
