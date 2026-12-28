import { whenStarted } from '../../../engine/run/threads.ts';
import { drawFirst } from './picture.ts';

whenStarted(drawFirst);
