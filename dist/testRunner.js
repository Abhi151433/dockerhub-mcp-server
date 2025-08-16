// FILE: src/testRunner.ts
import 'dotenv/config';
import * as impl from './tools/implementations';
import { SearchInput, ImageInput, ImageTagInput } from './tools/common';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
// ---- Tools ----
const tools = {
    docker_search_images: {
        schema: SearchInput,
        handler: async (params) => {
            const { query, pageSize, page } = params;
            return impl.searchImages(query, pageSize, page);
        },
    },
    docker_get_image_details: {
        schema: ImageInput,
        handler: async (params) => {
            const { namespace, name } = params;
            return impl.getImageDetails(namespace, name);
        },
    },
    docker_list_tags: {
        schema: ImageInput.extend({
            pageSize: z.number().int().min(1).max(250).default(100),
            page: z.number().int().min(1).default(1),
        }),
        handler: async (params) => {
            const { namespace, name, pageSize, page } = params;
            return impl.listTags(namespace, name, pageSize, page);
        },
    },
    docker_get_manifest: {
        schema: ImageTagInput,
        handler: async (params) => {
            const { namespace, name, reference } = params;
            return impl.getManifest(namespace, name, reference);
        },
    },
    docker_analyze_layers: {
        schema: ImageTagInput,
        handler: async (params) => {
            const { namespace, name, reference } = params;
            return impl.analyzeLayers(namespace, name, reference);
        },
    },
    docker_compare_images: {
        schema: z.object({ a: ImageTagInput, b: ImageTagInput }),
        handler: async (params) => {
            const { a, b } = params;
            return impl.compareImages(a.namespace, a.name, a.reference, b.namespace, b.name, b.reference);
        },
    },
    docker_get_dockerfile: {
        schema: ImageInput.extend({ tag: z.string().default('latest') }),
        handler: async (params) => {
            const { namespace, name, tag } = params;
            return impl.getDockerfile(namespace, name, tag);
        },
    },
    docker_get_stats: {
        schema: ImageInput,
        handler: async (params) => {
            const { namespace, name } = params;
            return impl.getStats(namespace, name);
        },
    },
    docker_get_vulnerabilities: {
        schema: ImageInput.extend({ tag: z.string().default('latest') }),
        handler: async (params) => {
            const { namespace, name, tag } = params;
            return impl.getVulnerabilities(namespace, name, tag);
        },
    },
    docker_estimate_pull_size: {
        schema: ImageTagInput,
        handler: async (params) => {
            const { namespace, name, reference } = params;
            return impl.estimatePullSize(namespace, name, reference);
        },
    },
    docker_get_image_history: {
        schema: ImageTagInput,
        handler: async (params) => {
            const { namespace, name, reference } = params;
            return impl.getImageHistory(namespace, name, reference);
        },
    },
    docker_track_base_updates: {
        schema: ImageTagInput,
        handler: async (params) => {
            const { namespace, name, reference } = params;
            return impl.trackBaseUpdates(namespace, name, reference);
        },
    },
};
// ---- Directory to store responses ----
const RESP_DIR = path.join(process.cwd(), 'responses');
if (!fs.existsSync(RESP_DIR)) {
    fs.mkdirSync(RESP_DIR);
}
// ---- Run a single tool safely and save response ----
const runTool = async (toolName) => {
    const tool = tools[toolName];
    if (!tool)
        throw new Error(`Unknown tool: ${toolName}`);
    const defaultArgs = {
        docker_search_images: { query: 'nginx', pageSize: 2, page: 1 },
        docker_get_image_details: { namespace: 'library', name: 'nginx' },
        docker_list_tags: { namespace: 'library', name: 'nginx', pageSize: 2, page: 1 },
        docker_get_manifest: { namespace: 'library', name: 'nginx', reference: 'latest' },
        docker_analyze_layers: { namespace: 'library', name: 'nginx', reference: 'latest' },
        docker_compare_images: {
            a: { namespace: 'library', name: 'nginx', reference: 'latest' },
            b: { namespace: 'library', name: 'nginx', reference: 'stable' },
        },
        docker_get_dockerfile: { namespace: 'library', name: 'nginx', tag: 'latest' },
        docker_get_stats: { namespace: 'library', name: 'nginx' },
        docker_get_vulnerabilities: { namespace: 'library', name: 'nginx', tag: 'latest' },
        docker_estimate_pull_size: { namespace: 'library', name: 'nginx', reference: 'latest' },
        docker_get_image_history: { namespace: 'library', name: 'nginx', reference: 'latest' },
        docker_track_base_updates: { namespace: 'library', name: 'nginx', reference: 'latest' },
    };
    const args = defaultArgs[toolName] ?? {};
    const parsed = tool.schema.parse(args);
    const result = await tool.handler(parsed);
    // save to file
    const filePath = path.join(RESP_DIR, `${toolName}_response.json`);
    fs.writeFileSync(filePath, JSON.stringify(result, null, 2), 'utf-8');
    console.log(`Saved ${toolName} response to ${filePath}`);
    return result;
};
// ---- Run tools directly ----
async function testDirect() {
    const toolArg = process.argv[3]; // optional tool name
    if (toolArg) {
        await runTool(toolArg);
    }
    else {
        for (const t of Object.keys(tools)) {
            try {
                await runTool(t);
            }
            catch (err) {
                console.error(`Tool ${t} failed:`, err.message);
            }
        }
    }
}
// ---- Entry point ----
const mode = process.argv[2] || 'direct';
(async () => {
    switch (mode) {
        case 'direct':
            await testDirect();
            break;
        default:
            console.error('Unknown mode. Use: direct');
            process.exit(1);
    }
})();
