import { whenStarted } from '../../engine/run/threads.ts';
import { serve } from './thread.ts';

whenStarted(serve);
