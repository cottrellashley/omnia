// A journey needs the same engine and a release with a registered photographic survey.
const journey = new URLSearchParams(location.search).get('journey');
if (journey !== null) {
  open(journey).catch((error: unknown) => {
    const problem = document.createElement('p');
    problem.setAttribute('role', 'alert');
    problem.textContent = String(error);
    document.body.replaceChildren(problem);
  });
} else void import('./page.ts');

async function open(name: string): Promise<void> {
  const [{ start }, { loadAgain }] = await Promise.all([import('./journey.ts'), import('./again.ts')]);
  await start(name);
  const [land, failure] = [document.getElementById('land'), document.getElementById('failure')];
  if (!land || !failure) return;
  loadAgain(land, (what) => {
    failure.textContent = what;
    failure.hidden = false;
  });
}
