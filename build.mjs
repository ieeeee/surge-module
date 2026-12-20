import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
const read = file => readFileSync('src/' + file, 'utf8').replaceAll('\r\n','\n');
const hash = text => createHash('sha256').update(text).digest('base64');
const css = read('style.css');
const js = read('app.js')
  .replace('/*DEVICES*/', () => read('devices.js'))
  .replace('/*FAVORITES*/', () => read('favorites.js'))
  .replace('/*ICONS*/', () => read('icons.js'));
const html = read('index.html').replace('/*STYLE*/', () => css).replace('/*APP*/', () => js);
const code = read('service.js').replace('JS_HASH', hash(js)).replace('CSS_HASH', hash(css))
  .replace("/*HTML*/''", () => JSON.stringify(html));
new Script(js);
new Script(code);
writeFileSync('sony-bravia.js', code);
