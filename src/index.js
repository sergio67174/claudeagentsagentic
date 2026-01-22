/**
 * Loyalty Project Multi-Agent System
 *
 * A comprehensive multi-agent system built on the Claude Agent SDK.
 * Provides specialized agents for backend, frontend, testing, database,
 * mobile integration, code review, and DevOps tasks.
 *
 * @module loyalty-agents-sdk
 *
 * @example
 * // Basic usage with orchestration
 * import { AgentRunner } from 'loyalty-agents-sdk';
 *
 * const runner = new AgentRunner({
 *   allowCommands: true,
 *   mcpServers: ['playwright'],
 * });
 *
 * // Run orchestrated workflow
 * const result = await runner.runWorkflow('Migrate test files to new pattern');
 *
 * // Or run a specific agent
 * const testResult = await runner.runAgent('testing', 'Analyze test architecture');
 *
 * @example
 * // Direct agent usage
 * import { TestingAgent, ToolExecutor } from 'loyalty-agents-sdk';
 *
 * const agent = new TestingAgent({ allowCommands: true });
 * const executor = new ToolExecutor({ workingDir: process.cwd() });
 *
 * const result = await agent.migrateTestFile(
 *   'backend/src/tests/unit/login_users.test.js',
 *   executor
 * );
 */

// Core exports
export { Agent } from "./core/Agent.js";
export { AgentRunner } from "./core/AgentRunner.js";
export { ContextManager } from "./core/ContextManager.js";
export {
  ToolExecutor,
  toolDefinitions,
  getToolDefinitions,
} from "./core/tools.js";
export {
  MCPClient,
  MCPManager,
  MCP_SERVERS,
  createMCPToolDefinitions,
} from "./core/MCPIntegration.js";

// Agent exports
export { OrchestratorAgent } from "./agents/OrchestratorAgent.js";
export { BackendAgent } from "./agents/BackendAgent.js";
export { TestingAgent } from "./agents/TestingAgent.js";
export { FrontendAgent } from "./agents/FrontendAgent.js";
export { DatabaseAgent } from "./agents/DatabaseAgent.js";
export { MobileIntegrationAgent } from "./agents/MobileIntegrationAgent.js";
export { CodeReviewAgent } from "./agents/CodeReviewAgent.js";
export { DevOpsAgent } from "./agents/DevOpsAgent.js";

// Default export
export default { AgentRunner };
