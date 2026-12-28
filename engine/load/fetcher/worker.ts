import { cookedForm } from './cooked.ts';
import { serve } from './serve.ts';

/** A worker that fetches pages of the cook. The page starts several, beside the worker of the engine (D-0069). */
serve(cookedForm);
