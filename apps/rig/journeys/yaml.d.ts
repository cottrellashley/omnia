/** The text of a file of recipes, as the file holds it. */
declare module '*.yaml?raw' {
  const recipes: string;
  export default recipes;
}
