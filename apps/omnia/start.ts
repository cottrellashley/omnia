// A journey needs the same engine and a release with a registered photographic survey.
const journey = new URLSearchParams(location.search).get('journey');
if (journey !== null) {
  import('./journey.ts')
    .then(({ start }) => start(journey))
    .catch((error: unknown) => {
      const problem = document.createElement('p');
      problem.setAttribute('role', 'alert');
      problem.textContent = String(error);
      document.body.replaceChildren(problem);
    });
} else void import('./page.ts');
