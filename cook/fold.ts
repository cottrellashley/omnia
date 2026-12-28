import { fold } from './command/fold.ts';

/* The command `npm run fold -- <world>`. */

process.exitCode = (await fold(process.argv.slice(2), console.log)) ? 0 : 1;
