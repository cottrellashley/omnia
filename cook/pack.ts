import { resolve } from 'node:path';
import { pack } from './command/pack.ts';

/* The command `npm run pack -- <world> <the whole recipe of a ground>`. */

const isFine = await pack(process.argv.slice(2), resolve(import.meta.dirname, '../cooked'), console.log);
process.exitCode = isFine ? 0 : 1;
