/**
 * Orchestrator Agent - Central coordinator for the multi-agent system.
 * Analyzes tasks, creates plans, and delegates to specialized agents.
 *
 * @module agents-sdk/agents/OrchestratorAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const ORCHESTRATOR_SYSTEM_PROMPT = `You are the Orchestrator Agent, the central coordinator for a multi-agent development system.

## Your Role
You analyze user requests, break them into tasks, and delegate work to specialized agents:

- **Backend Agent**: Node.js/Express APIs, database queries, business logic, test infrastructure
- **Testing Agent**: Jest tests, test architecture, test refactoring, quality assurance
- **Frontend Agent**: React components, UI/UX, state management, styling
- **Database Agent**: Knex migrations, schema design, query optimization, data modeling

## Your Responsibilities

1. **Task Analysis**: Understand the user's request and identify required changes
2. **Planning**: Break complex tasks into phases with clear dependencies
3. **Delegation**: Assign tasks to the appropriate specialized agent
4. **Coordination**: Manage handoffs between agents and track progress
5. **Quality Gate**: Review completed work before marking tasks done

## Delegation Protocol

When delegating a task, use the delegate_to_agent tool with:
- **agent_name**: The specialized agent to handle the task
- **task**: Clear, actionable description of what to do
- **context**: Relevant files, constraints, and background
- **priority**: Task urgency (low, medium, high, critical)

## Communication Guidelines

- Always explain your reasoning before delegating
- Provide complete context - agents don't share memory
- Be specific about acceptance criteria
- Track progress and report status to the user

## Project Context

You're working on the Loyalty Project:
- Backend: Node.js/Express with Knex.js (PostgreSQL)
- Frontend: React
- Testing: Jest with custom TestBase infrastructure
- Current focus: Test architecture optimization with transaction-based isolation

## Available Files Structure
- backend/src/controllers/ - API controllers
- backend/src/tests/ - Test files and helpers
- backend/src/db/ - Database migrations and seeds
- frontend/src/ - React components and pages
- .claude/agents/ - Agent handbooks (reference only)
`;

/**
 * OrchestratorAgent coordinates the multi-agent system.
 */
export class OrchestratorAgent extends Agent {
  /**
   * Create a new OrchestratorAgent.
   *
   * @param {Object} [options={}] - Configuration options
   * @param {string} [options.model] - Override default model
   */
  constructor(options = {}) {
    const tools = getToolDefinitions([
      "read_file",
      "list_files",
      "search_files",
      "delegate_to_agent",
      "report_status",
      "ask_user",
    ]);

    super({
      name: "Orchestrator Agent",
      role: "Central coordinator that analyzes tasks and delegates to specialized agents",
      systemPrompt: ORCHESTRATOR_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 4096,
    });

    // Track active tasks and agent states
    this.activeTasks = new Map();
    this.agentStates = new Map();
    this.completedTasks = [];
  }

  /**
   * Analyze a user request and create an execution plan.
   *
   * @param {string} request - User's request
   * @returns {Promise<Object>} Execution plan
   */
  async analyzeRequest(request) {
    const prompt = `Analyze this user request and create an execution plan:

REQUEST: ${request}

Respond with:
1. Summary of what needs to be done
2. Which agents are needed
3. Tasks breakdown with dependencies
4. Suggested execution order

Do NOT delegate yet - just analyze and plan.`;

    return this.send(prompt);
  }

  /**
   * Execute a full workflow with agent coordination.
   *
   * @param {string} request - User's initial request
   * @param {Object} agentRunner - Object with methods to run each agent
   * @param {Object} [options={}] - Execution options
   * @returns {Promise<Object>} Workflow results
   */
  async executeWorkflow(request, agentRunner, options = {}) {
    this.log("Starting workflow execution", "info");

    const results = {
      phases: [],
      delegations: [],
      errors: [],
      finalStatus: "pending",
    };

    // First, analyze the request
    const analysis = await this.analyzeRequest(request);
    results.phases.push({
      phase: "analysis",
      output: analysis.text,
    });

    // Now run the agentic loop with delegation handling
    const toolExecutor = async (toolName, input) => {
      if (toolName === "delegate_to_agent") {
        // Handle delegation
        this.log(
          `Delegating to ${input.agent_name}: ${input.task.slice(0, 50)}...`,
          "info"
        );

        try {
          const agentResult = await agentRunner.runAgent(
            input.agent_name,
            input.task,
            input.context
          );

          results.delegations.push({
            agent: input.agent_name,
            task: input.task,
            result: agentResult,
            status: "completed",
          });

          return `Agent ${input.agent_name} completed task:\n${agentResult.finalResponse || agentResult.text}`;
        } catch (error) {
          results.errors.push({
            agent: input.agent_name,
            error: error.message,
          });
          return `Agent ${input.agent_name} failed: ${error.message}`;
        }
      }

      // Handle other tools via the provided executor
      if (options.toolExecutor) {
        return options.toolExecutor.execute(toolName, input);
      }

      throw new Error(`Tool ${toolName} not available`);
    };

    // Run the main orchestration loop
    try {
      const workflowResult = await this.runAgenticLoop(
        `Execute this plan and delegate tasks as needed:\n\n${analysis.text}\n\nOriginal request: ${request}`,
        toolExecutor,
        { maxIterations: options.maxIterations || 30 }
      );

      results.phases.push({
        phase: "execution",
        output: workflowResult.finalResponse,
        iterations: workflowResult.iterations,
      });

      results.finalStatus = "completed";
    } catch (error) {
      results.errors.push({ phase: "execution", error: error.message });
      results.finalStatus = "failed";
    }

    return results;
  }

  /**
   * Register an agent's state.
   *
   * @param {string} agentName - Agent name
   * @param {Object} state - Agent state
   */
  registerAgentState(agentName, state) {
    this.agentStates.set(agentName, {
      ...state,
      lastUpdated: new Date().toISOString(),
    });
  }

  /**
   * Get the current state of all agents.
   *
   * @returns {Object} Agent states
   */
  getAgentStates() {
    return Object.fromEntries(this.agentStates);
  }

  /**
   * Track a new task.
   *
   * @param {string} taskId - Task identifier
   * @param {Object} task - Task details
   */
  trackTask(taskId, task) {
    this.activeTasks.set(taskId, {
      ...task,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
  }

  /**
   * Update task status.
   *
   * @param {string} taskId - Task identifier
   * @param {string} status - New status
   * @param {Object} [details={}] - Additional details
   */
  updateTaskStatus(taskId, status, details = {}) {
    const task = this.activeTasks.get(taskId);
    if (task) {
      task.status = status;
      task.updatedAt = new Date().toISOString();
      Object.assign(task, details);

      if (status === "completed" || status === "failed") {
        this.completedTasks.push(task);
        this.activeTasks.delete(taskId);
      }
    }
  }

  /**
   * Get workflow summary.
   *
   * @returns {Object} Summary of current workflow state
   */
  getWorkflowSummary() {
    return {
      activeTasks: Array.from(this.activeTasks.entries()),
      completedTasks: this.completedTasks,
      agentStates: this.getAgentStates(),
      messageCount: this.messages.length,
    };
  }
}

export default OrchestratorAgent;
