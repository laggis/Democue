import type { Archive, BlobFile } from '../types';
/** Partition offsets to try: plain XISO, XGD2, XGD3, XGD1 retail. */
export declare const XISO_BASES: number[];
export declare function findXisoBase(file: BlobFile): Promise<number | null>;
export declare function openXiso(file: BlobFile): Promise<Archive>;
