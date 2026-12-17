// An SVG imported `with { type: 'text' }`: the bundler embeds the file's text
// in the build, so the binary never reads it from disk.
declare module '*.svg' {
  const text: string;
  export default text;
}
