/**
 * A worker whose code comes with the page. A run takes some minutes, and a newer version of the page may be published
 * meanwhile. The files of this one are gone from the host then, so a run asks for none of them once it has begun.
 */
declare module '*?worker&inline' {
  const worker: new () => Worker;
  export default worker;
}
