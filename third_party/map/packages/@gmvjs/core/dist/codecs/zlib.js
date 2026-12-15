async function run(u8, format) {
  const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
const inflateZlib = (u8) => run(u8, "deflate");
const inflateRaw = (u8) => run(u8, "deflate-raw");
export {
  inflateRaw,
  inflateZlib
};
//# sourceMappingURL=zlib.js.map
