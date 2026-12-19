import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

/** Outcome of an adapter's one-time setup step (for example a debug-port policy). */
export interface SetupResult {
  ok: boolean;
  message: string;
}

/**
 * The only contract every amp shares: how its tools get onto a server and how it is set up once.
 * How an amp is controlled (tool names, schemas, safety rules) stays inside the adapter; see issue #14.
 */
export interface AmpAdapter {
  /** Stable id, also the future package and plugin name, e.g. 'katana-gen3'. */
  id: string;
  displayName: string;
  /** Registers this adapter's own tools. Reads only the env values it needs. */
  register(server: McpServer, env: NodeJS.ProcessEnv): void;
  /** Optional one-time machine setup, run by a future `setup` command, never by the server itself. */
  setup?(): Promise<SetupResult>;
}

export const SERVER_INFO = { name: 'ampwright', version: '0.1.0' } as const;

/** Registers the adapters on one server, in order. */
export function registerAdapters(server: McpServer, adapters: readonly AmpAdapter[], env: NodeJS.ProcessEnv): void {
  for (const adapter of adapters) adapter.register(server, env);
}

/** Starts a stdio MCP server that exposes the given adapters' tools. */
export async function startServer(adapters: readonly AmpAdapter[], env: NodeJS.ProcessEnv = process.env): Promise<McpServer> {
  const server = new McpServer(SERVER_INFO);
  registerAdapters(server, adapters, env);
  await server.connect(new StdioServerTransport());
  return server;
}
