import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

export const model = {
  product: 'TUF-BE6500', firmware: '3.0.0.6', enabled: true, blockAll: false,
  devices: [
    { name: '客厅电视', mac: '02:00:00:00:00:01', mode: '1', raw: 'W13E21000700<W14122000800' },
    { name: '平板 A', mac: '02:00:00:00:00:02', mode: '0', raw: 'M17F09002100' }
  ]
};

export { pageFor } from '../../shared/asus-parents/fixtures.mjs';

const script = new Script(readFileSync(new URL('../tuf-parents.js', import.meta.url), 'utf8'));
export const host = '192.168.50.1';
export const panel = 'http://' + host + '/tuf/';
export const shared = host + '|example-test-session|sample-key-1234';

export function serve(args = {}) {
  let response, sent;
  function send(options, callback) {
    sent = options;
    callback(null, { status: 200 }, 'mock');
  }
  script.runInNewContext({
    $argument: args.args ?? (host + '|browser|off'),
    $request: { url: args.url || panel, method: args.method || 'GET', headers: args.headers || {}, body: args.body },
    $httpClient: { get: send, post: send },
    $done(result) { response = result.response; }
  });
  return { response, sent };
}
