// A faint engraved quadrant on the blank part of the teaching plate.
// The divisions are ornament, independent of the map's axes and dates.
declare global {
  interface Window {
    omniaGround(): string;
  }
}

(() => {
  const series = (n: number, line: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => line(i)).join('');
  const tenth = (n: number) => Math.round(n * 10) / 10;
  const point = (r: number, degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return `${tenth(r * Math.cos(a))} ${tenth(-r * Math.sin(a))}`;
  };
  const arc = (r: number, x = r) => `M-${x} 0A${x} ${r} 0 0 1 ${x} 0`;
  const divisions = (r: number, count: number) =>
    series(count - 1, (i) => {
      const index = i + 1;
      const length = index % 10 === 0 ? 16 : index % 5 === 0 ? 10 : 5;
      const angle = (index * 180) / count;
      return `M${point(r, angle)}L${point(r - length, angle)}`;
    });
  const rays = series(17, (i) => `M${point(83, (i + 1) * 10)}L${point(360, (i + 1) * 10)}`);
  const corner = `<path d="M0 170A170 170 0 0 0 170 0M0 176A176 176 0 0 0 176 0M0 263A263 263 0 0 0 263 0"/>
    <path d="${series(44, (i) => `M${point(170, -2 * i - 2)}L${point(i % 5 === 4 ? 157 : 164, -2 * i - 2)}`)}"/>`;
  window.omniaGround =
    () => `<g fill="none" stroke="#7b6333" opacity=".26" stroke-width="1" aria-hidden="true">
    <g transform="translate(500 405)">
      <path d="${arc(391)}${arc(387)}${arc(368)}${arc(362)}${arc(276)}${arc(148)}${arc(82)}"/>
      <path d="${divisions(387, 180)}${divisions(147, 90)}" stroke-width="1.3"/>
      <path d="${rays}" opacity=".66" stroke-dasharray="4 5"/>
      <path d="${arc(335)}${arc(215)}" stroke-dasharray="1 5" stroke-linecap="round" stroke-width="1.7"/>
      <g stroke="#3a716f" opacity=".8">
        <path d="${arc(362, 126)}${arc(362, 234)}${arc(362, 313)}"/>
        <path d="${arc(114, 362)}${arc(209, 362)}${arc(296, 362)}"/>
      </g>
      <path d="${series(8, (i) => `M${point(376, i * 20 + 20)}h-3a3 3 0 1 0 6 0a3 3 0 1 0-6 0`)}"/>
    </g>
    <g opacity=".8">${corner}<g transform="translate(1000 0) scale(-1 1)">${corner}</g></g>
  </g>`;
})();
