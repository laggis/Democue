import type { Archive, BlobFile } from '@gmvjs/core/types';
/** VPK part name: [base, 'dir' | number] or null. */
export declare function vpkPart(name: string): [string, string] | null;
export declare function openVpk(dirFile: BlobFile, parts: Map<number, BlobFile>): Promise<Archive>;
