import { preview } from '../shared/asus-parents/preview.mjs';

preview(new URL('./xd4-parents.js', import.meta.url), 'xd4', {
  product: 'XD4PRO', firmware: '3.0.0.4', enabled: false, blockAll: false,
  devices: [
    { name: '客厅电视', mac: '02:00:00:00:00:01', mode: '2', raw: 'W13E21000700<W14122000800' },
    { name: '平板 A', mac: '02:00:00:00:00:02', mode: '1', raw: 'M17F09002100' }
  ]
});
