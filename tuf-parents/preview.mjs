import { preview } from '../shared/asus-parents/preview.mjs';
import { model } from './dev/fixtures.mjs';

preview(new URL('./tuf-parents.js', import.meta.url), 'tuf', model);
