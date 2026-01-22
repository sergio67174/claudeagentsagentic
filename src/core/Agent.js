/**
 * Base Agent class for the multi-agent system.
 * Each agent runs as an independent Claude instance with specific capabilities.
 *
 * @module agents-sdk/core/Agent
 */

import Anthropic from "@anthropic-ai/sdk";
import chalk from "chalk";

/**
 * Base Agent class that all specialized agents extend.
 * Handles communication with Claude API and tool execution.
 */
export class Agent {
  /**
   * Create a new Agent instance.
   *
   * @param {Object} config - Agent configuration
   * @param {string} config.name - Agent name (e.g., "Backend Agent")
   * @param {string} config.role - Agent role description
   * @param {string} config.systemPrompt - System prompt defining agent behavior
   * @param {string} [config.model="claude-sonnet-4-20250514"] - Claude model to use
   * @param {Array} [config.tools=[]] - Tools available to this agent
   * @param {number} [config.maxTokens=4096] - Max tokens per response
   * @param {Object} [config.contextManager] - ContextManager for persistence
   * @param {boolean} [config.restoreContext=false] - Whether to restore previous context
   */
  constructor(config) {
    this.name = config.name;
    this.role = config.role;
    this.systemPrompt = config.systemPrompt;
    this.model = config.model || "claude-sonnet-4-20250514";
    this.tools = config.tools || [];
    this.maxTokens = config.maxTokens || 4096;

    // Initialize Anthropic client
    this.client = new Anthropic();

    // Context management
    this.contextManager = config.contextManager || null;
    this.sessionId = null;

    // Conversation history for this agent
    this.messages = [];

    // Optionally restore context from previous session
    if (config.restoreContext && this.contextManager) {
      this.restoreContext();
    }

    // Execution state
    this.isRunning = false;
    this.taskQueue = [];
  }

  /**
   * Restore context from previous session.
   *
   * @param {boolean} [useLastSession=true] - Use last session or recent messages
   */
  restoreContext(useLastSession = true) {
    if (!this.contextManager) return;

    try {
      const messages = useLastSession
        ? this.contextManager.getLastSessionMessages(this.name)
        : this.contextManager.getRecentMessages(this.name);

      if (messages.length > 0) {
        this.messages = messages.map(m => ({
          role: m.role,
          content: m.content,
        }));
        this.log(`Restored ${messages.length} messages from previous context`, "info");
      }
    } catch (error) {
      this.log(`Failed to restore context: ${error.message}`, "warn");
    }
  }

  /**
   * Log a message with agent context.
   *
   * @param {string} message - Message to log
   * @param {string} [level="info"] - Log level (info, success, warn, error)
   */
  log(message, level = "info") {
    const prefix = chalk.blue(`[${this.name}]`);
    const colors = {
      info: chalk.white,
      success: chalk.green,
      warn: chalk.yellow,
      error: chalk.red,
    };
    console.log(`${prefix} ${colors[level](message)}`);
  }

  /**
   * Send a message to the agent and get a response.
   *
   * @param {string} userMessage - Message to send
   * @param {Object} [options={}] - Options
   * @param {boolean} [options.stream=false] - Whether to stream the response
   * @returns {Promise<Object>} Agent response with content and tool calls
   */
  async send(userMessage, options = {}) {
    this.messages.push({
      role: "user",
      content: userMessage,
    });

    // Persist user message
    if (this.contextManager && this.sessionId) {
      this.contextManager.saveMessage(this.sessionId, this.name, "user", userMessage);
    }

    this.log(`Processing: ${userMessage.slice(0, 100)}...`);

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        system: this.systemPrompt,
        tools: this.tools.length > 0 ? this.tools : undefined,
        messages: this.messages,
      });

      // Extract text content
      const textContent = response.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("\n");

      // Extract tool use
      const toolUse = response.content.filter(
        (block) => block.type === "tool_use"
      );

      // Add assistant response to history
      this.messages.push({
        role: "assistant",
        content: response.content,
      });

      // Persist assistant message
      if (this.contextManager && this.sessionId) {
        this.contextManager.saveMessage(
          this.sessionId,
          this.name,
          "assistant",
          response.content,
          response.usage?.output_tokens
        );
      }

      return {
        text: textContent,
        toolCalls: toolUse,
        stopReason: response.stop_reason,
        usage: response.usage,
      };
    } catch (error) {
      this.log(`Error: ${error.message}`, "error");
      throw error;
    }
  }

  /**
   * Execute a tool and return the result.
   *
   * @param {string} toolName - Name of the tool to execute
   * @param {Object} toolInput - Tool input parameters
   * @returns {Promise<string>} Tool execution result
   */
  async executeTool(toolName, toolInput) {
    this.log(`Executing tool: ${toolName}`, "info");

    // Tool execution is handled by the ToolExecutor
    // This is a placeholder - actual implementation delegates to ToolExecutor
    throw new Error(`Tool execution must be handled by ToolExecutor`);
  }

  /**
   * Run an agentic loop until task completion.
   * Continuously processes tool calls until the agent stops.
   *
   * @param {string} task - Initial task description
   * @param {Function} toolExecutor - Function to execute tools
   * @param {Object} [options={}] - Options
   * @param {number} [options.maxIterations=20] - Max loop iterations
   * @returns {Promise<Object>} Final result with all outputs
   */
  async runAgenticLoop(task, toolExecutor, options = {}) {
    const maxIterations = options.maxIterations || 20;
    let iteration = 0;
    const results = [];

    this.isRunning = true;
    this.log(`Starting agentic loop for task: ${task.slice(0, 80)}...`, "info");

    // Start a session for context persistence
    if (this.contextManager) {
      this.sessionId = this.contextManager.startSession(this.name, task);
      this.log(`Started session: ${this.sessionId}`, "info");
    }

    let response = await this.send(task);
    results.push({ type: "response", content: response.text });

    while (
      this.isRunning &&
      iteration < maxIterations &&
      response.stopReason === "tool_use"
    ) {
      iteration++;
      this.log(`Iteration ${iteration}/${maxIterations}`, "info");

      // Process each tool call
      const toolResults = [];
      for (const toolCall of response.toolCalls) {
        const startTime = Date.now();
        try {
          const result = await toolExecutor(toolCall.name, toolCall.input);
          const duration = Date.now() - startTime;

          toolResults.push({
            type: "tool_result",
            tool_use_id: toolCall.id,
            content: typeof result === "string" ? result : JSON.stringify(result),
          });
          results.push({
            type: "tool",
            name: toolCall.name,
            input: toolCall.input,
            output: result,
          });

          // Persist tool call
          if (this.contextManager && this.sessionId) {
            this.contextManager.saveToolCall(
              this.sessionId,
              this.name,
              toolCall.name,
              toolCall.input,
              result,
              false,
              duration
            );
          }
        } catch (error) {
          const duration = Date.now() - startTime;

          toolResults.push({
            type: "tool_result",
            tool_use_id: toolCall.id,
            content: `Error: ${error.message}`,
            is_error: true,
          });
          results.push({
            type: "tool_error",
            name: toolCall.name,
            error: error.message,
          });

          // Persist failed tool call
          if (this.contextManager && this.sessionId) {
            this.contextManager.saveToolCall(
              this.sessionId,
              this.name,
              toolCall.name,
              toolCall.input,
              error.message,
              true,
              duration
            );
          }
        }
      }

      // Add tool results to messages
      this.messages.push({
        role: "user",
        content: toolResults,
      });

      // Persist tool results message
      if (this.contextManager && this.sessionId) {
        this.contextManager.saveMessage(this.sessionId, this.name, "tool_result", toolResults);
      }

      // Get next response
      response = await this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        system: this.systemPrompt,
        tools: this.tools.length > 0 ? this.tools : undefined,
        messages: this.messages,
      });

      // Process response
      const textContent = response.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("\n");

      const toolUse = response.content.filter(
        (block) => block.type === "tool_use"
      );

      this.messages.push({
        role: "assistant",
        content: response.content,
      });

      // Persist assistant response
      if (this.contextManager && this.sessionId) {
        this.contextManager.saveMessage(this.sessionId, this.name, "assistant", response.content);
      }

      response = {
        text: textContent,
        toolCalls: toolUse,
        stopReason: response.stop_reason,
      };

      if (textContent) {
        results.push({ type: "response", content: textContent });
      }
    }

    this.isRunning = false;
    this.log(`Completed after ${iteration} iterations`, "success");

    // End the session
    if (this.contextManager && this.sessionId) {
      const status = iteration >= maxIterations ? "max_iterations" : "completed";
      this.contextManager.endSession(this.sessionId, status, response.text);

      // Generate and save summary
      this.contextManager.saveSummary(this.name);
    }

    return {
      sessionId: this.sessionId,
      iterations: iteration,
      results,
      finalResponse: response.text,
    };
  }

  /**
   * Stop the agent's current task.
   */
  stop() {
    this.isRunning = false;
    this.log("Stopping...", "warn");

    // End session if running
    if (this.contextManager && this.sessionId) {
      this.contextManager.endSession(this.sessionId, "stopped");
    }
  }

  /**
   * Reset the agent's conversation history.
   *
   * @param {boolean} [clearSession=true] - Whether to clear the session ID
   */
  reset(clearSession = true) {
    this.messages = [];
    this.isRunning = false;
    if (clearSession) {
      this.sessionId = null;
    }
    this.log("Reset conversation history", "info");
  }

  /**
   * Record an important decision made by this agent.
   *
   * @param {string} decisionType - Type (architecture, implementation, bugfix, etc.)
   * @param {string} description - What was decided
   * @param {string} [rationale] - Why this decision was made
   */
  recordDecision(decisionType, description, rationale = null) {
    if (this.contextManager) {
      this.contextManager.recordDecision(
        this.sessionId,
        this.name,
        decisionType,
        description,
        rationale
      );
      this.log(`Recorded decision: ${description.slice(0, 50)}...`, "info");
    }
  }

  /**
   * Set the context manager (for late binding).
   *
   * @param {Object} contextManager - ContextManager instance
   */
  setContextManager(contextManager) {
    this.contextManager = contextManager;
  }

  /**
   * Get a summary of the agent's state.
   *
   * @returns {Object} Agent state summary
   */
  getState() {
    return {
      name: this.name,
      role: this.role,
      model: this.model,
      isRunning: this.isRunning,
      sessionId: this.sessionId,
      messageCount: this.messages.length,
      toolCount: this.tools.length,
      hasContextManager: !!this.contextManager,
    };
  }
}

export default Agent;
