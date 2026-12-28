/** The text of a shader, as its file holds it. */
declare module '*.wgsl?raw' {
  const code: string;
  export default code;
}
