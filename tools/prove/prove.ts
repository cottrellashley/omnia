import { resolve } from 'node:path';
import { prove } from './command.ts';

/* The command `npm run prove -- <world> [<thing>]`. */

const isFine = await prove(process.argv.slice(2), resolve(import.meta.dirname, '../..'), console.log);
process.exitCode = isFine ? 0 : 1;
