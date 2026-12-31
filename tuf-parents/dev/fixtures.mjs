import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

export const model = {
  product: 'TUF-BE6500', firmware: '3.0.0.6', enabled: true, blockAll: false,
  devices: [
    { name: '客厅电视', mac: '02:00:00:00:00:01', mode: '1', raw: 'W13E21000700<W14122000800' },
    { name: '平板 A', mac: '02:00:00:00:00:02', mode: '0', raw: 'M17F09002100' }
  ]
};

export function pageFor(fields) {
  const data = key => fields['MULTIFILTER_' + key].replaceAll('>', '&#62').replaceAll('<', '&#60');
  return `<form name="form"><input name="current_page" value="ParentalControl.asp">
    <input name="action_script" value="restart_firewall">
    <input name="productid" value="${fields.productid}">
    <input name="firmver" value="${fields.firmver}">
    <input name="MULTIFILTER_ALL" value="${fields.MULTIFILTER_ALL}"></form>
    <script>
    var MULTIFILTER_MAC = '${data('MAC')}'.replace(/&#62/g, ">");
    var MULTIFILTER_ENABLE = '${data('ENABLE')}'.replace(/&#62/g, ">");
    var MULTIFILTER_DEVICENAME = decodeURIComponent('${encodeURIComponent(fields.MULTIFILTER_DEVICENAME)}').replace(/&#62/g, ">");
    var MULTIFILTER_MACFILTER_DAYTIME_V2 = '${data('MACFILTER_DAYTIME_V2')}'.replace(/&#62/g, ">").replace(/&#60/g, "<");
    $('#radio_block_all').iphoneSwitch('0', function(){});
    </script>`;
}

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
