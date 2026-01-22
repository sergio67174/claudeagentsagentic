/**
 * AgentRunner - Coordinates multiple agents and manages workflows.
 * This is the main entry point for running the multi-agent system.
 *
 * @module agents-sdk/core/AgentRunner
 */

import chalk from "chalk";
import ora from "ora";
import { OrchestratorAgent } from "../agents/OrchestratorAgent.js";
import { BackendAgent } from "../agents/BackendAgent.js";
import { TestingAgent } from "../agents/TestingAgent.js";
import { FrontendAgent } from "../agents/FrontendAgent.js";
import { DatabaseAgent } from "../agents/DatabaseAgent.js";
import { MobileIntegrationAgent } from "../agents/MobileIntegrationAgent.js";
import { CodeReviewAgent } from "../agents/CodeReviewAgent.js";
import { DevOpsAgent } from "../agents/DevOpsAgent.js";
import { ToolExecutor } from "./tools.js";
import { MCPManager } from "./MCPIntegration.js";
import { ContextManager } from "./ContextManager.js";

/**
 * AgentRunner manages the lifecycle of multiple agents and coordinates their work.
 */
export class AgentRunner {
  /**
   * Create a new AgentRunner.
   *
   * @param {Object} config - Configuration options
   * @param {string} [config.workingDir=process.cwd()] - Base working directory
   * @param {boolean} [config.allowCommands=false] - Allow shell command execution
   * @param {string} [config.model] - Override model for all agents
   * @param {Function} [config.onUserQuestion] - Handler for user questions
   * @param {boolean} [config.verbose=true] - Enable verbose logging
   * @param {Array<string>} [config.mcpServers] - MCP servers to connect
   * @param {boolean} [config.enableContext=true] - Enable context persistence
   * @param {string} [config.dbPath] - Custom path for SQLite database
   * @param {boolean} [config.restoreContext=false] - Restore previous agent context
   */
  constructor(config = {}) {
    this.workingDir = config.workingDir || process.cwd();
    this.allowCommands = config.allowCommands || false;
    this.model = config.model;
    this.onUserQuestion = config.onUserQuestion;
    this.verbose = config.verbose !== false;
    this.enableContext = config.enableContext !== false;

    // Initialize Context Manager for persistent storage
    this.contextManager = null;
    if (this.enableContext) {
      try {
        this.contextManager = new ContextManager({
          projectRoot: this.workingDir,
          dbPath: config.dbPath,
        });
        this.log("Context persistence enabled", "success");
      } catch (error) {
        this.log(`Failed to initialize context persistence: ${error.message}`, "warn");
        this.log("Continuing without persistence", "warn");
      }
    }

    // Initialize MCP Manager
    this.mcpManager = new MCPManager();

    // Initialize tool executor
    this.toolExecutor = new ToolExecutor({
      workingDir: this.workingDir,
      allowCommands: this.allowCommands,
      onUserQuestion: this.onUserQuestion,
      onDelegation: (input) => this.handleDelegation(input),
    });

    // Initialize all agents with context manager
    const agentConfig = {
      model: this.model,
      contextManager: this.contextManager,
      restoreContext: config.restoreContext || false,
    };

    this.agents = {
      orchestrator: new OrchestratorAgent(agentConfig),
      backend: new BackendAgent({
        ...agentConfig,
        allowCommands: this.allowCommands,
      }),
      testing: new TestingAgent({
        ...agentConfig,
        allowCommands: this.allowCommands,
      }),
      frontend: new FrontendAgent(agentConfig),
      database: new DatabaseAgent({
        ...agentConfig,
        allowCommands: this.allowCommands,
      }),
      mobile: new MobileIntegrationAgent({
        ...agentConfig,
        allowCommands: this.allowCommands,
      }),
      codereview: new CodeReviewAgent(agentConfig),
      devops: new DevOpsAgent(agentConfig),
    };

    // Agent aliases for easier access
    this.agentAliases = {
      "mobile-integration": "mobile",
      "code-review": "codereview",
      "ci-cd": "devops",
      cicd: "devops",
      qa: "testing",
      test: "testing",
      db: "database",
      fe: "frontend",
      be: "backend",
    };

    // Workflow state
    this.currentWorkflow = null;
    this.currentWorkflowId = null;
    this.workflowHistory = [];

    // Connect to MCP servers if specified
    if (config.mcpServers) {
      this.connectMCPServers(config.mcpServers);
    }
  }

  /**
   * Log a message with formatting.
   *
   * @param {string} message - Message to log
   * @param {string} [type="info"] - Message type
   */
  log(message, type = "info") {
    if (!this.verbose) return;

    const prefix = chalk.magenta("[AgentRunner]");
    const colors = {
      info: chalk.white,
      success: chalk.green,
      warn: chalk.yellow,
      error: chalk.red,
      highlight: chalk.cyan,
    };

    console.log(`${prefix} ${colors[type](message)}`);
  }

  /**
   * Connect to multiple MCP servers.
   *
   * @param {Array<string>} serverTypes - MCP server types to connect
   * @returns {Promise<void>}
   */
  async connectMCPServers(serverTypes) {
    for (const serverType of serverTypes) {
      try {
        await this.mcpManager.connect(serverType);

        // Connect Testing Agent to Playwright if available
        if (serverType === "playwright" && this.agents.testing) {
          await this.agents.testing.connectPlaywrightMCP(
            this.mcpManager.clients.get("playwright")
          );
        }
      } catch (error) {
        this.log(`Failed to connect to MCP server ${serverType}: ${error.message}`, "error");
      }
    }
  }

  /**
   * Resolve agent name from alias.
   *
   * @param {string} name - Agent name or alias
   * @returns {string} Resolved agent name
   */
  resolveAgentName(name) {
    return this.agentAliases[name.toLowerCase()] || name.toLowerCase();
  }

  /**
   * Handle delegation from orchestrator to specialized agent.
   *
   * @param {Object} input - Delegation input
   * @returns {Promise<string>} Agent result
   */
  async handleDelegation(input) {
    const { agent_name, task, context } = input;
    const resolvedName = this.resolveAgentName(agent_name);
    const agent = this.agents[resolvedName];

    if (!agent) {
      throw new Error(`Unknown agent: ${agent_name} (resolved: ${resolvedName})`);
    }

    this.log(`Delegating to ${agent.name}: ${task.slice(0, 60)}...`, "highlight");

    const fullTask = context ? `${task}\n\nContext:\n${context}` : task;

    // Create tool executor that includes MCP tools
    const combinedExecutor = async (toolName, toolInput) => {
      // Check if it's an MCP tool
      if (this.mcpManager.hasTool(toolName)) {
        return this.mcpManager.callTool(toolName, toolInput);
      }
      // Otherwise use standard tool executor
      return this.toolExecutor.execute(toolName, toolInput);
    };

    const result = await agent.runAgenticLoop(fullTask, combinedExecutor);

    // Record delegation in context
    if (this.contextManager && this.currentWorkflowId) {
      this.contextManager.recordDelegation(
        this.currentWorkflowId,
        "orchestrator",
        agent.name,
        task,
        context,
        result.finalResponse
      );
    }

    return result;
  }

  /**
   * Run a specific agent with a task.
   *
   * @param {string} agentName - Agent to run
   * @param {string} task - Task description
   * @param {string} [context] - Additional context
   * @returns {Promise<Object>} Agent result
   */
  async runAgent(agentName, task, context) {
    const resolvedName = this.resolveAgentName(agentName);
    const agent = this.agents[resolvedName];

    if (!agent) {
      throw new Error(`Unknown agent: ${agentName}`);
    }

    const spinner = this.verbose
      ? ora(`Running ${agent.name}...`).start()
      : null;

    try {
      const fullTask = context ? `${task}\n\nContext:\n${context}` : task;

      // Create tool executor that includes MCP tools
      const combinedExecutor = async (toolName, toolInput) => {
        if (this.mcpManager.hasTool(toolName)) {
          return this.mcpManager.callTool(toolName, toolInput);
        }
        return this.toolExecutor.execute(toolName, toolInput);
      };

      const result = await agent.runAgenticLoop(fullTask, combinedExecutor);

      spinner?.succeed(`${agent.name} completed`);
      return result;
    } catch (error) {
      spinner?.fail(`${agent.name} failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Run a full workflow with orchestrator coordination.
   *
   * @param {string} request - User's request
   * @param {Object} [options={}] - Workflow options
   * @returns {Promise<Object>} Workflow results
   */
  async runWorkflow(request, options = {}) {
    this.log("Starting orchestrated workflow", "highlight");
    console.log(chalk.gray("─".repeat(60)));
    console.log(chalk.white(`Request: ${request}`));
    console.log(chalk.gray("─".repeat(60)));

    const startTime = Date.now();

    // Start workflow tracking in context
    if (this.contextManager) {
      this.currentWorkflowId = this.contextManager.startWorkflow(request);
      this.log(`Workflow ID: ${this.currentWorkflowId}`, "info");
    }

    this.currentWorkflow = {
      id: this.currentWorkflowId,
      request,
      startTime: new Date().toISOString(),
      phases: [],
      status: "running",
      agentsUsed: new Set(),
    };

    try {
      const result = await this.agents.orchestrator.executeWorkflow(
        request,
        this,
        {
          toolExecutor: this.toolExecutor,
          maxIterations: options.maxIterations || 30,
        }
      );

      this.currentWorkflow.status = result.finalStatus;
      this.currentWorkflow.result = result;
      this.currentWorkflow.duration = Date.now() - startTime;

      // Collect agents used from results
      if (result.results) {
        for (const r of result.results) {
          if (r.type === "tool" && r.name === "delegate_to_agent") {
            this.currentWorkflow.agentsUsed.add(r.input?.agent_name);
          }
        }
      }

      this.workflowHistory.push(this.currentWorkflow);

      // End workflow in context
      if (this.contextManager && this.currentWorkflowId) {
        this.contextManager.endWorkflow(
          this.currentWorkflowId,
          "completed",
          Array.from(this.currentWorkflow.agentsUsed),
          result.finalResponse
        );

        // Generate project summary
        this.contextManager.saveProjectSummary();
      }

      console.log(chalk.gray("─".repeat(60)));
      this.log(`Workflow completed in ${this.currentWorkflow.duration}ms`, "success");

      return result;
    } catch (error) {
      this.currentWorkflow.status = "failed";
      this.currentWorkflow.error = error.message;
      this.currentWorkflow.duration = Date.now() - startTime;

      this.workflowHistory.push(this.currentWorkflow);

      // End workflow as failed in context
      if (this.contextManager && this.currentWorkflowId) {
        this.contextManager.endWorkflow(
          this.currentWorkflowId,
          "failed",
          Array.from(this.currentWorkflow.agentsUsed || []),
          error.message
        );
      }

      this.log(`Workflow failed: ${error.message}`, "error");
      throw error;
    } finally {
      this.currentWorkflowId = null;
    }
  }

  /**
   * Run a simple task without orchestration.
   *
   * @param {string} agentName - Agent to use
   * @param {string} task - Task description
   * @returns {Promise<Object>} Task result
   */
  async runSimpleTask(agentName, task) {
    return this.runAgent(agentName, task);
  }

  /**
   * Get status reports from all tool executions.
   *
   * @returns {Array} Status reports
   */
  getStatusReports() {
    return this.toolExecutor.getStatusReports();
  }

  /**
   * Get workflow history.
   *
   * @returns {Array} Workflow history
   */
  getWorkflowHistory() {
    return [...this.workflowHistory];
  }

  /**
   * Get current state of all agents.
   *
   * @returns {Object} Agent states
   */
  getAgentStates() {
    const states = {};
    for (const [name, agent] of Object.entries(this.agents)) {
      states[name] = agent.getState();
    }
    return states;
  }

  /**
   * Reset all agents.
   */
  resetAll() {
    for (const agent of Object.values(this.agents)) {
      agent.reset();
    }
    this.currentWorkflow = null;
    this.log("All agents reset", "info");
  }

  /**
   * Get available agent names.
   *
   * @returns {Array<string>} Agent names
   */
  getAvailableAgents() {
    return Object.keys(this.agents);
  }

  /**
   * Get agent descriptions for help.
   *
   * @returns {Object} Agent name to description mapping
   */
  getAgentDescriptions() {
    const descriptions = {};
    for (const [name, agent] of Object.entries(this.agents)) {
      descriptions[name] = agent.role;
    }
    return descriptions;
  }

  /**
   * Get connected MCP servers.
   *
   * @returns {Array<string>} Connected MCP server types
   */
  getConnectedMCPServers() {
    return this.mcpManager.getConnectedServers();
  }

  /**
   * Get context summary for a specific agent.
   *
   * @param {string} agentName - Agent name
   * @returns {string|null} Markdown summary or null
   */
  getAgentContextSummary(agentName) {
    if (!this.contextManager) return null;
    const resolvedName = this.resolveAgentName(agentName);
    const agent = this.agents[resolvedName];
    if (!agent) return null;
    return this.contextManager.generateAgentSummary(agent.name);
  }

  /**
   * Get project-wide context summary.
   *
   * @returns {string|null} Markdown summary or null
   */
  getProjectContextSummary() {
    if (!this.contextManager) return null;
    return this.contextManager.generateProjectSummary();
  }

  /**
   * Save all context summaries to markdown files.
   */
  saveAllContextSummaries() {
    if (!this.contextManager) {
      this.log("Context persistence not enabled", "warn");
      return;
    }

    const agentNames = Object.values(this.agents).map(a => a.name);
    this.contextManager.saveAllSummaries(agentNames);
    this.contextManager.saveProjectSummary();
    this.log("Saved all context summaries", "success");
  }

  /**
   * Get context statistics.
   *
   * @returns {Object|null} Context statistics or null
   */
  getContextStats() {
    if (!this.contextManager) return null;

    const stats = {};
    for (const [name, agent] of Object.entries(this.agents)) {
      stats[name] = this.contextManager.getToolStats(agent.name);
    }
    return stats;
  }

  /**
   * Disconnect from all MCP servers and cleanup.
   *
   * @returns {Promise<void>}
   */
  async cleanup() {
    await this.mcpManager.disconnectAll();
    this.resetAll();

    // Close context manager database
    if (this.contextManager) {
      this.contextManager.close();
      this.log("Context database closed", "info");
    }

    this.log("Cleanup complete", "info");
  }
}

export default AgentRunner;
