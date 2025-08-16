// FILE: src/tools/implementations.ts
import { DockerHubClient } from '../dockerhub/client.js';
import type { LayerInfo } from '../types.js';

const client = new DockerHubClient();

export const searchImages = async (query: string, pageSize = 25, page = 1) => {
  return client.searchImages(query, pageSize, page);
};

export const getImageDetails = async (namespace: string, name: string) => {
  return client.getRepo(namespace, name);
};

export const listTags = async (namespace: string, name: string, pageSize = 100, page = 1) => {
  return client.listTags(namespace, name, pageSize, page);
};

export const getManifest = async (namespace: string, name: string, reference: string) => {
  return client.getManifest(namespace, name, reference);
};

export const analyzeLayers = async (namespace: string, name: string, reference: string) => {
  const { data, mediaType } = await client.getManifest(namespace, name, reference);
  const layers: LayerInfo[] = [];
  if (data?.layers && Array.isArray(data.layers)) {
    for (const l of data.layers) {
      layers.push({
        digest: l.digest,
        size: l.size,
        mediaType: l.mediaType,
        command: null,
      });
    }
  }
  const sizeTotal = layers.reduce((a, b) => a + (b.size || 0), 0);
  return { mediaType, layers, sizeTotal };
};

export const compareImages = async (
  aNS: string,
  aName: string,
  aRef: string,
  bNS: string,
  bName: string,
  bRef: string
) => {
  const a = await analyzeLayers(aNS, aName, aRef);
  const b = await analyzeLayers(bNS, bName, bRef);

  const digestsA = new Set(a.layers.map((l) => l.digest));
  const digestsB = new Set(b.layers.map((l) => l.digest));
  const onlyA = a.layers.filter((l) => !digestsB.has(l.digest));
  const onlyB = b.layers.filter((l) => !digestsA.has(l.digest));
  const common = a.layers.filter((l) => digestsB.has(l.digest));
  return {
    a: { ref: `${aNS}/${aName}:${aRef}`, sizeTotal: a.sizeTotal, layers: a.layers.length },
    b: { ref: `${bNS}/${bName}:${bRef}`, sizeTotal: b.sizeTotal, layers: b.layers.length },
    onlyA,
    onlyB,
    common,
  };
};

export const getDockerfile = async (namespace: string, name: string, tag: string) => {
  return client.getDockerfile(namespace, name, tag);
};

export const getStats = async (namespace: string, name: string) => {
  const repo = await client.getRepo(namespace, name);
  return {
    pull_count: repo?.pull_count,
    star_count: repo?.star_count,
    last_updated: repo?.last_updated,
  };
};

export const getVulnerabilities = async (namespace: string, name: string, tag: string) => {
  return client.getVulnerabilities(namespace, name, tag);
};

export const estimatePullSize = async (namespace: string, name: string, reference: string) => {
  const { layers, sizeTotal } = await analyzeLayers(namespace, name, reference);
  return { reference, layersCount: layers.length, compressedBytes: sizeTotal };
};

/**
 * Bonus Tool 1:
 * Get image build history from Docker Hub/Registry.
 */
export const getImageHistory = async (namespace: string, name: string, reference: string) => {
  return client.getImageHistory(namespace, name, reference);
};

/**
 * Bonus Tool 2:
 * Track if base image has a newer tag available.
 */
export const trackBaseUpdates = async (namespace: string, name: string, reference: string) => {
  // Step 1: Get the Dockerfile for the current image
  const dockerfile = await client.getDockerfile(namespace, name, reference);

  if (!dockerfile) {
    return { message: 'Dockerfile not available for this image' };
  }

  // Step 2: Parse base image from FROM line
  const baseMatch = dockerfile.content?.match(/^FROM\s+([^\s]+)/im); 
  if (!baseMatch) {
    return { message: 'Base image not found in Dockerfile' };
  }

  const [baseNamespace, baseNameTag] = baseMatch[1].includes('/')
    ? baseMatch[1].split('/')
    : ['library', baseMatch[1]];

  const [baseName, baseTag = 'latest'] = baseNameTag.split(':');

  // Step 3: Fetch latest tag info
  const tags = await client.listTags(baseNamespace, baseName, 5, 1);

  return {
    baseImage: `${baseNamespace}/${baseName}:${baseTag}`,
    latestTags: tags?.results?.map((t: any) => t.name) || [],
  };
};
