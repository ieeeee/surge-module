// Serve one built bundle with a loopback-only, in-memory ASUSWRT form.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { pageFor } from './fixtures.mjs';

export function preview(file, slug, model) {
  const runtime = readFileSync(file, 'utf8') + '\n;({routes, buildForm})';
  let response;
  const { routes, buildForm } = new Script(runtime).runInNewContext({
    $argument: '192.168.50.1|browser|off|off|off',
    $request: { url: 'http://192.168.50.1/' + slug + '/', method: 'GET', headers: {} },
    $done(result) { response = result.response; }
  });
  let fields = Object.fromEntries(new URLSearchParams(buildForm(model)));
  const client = { mac: '02:00:00:00:00:03', name: '书房电脑', isOnline: '1' };
  const server = createServer(async (req, res) => {
    const path = req.url;
    if (path === '/') {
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
}
