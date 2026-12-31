// Offline browser testing only. All form writes stay in memory on loopback.
import { createServer } from 'node:http';
import { buildForm, routes } from './src/router.mjs';
import { pageFor, serve, model } from './dev/fixtures.mjs';

let fields = Object.fromEntries(new URLSearchParams(buildForm(model)));
const client = { mac: '02:00:00:00:00:03', name: '书房电脑', isOnline: '1' };
const server = createServer(async (req, res) => {
  const path = req.url;
  if (path === '/') {
    const { response } = serve();
    res.writeHead(response.status, response.headers);
    return res.end(response.body);
  }
  if (path === routes.state) return res.end(pageFor(fields));
  if (path.startsWith('/appGet.cgi?')) return res.end(JSON.stringify({
    get_clientlist: { maclist: [client.mac], [client.mac]: client }
  }));
  if (path === routes.apply && req.method === 'POST' && req.headers.origin === 'http://127.0.0.1:' + server.address().port) {
    let body = '';
    for await (const buf of req) body += buf;
    fields = Object.fromEntries(new URLSearchParams(body));
    console.log('模拟提交', fields.MULTIFILTER_ALL, fields.MULTIFILTER_ENABLE, fields.MULTIFILTER_MACFILTER_DAYTIME_V2);
    return res.end('OK');
  }
  res.writeHead(404).end();
});
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/'));
