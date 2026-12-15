import type { Archive, BlobFile } from '../types';
export declare function openFolder(files: readonly BlobFile[]): Archive;
/** The same, but in chunks of `chunk` files, yielding to the browser (large game folders have hundreds of thousands of files). */
export declare function openFolderAsync(files: readonly BlobFile[], onProgress?: (done: number, total: number) => void, chunk?: number): Promise<Archive>;
