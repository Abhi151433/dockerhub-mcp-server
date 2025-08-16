import axios from 'axios';
import cache from '../cache.js';
import limiter from '../rateLimiter.js';
import logger from '../logger.js';
import { DockerHubAuth } from './auth.js';
const HUB_API = 'https://hub.docker.com';
const REGISTRY = process.env.OCI_REGISTRY || 'https://registry-1.docker.io';
export class DockerHubClient {
    http;
    auth;
    constructor() {
        this.http = axios.create({
            baseURL: HUB_API,
            timeout: 15000,
            headers: { 'User-Agent': 'dockerhub-mcp-server/1.0' },
        });
        this.auth = new DockerHubAuth(process.env.DOCKERHUB_USERNAME, process.env.DOCKERHUB_PASSWORD, process.env.DOCKERHUB_TOKEN);
    }
    async searchImages(query, pageSize = 25, page = 1) {
        const key = `search:${query}:${pageSize}:${page}`;
        if (cache.has(key))
            return cache.get(key);
        const url = `/v2/search/repositories/?query=${encodeURIComponent(query)}&page_size=${pageSize}&page=${page}`;
        try {
            // Get JWT token (or undefined if unauthenticated)
            const authToken = await this.auth.getHubJWT();
            const res = await limiter.schedule(() => this.http.get(url, {
                headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
            }));
            cache.set(key, res.data);
            return res.data;
        }
        catch (err) {
            logger.error('Docker Hub search error:', err.response?.data || err.message);
            return { count: 0, next: null, previous: null, results: [] };
        }
    }
    async getRepo(namespace, name) {
        const key = `repo:${namespace}/${name}`;
        if (cache.has(key))
            return cache.get(key);
        const res = await limiter.schedule(() => this.http.get(`/v2/repositories/${namespace}/${name}/`));
        cache.set(key, res.data);
        return res.data;
    }
    async listTags(namespace, name, pageSize = 100, page = 1) {
        const key = `tags:${namespace}/${name}:${pageSize}:${page}`;
        if (cache.has(key))
            return cache.get(key);
        const res = await limiter.schedule(() => this.http.get(`/v2/repositories/${namespace}/${name}/tags?page_size=${pageSize}&page=${page}`));
        cache.set(key, res.data);
        return res.data;
    }
    async getManifest(namespace, name, reference) {
        const repo = `${namespace}/${name}`;
        const cacheKey = `manifest:${repo}@${reference}`;
        if (cache.has(cacheKey))
            return cache.get(cacheKey);
        const token = await this.auth.getRegistryToken(repo, 'pull');
        const url = `${REGISTRY}/v2/${repo}/manifests/${reference}`;
        const res = await limiter.schedule(() => axios.get(url, {
            timeout: 20000,
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json',
            },
        }));
        const payload = { data: res.data, mediaType: res.headers['content-type'] };
        cache.set(cacheKey, payload);
        return payload;
    }
    async getDockerfile(namespace, name, tag) {
        try {
            const meta = await this.getRepo(namespace, name);
            const fullDescription = meta?.full_description;
            if (fullDescription && /Dockerfile/i.test(fullDescription)) {
                return {
                    source: 'description',
                    content: fullDescription, // store real content
                };
            }
            return { source: 'unavailable', content: null };
        }
        catch (e) {
            logger.warn('getDockerfile best-effort lookup failed');
            return { source: 'error', content: null };
        }
    }
    async getVulnerabilities(namespace, name, tag) {
        try {
            const res = await this.http.get(`/v2/repositories/${namespace}/${name}/tags/${encodeURIComponent(tag)}/`);
            const images = res.data?.images || [];
            return { tag, images, vulnerabilities: [] };
        }
        catch {
            return { tag, images: [], vulnerabilities: [] };
        }
    }
    /** ✅ NEW: Get image history from registry */
    async getImageHistory(namespace, name, reference) {
        const repo = `${namespace}/${name}`;
        const token = await this.auth.getRegistryToken(repo, 'pull');
        // First get manifest to find config blob digest
        const manifest = await this.getManifest(namespace, name, reference);
        const configDigest = manifest.data?.config?.digest;
        if (!configDigest) {
            return { message: 'No config digest found in manifest' };
        }
        // Fetch image config blob
        const url = `${REGISTRY}/v2/${repo}/blobs/${configDigest}`;
        const res = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.data?.history || [];
    }
}
