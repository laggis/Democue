import type { Archive, ArchiveEntry, BlobFile, DecodedImage, VFile } from './types';
/** Where to take a texture from: a file (decoded by extension) or an already decoded image. */
export type TextureSource = VFile;
export interface ImageDecoder {
    decodeImage(file: VFile): Promise<DecodedImage>;
}
export declare class TextureLibrary {
    private readonly decoder;
    /** Live list of the session's archives. */
    readonly archives: readonly Archive[];
    private readonly loose;
    private readonly dict;
    private readonly cache;
    private memoMap;
    constructor(decoder: ImageDecoder, 
    /** Live list of the session's archives. */
    archives: readonly Archive[]);
    /** Separate texture files (keys: path without extension and file name). */
    addFiles(files: readonly BlobFile[]): void;
    /** Texture from a dictionary (TXD) by name without extension. */
    addDecoded(name: string, image: DecodedImage, origin?: string): void;
    get looseCount(): number;
    /**
     * Key variants for a name from a model: the normalized path without extension and its "tails".
     * "P:/Doom/base/textures/x/y.tga" (an artist's absolute path) -> …, "base/textures/x/y", "textures/x/y", "x/y".
     */
    static candidates(name: string): string[];
    /** Find a texture by a name/path from the model: dictionaries -> archives -> separate files; then by path "tails". */
    find(name: string | undefined | null): TextureSource | null;
    /** File name without extension -> archive entry (first seen), for finding textures without a path. */
    private baseIndex;
    /** Find a file by path in all archives (falling back to no materials/ prefix). */
    findEntry(path: string): [Archive, ArchiveEntry] | null;
    /** Find a file by name (without folder) in the "Game folder" indexes. */
    findByBase(base: string): [Archive, ArchiveEntry] | null;
    readText(hit: [Archive, ArchiveEntry]): Promise<string>;
    /** Cache of derived data (parsed materials and the like), cleared when archives change. */
    memo<T>(key: string, make: () => Promise<T>): Promise<T>;
    invalidate(): void;
    decode(src: TextureSource): Promise<DecodedImage>;
}
