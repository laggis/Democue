import type { Archive, ArchiveEntry, BlobFile } from '../types';
/** Extensions that put an entry into the texture index (path without extension). */
export declare const TEXTURE_RE: RegExp;
export interface ArchiveSpec<E extends ArchiveEntry> {
    name: string;
    kind: string;
    version: number;
    entries: E[];
    read(entry: E): Promise<Uint8Array>;
    /** Custom lookup function (for example, by path suffix). */
    lookup?(path: string): E | null;
    byBase?: Map<string, E>;
    /** Extra texture keys (default: the full path without extension). */
    textureKeys?(entry: E): string[];
    /** Display file name (default: the last path segment). */
    displayName?(entry: E): string;
    /** On a duplicate texture key keep the first entry (default: the last one, as in game archives). */
    keepFirstTextureKey?: boolean;
    /** Custom file contents (without a copy via read). */
    fileBytes?(entry: E): Promise<ArrayBuffer>;
    /** Source file of the entry (folder). */
    blobOf?(entry: E): BlobFile | null;
    /** Texture at an exact path that is not in the entry list. */
    findTexture?(path: string): E | null;
}
export declare function createArchive<E extends ArchiveEntry>(spec: ArchiveSpec<E>): Archive;
/** Read a byte range of the file. */
export declare const readRange: (file: Blob, start: number, end: number) => Promise<Uint8Array>;
