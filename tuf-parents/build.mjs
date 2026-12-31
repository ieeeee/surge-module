import { readFile } from 'node:fs/promises';
import { buildParents } from '../shared/asus-parents/build.mjs';
import { PRODUCT_ID } from '../shared/asus-parents/model.mjs';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const library = await read('vendor/sha256.min.js');
const license = await read('vendor/js-sha256.LICENSE.txt');
const digest = (await read('src/digest.js')).replace('__DIGEST_LIBRARY__', () => '/*\n' + license + '\n*/\n' + library);
await buildParents(import.meta.url, {
  slug: 'tuf', name: 'TUF', product: PRODUCT_ID, header: 'Tuf', protocol: 'v2', digest: digest + '\n'
});
