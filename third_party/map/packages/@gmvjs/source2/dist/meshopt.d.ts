/** Decode a meshopt-encoded vertex buffer. */
export declare function decodeVertexBuffer(count: number, size: number, src: Uint8Array): Uint8Array;
/** Decode a meshopt-encoded triangle index buffer. */
export declare function decodeIndexBuffer(count: number, size: 2 | 4, src: Uint8Array): Uint16Array | Uint32Array;
