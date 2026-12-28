import { check } from './command/check.ts';

/* The command `npm run check -- <world>`. */

process.exitCode = check(process.argv.slice(2), console.log) ? 0 : 1;
