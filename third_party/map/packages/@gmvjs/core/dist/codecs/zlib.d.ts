/** zlib stream (with a 78 xx header). */
export declare const inflateZlib: (u8: Uint8Array) => Promise<Uint8Array>;
/** Raw deflate (ZIP, method 8). */
export declare const inflateRaw: (u8: Uint8Array) => Promise<Uint8Array>;
