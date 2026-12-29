import type { Geography } from '../../../contract/geography.ts';

export function download(module: Geography) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(module, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${module.id}.omnia.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
