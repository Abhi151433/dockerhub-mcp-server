// FILE: src/dockerhub/auth.ts
import axios from 'axios';
import logger from '../logger.js';

export interface HubAuth {
  token?: string;
  basic?: string; // base64(username:password)
}

export class DockerHubAuth {
  private token?: string;
  constructor(private username?: string, private password?: string, private pat?: string) {}

  public async getHubJWT(): Promise<string | undefined> {
    if (this.pat) return this.pat;
    if (!this.username || !this.password) return undefined;
    if (this.token) return this.token;
    try {
      const res = await axios.post(
        'https://hub.docker.com/v2/users/login/',
        { username: this.username, password: this.password },
        { timeout: 12_000 }
      );
      this.token = res.data?.token;
      return this.token;
    } catch {
      logger.warn('Docker Hub login failed; proceeding unauthenticated');
      return undefined;
    }
  }

  /** Get an OCI Registry bearer token for pulling manifests/layers from Docker Hub's registry-1 */
  public async getRegistryToken(repo: string, scope: string = 'pull'): Promise<string> {
    const u = new URL('https://auth.docker.io/token');
    u.searchParams.set('service', 'registry.docker.io');
    u.searchParams.set('scope', `repository:${repo}:${scope}`);
    const res = await axios.get(u.toString(), { timeout: 12000 });
    return res.data?.token;
  }
}
