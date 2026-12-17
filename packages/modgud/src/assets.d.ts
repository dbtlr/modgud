// Bun embeds these imports as text so the binary needs no asset directory.
declare module '*.css' {
  const text: string;
  export default text;
}

declare module '*.svg' {
  const text: string;
  export default text;
}
