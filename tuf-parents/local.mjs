import { readFile, writeFile } from 'node:fs/promises';
import { privateRouter } from '../shared/asus-parents/router.mjs';
import './build.mjs';

const router = process.argv[2];
if (!privateRouter(router)) throw Error('请传入路由器的内网 IPv4 地址');
const file = new URL('TUF-Parents.sgmodule', import.meta.url);
const local = (await readFile(file, 'utf8')).replace('router:192.168.50.1', 'router:' + router)
  .replace(/script-path=https:[^,]+/, 'script-path=tuf-parents.js');
await writeFile(new URL('TUF-Parents.local.sgmodule', import.meta.url), local);
