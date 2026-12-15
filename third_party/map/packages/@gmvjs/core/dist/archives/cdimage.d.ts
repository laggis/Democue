import type { Archive, BlobFile } from '../types';
/** Sector layout of an image: 2048 (plain) or 2352 (raw) bytes per sector; offset of the user data in a raw sector. */
export interface CdLayout {
    sector: 2048 | 2352;
    start: number;
}
/** A raw (2352) image: starts with a sector sync pattern. */
export declare const isRawCdImage: (head: Uint8Array) => boolean;
/** Sector layout of an ISO 9660 image, or null when the image has no volume descriptor in sector 16. */
export declare function detectCdLayout(file: Blob): Promise<CdLayout | null>;
/**
 * The user data of a run of sectors as a Blob-like file: slice() and arrayBuffer() read only the sectors needed.
 * In a raw image every sector carries 2048 bytes of data at `start` (mode 2 form 2 sectors — XA audio, video — are read
 * the same way, so their content is not meaningful).
 */
export declare class CdFile {
    private img;
    private lay;
    private lba;
    private off;
    readonly size: number;
    readonly name: string;
    readonly webkitRelativePath: string;
    readonly type = "";
    constructor(img: Blob, lay: CdLayout, lba: number, off: number, size: number, name: string, webkitRelativePath?: string);
    slice(a?: number, b?: number): CdFile;
    arrayBuffer(): Promise<ArrayBuffer>;
    text(): Promise<string>;
    bytes(): Promise<Uint8Array>;
    stream(): ReadableStream<Uint8Array>;
}
/** A file of the image as a file-like object (also for sectors given directly: Silent Hill's SILENT. table). */
export declare function cdFile(img: Blob, lay: CdLayout, lba: number, size: number, path: string): BlobFile;
export type CdArchive = Archive & {
    cd: {
        image: BlobFile;
        layout: CdLayout;
    };
};
export declare function openCdImage(file: BlobFile): Promise<CdArchive>;
