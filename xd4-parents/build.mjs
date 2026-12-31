import { readFile } from 'node:fs/promises';
import { buildParents } from '../shared/asus-parents/build.mjs';

await buildParents(import.meta.url, {
  slug: 'xd4', name: 'XD4PRO', product: 'XD4PRO', header: 'XD4', protocol: 'v1',
  theme: await readFile(new URL('./src/theme.css', import.meta.url), 'utf8')
});
