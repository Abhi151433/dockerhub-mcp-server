// FILE: src/tools/common.ts
import { z } from 'zod';
export const ImageInput = z.object({
    namespace: z.string().min(1).describe('Docker Hub namespace/org (e.g., library)'),
    name: z.string().min(1).describe('Repository name (e.g., nginx)'),
});
export const ImageTagInput = ImageInput.extend({
    reference: z.string().min(1).describe('Tag or digest (e.g., latest or sha256:...)'),
});
export const SearchInput = z.object({
    query: z.string().min(1),
    pageSize: z.number().int().min(1).max(250).default(25),
    page: z.number().int().min(1).default(1),
});
