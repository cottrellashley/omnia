import { read } from '../../contract/reading.ts';
import { THEMES, type Theme, theme } from '../../contract/theme.ts';

/* The theme that this browser draws in. The local journey keeps its own choice under the same name. */

const KEPT = 'omnia.theme';

/** The theme that was chosen here last. Whoever has chosen none sees the first of them. */
export function keptTheme(): Theme {
  try {
    return read(theme, localStorage.getItem(KEPT)).value ?? THEMES[0];
  } catch {
    // A browser may keep nothing, and forbid the page to ask.
    return THEMES[0];
  }
}

export function keepTheme(chosen: Theme): void {
  try {
    localStorage.setItem(KEPT, chosen);
  } catch {
    // The choice then holds for this page alone, and for the links that are made on it.
  }
}
