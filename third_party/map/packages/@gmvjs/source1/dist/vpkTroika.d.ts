import type { Archive, BlobFile } from '@gmvjs/core/types';
export declare const TROIKA_VPK_RE: RegExp;
export declare function openTroikaVpk(file: BlobFile): Promise<Archive>;
