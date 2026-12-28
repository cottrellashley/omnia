import { resolve } from 'node:path';
import { cook } from './command/cook.ts';

/* The command `npm run cook -- <world>`. */

const isFine = await cook(process.argv.slice(2), resolve(import.meta.dirname, '../cooked'), console.log);
process.exitCode = isFine ? 0 : 1;
