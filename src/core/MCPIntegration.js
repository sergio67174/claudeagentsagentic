/**
 * MCP Integration - Connects agents to Model Context Protocol servers.
 * Provides unified interface for various MCP tools like Playwright, React, Node.js, etc.
 *
 * @module agents-sdk/core/MCPIntegration
 */

import chalk from "chalk";

/**
 * Known MCP server configurations.
 * These can be installed via npx or npm.
 */
export const MCP_SERVERS = {
  // UI Testing & Browser Automation
  playwright: {
    name: "Playwright MCP",
    package: "@anthropic-ai/mcp-server-playwright",
    description: "Browser automation for UI testing and debugging",
    installCmd: "npx @anthropic-ai/mcp-server-playwright",
    tools: [
      "playwright_navigate",
      "playwright_screenshot",
      "playwright_click",
      "playwright_fill",
      "playwright_select",
      "playwright_hover",
      "playwright_evaluate",
      "playwright_console_logs",
      "playwright_network_logs",
      "playwright_get_visible_text",
      "playwright_get_visible_html",
    ],
  },

  // File System
  filesystem: {
    name: "Filesystem MCP",
    package: "@anthropic-ai/mcp-server-filesystem",
    description: "File system operations",
    installCmd: "npx @anthropic-ai/mcp-server-filesystem",
    tools: [
      "read_file",
      "write_file",
      "list_directory",
      "create_directory",
      "delete_file",
      "move_file",
      "search_files",
    ],
  },

  // GitHub Integration
  github: {
    name: "GitHub MCP",
    package: "@anthropic-ai/mcp-server-github",
    description: "GitHub operations for PRs, issues, and repositories",
    installCmd: "npx @anthropic-ai/mcp-server-github",
    tools: [
      "github_get_repo",
      "github_list_prs",
      "github_create_pr",
      "github_get_pr",
      "github_list_issues",
      "github_create_issue",
      "github_get_file_contents",
      "github_push_files",
    ],
  },

  // Database Operations
  postgres: {
    name: "PostgreSQL MCP",
    package: "@anthropic-ai/mcp-server-postgres",
    description: "PostgreSQL database operations",
    installCmd: "npx @anthropic-ai/mcp-server-postgres",
    tools: [
      "postgres_query",
      "postgres_execute",
      "postgres_list_tables",
      "postgres_describe_table",
    ],
  },

  // Memory/Context
  memory: {
    name: "Memory MCP",
    package: "@anthropic-ai/mcp-server-memory",
    description: "Persistent memory for agents",
    installCmd: "npx @anthropic-ai/mcp-server-memory",
    tools: [
      "memory_store",
      "memory_retrieve",
      "memory_search",
      "memory_delete",
    ],
  },

  // Fetch/HTTP
  fetch: {
    name: "Fetch MCP",
    package: "@anthropic-ai/mcp-server-fetch",
    description: "HTTP requests and web fetching",
    installCmd: "npx @anthropic-ai/mcp-server-fetch",
    tools: ["fetch_url", "fetch_html", "fetch_json"],
  },

  // Puppeteer (alternative to Playwright)
  puppeteer: {
    name: "Puppeteer MCP",
    package: "@anthropic-ai/mcp-server-puppeteer",
    description: "Alternative browser automation",
    installCmd: "npx @anthropic-ai/mcp-server-puppeteer",
    tools: [
      "puppeteer_navigate",
      "puppeteer_screenshot",
      "puppeteer_click",
      "puppeteer_type",
      "puppeteer_evaluate",
    ],
  },

  // Sequential Thinking (for complex reasoning)
  sequentialThinking: {
    name: "Sequential Thinking MCP",
    package: "@anthropic-ai/mcp-server-sequential-thinking",
    description: "Step-by-step reasoning for complex problems",
    installCmd: "npx @anthropic-ai/mcp-server-sequential-thinking",
    tools: ["think_step", "analyze_problem", "break_down_task"],
  },
};

/**
 * MCPClient - Connects to and communicates with MCP servers.
 */
export class MCPClient {
  /**
   * Create a new MCPClient.
   *
   * @param {Object} config - Client configuration
   * @param {string} config.serverType - Type of MCP server
   * @param {Object} [config.options] - Server-specific options
   */
  constructor(config) {
    this.serverType = config.serverType;
    this.options = config.options || {};
    this.serverConfig = MCP_SERVERS[config.serverType];
    this.connected = false;
    this.tools = [];

    if (!this.serverConfig) {
      throw new Error(`Unknown MCP server type: ${config.serverType}`);
    }
  }

  /**
   * Log a message.
   *
   * @param {string} message - Message to log
   * @param {string} [type="info"] - Message type
   */
  log(message, type = "info") {
    const prefix = chalk.cyan(`[MCP:${this.serverConfig.name}]`);
    const colors = {
      info: chalk.white,
      success: chalk.green,
      warn: chalk.yellow,
      error: chalk.red,
    };
    console.log(`${prefix} ${colors[type](message)}`);
  }

  /**
   * Connect to the MCP server.
   *
   * @returns {Promise<void>}
   */
  async connect() {
    this.log(`Connecting to ${this.serverConfig.name}...`);

    // In a real implementation, this would spawn the MCP server process
    // and establish communication via stdio or other transport
    // For now, we simulate the connection

    this.connected = true;
    this.tools = this.serverConfig.tools;

    this.log("Connected successfully", "success");
  }

  /**
   * Disconnect from the MCP server.
   *
   * @returns {Promise<void>}
   */
  async disconnect() {
    if (this.connected) {
      this.log("Disconnecting...");
      this.connected = false;
      this.log("Disconnected", "info");
    }
  }

  /**
   * List available tools from the MCP server.
   *
   * @returns {Promise<Array>} Available tools
   */
  async listTools() {
    if (!this.connected) {
      throw new Error("Not connected to MCP server");
    }
    return this.tools;
  }

  /**
   * Call a tool on the MCP server.
   *
   * @param {string} toolName - Name of the tool to call
   * @param {Object} input - Tool input parameters
   * @returns {Promise<Object>} Tool result
   */
  async callTool(toolName, input) {
    if (!this.connected) {
      throw new Error("Not connected to MCP server");
    }

    if (!this.tools.includes(toolName)) {
      throw new Error(
        `Tool ${toolName} not available on ${this.serverConfig.name}`
      );
    }

    this.log(`Calling ${toolName}...`);

    // In a real implementation, this would send the request to the MCP server
    // and return the result. For now, we return a placeholder.

    return {
      success: true,
      toolName,
      message: `Tool ${toolName} executed (MCP integration pending full implementation)`,
    };
  }
}

/**
 * MCPManager - Manages multiple MCP server connections for agents.
 */
export class MCPManager {
  /**
   * Create a new MCPManager.
   */
  constructor() {
    this.clients = new Map();
    this.toolMapping = new Map(); // Maps tool names to their MCP clients
  }

  /**
   * Log a message.
   *
   * @param {string} message - Message to log
   * @param {string} [type="info"] - Message type
   */
  log(message, type = "info") {
    const prefix = chalk.magenta("[MCPManager]");
    const colors = {
      info: chalk.white,
      success: chalk.green,
      warn: chalk.yellow,
      error: chalk.red,
    };
    console.log(`${prefix} ${colors[type](message)}`);
  }

  /**
   * Connect to an MCP server.
   *
   * @param {string} serverType - Type of server to connect to
   * @param {Object} [options={}] - Server options
   * @returns {Promise<MCPClient>} Connected client
   */
  async connect(serverType, options = {}) {
    if (this.clients.has(serverType)) {
      this.log(`Already connected to ${serverType}`, "warn");
      return this.clients.get(serverType);
    }

    const client = new MCPClient({ serverType, options });
    await client.connect();

    this.clients.set(serverType, client);

    // Map tools to this client
    for (const tool of client.tools) {
      this.toolMapping.set(tool, client);
    }

    return client;
  }

  /**
   * Disconnect from an MCP server.
   *
   * @param {string} serverType - Type of server to disconnect from
   * @returns {Promise<void>}
   */
  async disconnect(serverType) {
    const client = this.clients.get(serverType);
    if (client) {
      await client.disconnect();
      this.clients.delete(serverType);

      // Remove tool mappings
      for (const [tool, c] of this.toolMapping.entries()) {
        if (c === client) {
          this.toolMapping.delete(tool);
        }
      }
    }
  }

  /**
   * Disconnect from all MCP servers.
   *
   * @returns {Promise<void>}
   */
  async disconnectAll() {
    for (const [serverType] of this.clients) {
      await this.disconnect(serverType);
    }
  }

  /**
   * Get all available tools from connected MCP servers.
   *
   * @returns {Array} All available tools
   */
  getAllTools() {
    const tools = [];
    for (const client of this.clients.values()) {
      tools.push(...client.tools);
    }
    return tools;
  }

  /**
   * Call a tool on the appropriate MCP server.
   *
   * @param {string} toolName - Name of the tool
   * @param {Object} input - Tool input
   * @returns {Promise<Object>} Tool result
   */
  async callTool(toolName, input) {
    const client = this.toolMapping.get(toolName);
    if (!client) {
      throw new Error(`No MCP server provides tool: ${toolName}`);
    }

    return client.callTool(toolName, input);
  }

  /**
   * Check if a tool is available.
   *
   * @param {string} toolName - Tool name to check
   * @returns {boolean} Whether tool is available
   */
  hasTool(toolName) {
    return this.toolMapping.has(toolName);
  }

  /**
   * Get connected server types.
   *
   * @returns {Array<string>} Connected server types
   */
  getConnectedServers() {
    return Array.from(this.clients.keys());
  }

  /**
   * Get server info.
   *
   * @param {string} serverType - Server type
   * @returns {Object|null} Server configuration
   */
  getServerInfo(serverType) {
    return MCP_SERVERS[serverType] || null;
  }

  /**
   * List all known MCP servers.
   *
   * @returns {Object} All MCP server configurations
   */
  listKnownServers() {
    return { ...MCP_SERVERS };
  }
}

/**
 * Create tool definitions for Claude API from MCP tools.
 *
 * @param {Array} mcpTools - MCP tool names
 * @param {string} serverType - Server type for descriptions
 * @returns {Array} Claude API tool definitions
 */
export function createMCPToolDefinitions(mcpTools, serverType) {
  const serverConfig = MCP_SERVERS[serverType];
  if (!serverConfig) {
    return [];
  }

  // This would need actual schema definitions from the MCP server
  // For now, we create basic definitions
  return mcpTools.map((toolName) => ({
    name: toolName,
    description: `MCP tool from ${serverConfig.name}: ${toolName}`,
    input_schema: {
      type: "object",
      properties: {
        // Generic input - actual schema would come from MCP server
        input: {
          type: "object",
          description: "Tool-specific input parameters",
        },
      },
    },
  }));
}

export default { MCPClient, MCPManager, MCP_SERVERS, createMCPToolDefinitions };
