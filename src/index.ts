import 'dotenv/config';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import logger from './logger.js';
import * as impl from './tools/implementations.js';
import { ImageInput, ImageTagInput, SearchInput } from './tools/common.js';

const ToolCallRequestSchema = z.object({
  method: z.literal('tools/execute'),
  params: z.object({
    name: z.string(),
    arguments: z.record(z.any()).optional(),
    _meta: z.record(z.any()).optional(),
  }),
});

// Tool registry type
type ToolDefinition = {
  schema: z.ZodTypeAny;
  handler: (params: any) => Promise<any>;
};

// All tools
const tools: Record<string, ToolDefinition> = {
  docker_search_images: {
    schema: SearchInput,
    handler: async (params) => {
      const { query, pageSize, page } = params as z.infer<typeof SearchInput>;
      const data = await impl.searchImages(query, pageSize, page);
      return { results: (data as any)?.results ?? data };
    },
  },
  docker_get_image_details: {
    schema: ImageInput,
    handler: async (params) => {
      const { namespace, name } = params as z.infer<typeof ImageInput>;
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
      const { namespace, name, reference } = params as z.infer<typeof ImageTagInput>;
      const { data, mediaType } = await impl.getManifest(namespace, name, reference);
      return { mediaType, manifest: data };
    },
  },
  docker_analyze_layers: {
    schema: ImageTagInput,
    handler: async (params) => {
      const { namespace, name, reference } = params as z.infer<typeof ImageTagInput>;
      return impl.analyzeLayers(namespace, name, reference);
    },
  },
  docker_compare_images: {
    schema: z.object({ a: ImageTagInput, b: ImageTagInput }),
    handler: async (params) => {
      const { a, b } = params as { a: z.infer<typeof ImageTagInput>; b: z.infer<typeof ImageTagInput> };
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

const server = new Server(
  { name: 'dockerhub-mcp', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ToolCallRequestSchema, async (request: z.infer<typeof ToolCallRequestSchema>) => {
  const toolName = request.params?.name as keyof typeof tools;
  const tool = tools[toolName];
  if (!tool) throw new Error(`Unknown tool: ${toolName}`);

  const parsed = tool.schema.safeParse(request.params?.arguments);
  if (!parsed.success) {
    throw new Error(`Invalid parameters: ${parsed.error.message}`);
  }

  return await tool.handler(parsed.data);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('DockerHub MCP server (stdio) started');
}

main().catch((err) => {
  logger.error(err);
  process.exit(1);
});
