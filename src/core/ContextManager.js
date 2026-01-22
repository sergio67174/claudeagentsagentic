/**
 * ContextManager - Hybrid context storage using SQLite + Markdown summaries.
 * Provides persistent storage for agent conversations and human-readable summaries.
 *
 * @module agents-sdk/core/ContextManager
 */

import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

/**
 * ContextManager handles persistent storage of agent context.
 * Uses SQLite for full history and Markdown for human-readable summaries.
 */
export class ContextManager {
  /**
   * Create a new ContextManager.
   *
   * @param {Object} config - Configuration options
   * @param {string} [config.dbPath] - Path to SQLite database
   * @param {string} [config.summaryDir] - Directory for markdown summaries
   * @param {string} [config.projectRoot] - Project root directory
   */
  constructor(config = {}) {
    this.projectRoot = config.projectRoot || process.cwd();
    this.dbPath = config.dbPath || path.join(this.projectRoot, ".claude", "context.db");
    this.summaryDir = config.summaryDir || path.join(this.projectRoot, ".claude", "agents");

    // Ensure directories exist
    this.ensureDirectories();

    // Initialize database
    this.db = new Database(this.dbPath);
    this.initializeSchema();
  }

  /**
   * Ensure required directories exist.
   */
  ensureDirectories() {
    const dirs = [
      path.dirname(this.dbPath),
      this.summaryDir,
    ];

    for (const dir of dirs) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  }

  /**
   * Initialize SQLite schema.
   */
  initializeSchema() {
    this.db.exec(`
      -- Sessions track individual agent runs
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT UNIQUE NOT NULL,
        agent_name TEXT NOT NULL,
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        ended_at DATETIME,
        status TEXT DEFAULT 'running',
        task TEXT,
        final_result TEXT
      );

      -- Messages store full conversation history
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        agent_name TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        token_count INTEGER,
        FOREIGN KEY (session_id) REFERENCES sessions(session_id)
      );

      -- Tool calls track all tool executions
      CREATE TABLE IF NOT EXISTS tool_calls (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        agent_name TEXT NOT NULL,
        tool_name TEXT NOT NULL,
        tool_input TEXT,
        tool_output TEXT,
        is_error BOOLEAN DEFAULT 0,
        duration_ms INTEGER,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES sessions(session_id)
      );

      -- Workflows track orchestrated multi-agent workflows
      CREATE TABLE IF NOT EXISTS workflows (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workflow_id TEXT UNIQUE NOT NULL,
        request TEXT NOT NULL,
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        ended_at DATETIME,
        status TEXT DEFAULT 'running',
        duration_ms INTEGER,
        agents_used TEXT,
        final_result TEXT
      );

      -- Agent delegations track handoffs between agents
      CREATE TABLE IF NOT EXISTS delegations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workflow_id TEXT,
        from_agent TEXT NOT NULL,
        to_agent TEXT NOT NULL,
        task TEXT NOT NULL,
        context TEXT,
        result TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (workflow_id) REFERENCES workflows(workflow_id)
      );

      -- Decisions track important architectural/design decisions
      CREATE TABLE IF NOT EXISTS decisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT,
        agent_name TEXT NOT NULL,
        decision_type TEXT,
        description TEXT NOT NULL,
        rationale TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Create indexes for common queries
      CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
      CREATE INDEX IF NOT EXISTS idx_messages_agent ON messages(agent_name);
      CREATE INDEX IF NOT EXISTS idx_tool_calls_session ON tool_calls(session_id);
      CREATE INDEX IF NOT EXISTS idx_tool_calls_agent ON tool_calls(agent_name);
      CREATE INDEX IF NOT EXISTS idx_sessions_agent ON sessions(agent_name);
    `);
  }

  /**
   * Generate a unique session ID.
   *
   * @param {string} agentName - Agent name
   * @returns {string} Unique session ID
   */
  generateSessionId(agentName) {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${agentName}-${timestamp}-${random}`;
  }

  /**
   * Start a new session for an agent.
   *
   * @param {string} agentName - Agent name
   * @param {string} task - Task description
   * @returns {string} Session ID
   */
  startSession(agentName, task) {
    const sessionId = this.generateSessionId(agentName);

    const stmt = this.db.prepare(`
      INSERT INTO sessions (session_id, agent_name, task)
      VALUES (?, ?, ?)
    `);

    stmt.run(sessionId, agentName, task);
    return sessionId;
  }

  /**
   * End a session.
   *
   * @param {string} sessionId - Session ID
   * @param {string} status - Final status (completed, failed, stopped)
   * @param {string} [result] - Final result summary
   */
  endSession(sessionId, status, result = null) {
    const stmt = this.db.prepare(`
      UPDATE sessions
      SET ended_at = CURRENT_TIMESTAMP, status = ?, final_result = ?
      WHERE session_id = ?
    `);

    stmt.run(status, result, sessionId);
  }

  /**
   * Save a message to the database.
   *
   * @param {string} sessionId - Session ID
   * @param {string} agentName - Agent name
   * @param {string} role - Message role (user, assistant, tool_result)
   * @param {string|Object} content - Message content
   * @param {number} [tokenCount] - Token count
   */
  saveMessage(sessionId, agentName, role, content, tokenCount = null) {
    const contentStr = typeof content === "string" ? content : JSON.stringify(content);

    const stmt = this.db.prepare(`
      INSERT INTO messages (session_id, agent_name, role, content, token_count)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(sessionId, agentName, role, contentStr, tokenCount);
  }

  /**
   * Save a tool call to the database.
   *
   * @param {string} sessionId - Session ID
   * @param {string} agentName - Agent name
   * @param {string} toolName - Tool name
   * @param {Object} input - Tool input
   * @param {string|Object} output - Tool output
   * @param {boolean} isError - Whether the tool call resulted in an error
   * @param {number} [durationMs] - Execution duration in milliseconds
   */
  saveToolCall(sessionId, agentName, toolName, input, output, isError = false, durationMs = null) {
    const stmt = this.db.prepare(`
      INSERT INTO tool_calls (session_id, agent_name, tool_name, tool_input, tool_output, is_error, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      sessionId,
      agentName,
      toolName,
      JSON.stringify(input),
      typeof output === "string" ? output : JSON.stringify(output),
      isError ? 1 : 0,
      durationMs
    );
  }

  /**
   * Start a new workflow.
   *
   * @param {string} request - User request
   * @returns {string} Workflow ID
   */
  startWorkflow(request) {
    const workflowId = `workflow-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

    const stmt = this.db.prepare(`
      INSERT INTO workflows (workflow_id, request)
      VALUES (?, ?)
    `);

    stmt.run(workflowId, request);
    return workflowId;
  }

  /**
   * End a workflow.
   *
   * @param {string} workflowId - Workflow ID
   * @param {string} status - Final status
   * @param {Array<string>} agentsUsed - Agents that participated
   * @param {string} [result] - Final result
   */
  endWorkflow(workflowId, status, agentsUsed, result = null) {
    const stmt = this.db.prepare(`
      UPDATE workflows
      SET ended_at = CURRENT_TIMESTAMP,
          status = ?,
          duration_ms = (strftime('%s', 'now') - strftime('%s', started_at)) * 1000,
          agents_used = ?,
          final_result = ?
      WHERE workflow_id = ?
    `);

    stmt.run(status, JSON.stringify(agentsUsed), result, workflowId);
  }

  /**
   * Record a delegation between agents.
   *
   * @param {string} workflowId - Workflow ID
   * @param {string} fromAgent - Delegating agent
   * @param {string} toAgent - Receiving agent
   * @param {string} task - Delegated task
   * @param {string} [context] - Additional context
   * @param {string} [result] - Delegation result
   */
  recordDelegation(workflowId, fromAgent, toAgent, task, context = null, result = null) {
    const stmt = this.db.prepare(`
      INSERT INTO delegations (workflow_id, from_agent, to_agent, task, context, result)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(workflowId, fromAgent, toAgent, task, context, result);
  }

  /**
   * Record an important decision.
   *
   * @param {string} sessionId - Session ID (optional)
   * @param {string} agentName - Agent name
   * @param {string} decisionType - Type of decision (architecture, implementation, etc.)
   * @param {string} description - Decision description
   * @param {string} [rationale] - Reasoning behind the decision
   */
  recordDecision(sessionId, agentName, decisionType, description, rationale = null) {
    const stmt = this.db.prepare(`
      INSERT INTO decisions (session_id, agent_name, decision_type, description, rationale)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(sessionId, agentName, decisionType, description, rationale);
  }

  /**
   * Get recent messages for an agent (for context restoration).
   *
   * @param {string} agentName - Agent name
   * @param {number} [limit=50] - Maximum messages to retrieve
   * @returns {Array} Recent messages
   */
  getRecentMessages(agentName, limit = 50) {
    const stmt = this.db.prepare(`
      SELECT role, content, timestamp
      FROM messages
      WHERE agent_name = ?
      ORDER BY timestamp DESC
      LIMIT ?
    `);

    const rows = stmt.all(agentName, limit);
    return rows.reverse().map(row => ({
      role: row.role,
      content: this.parseContent(row.content),
      timestamp: row.timestamp,
    }));
  }

  /**
   * Get messages from the last session for an agent.
   *
   * @param {string} agentName - Agent name
   * @returns {Array} Messages from last session
   */
  getLastSessionMessages(agentName) {
    const sessionStmt = this.db.prepare(`
      SELECT session_id FROM sessions
      WHERE agent_name = ?
      ORDER BY started_at DESC
      LIMIT 1
    `);

    const session = sessionStmt.get(agentName);
    if (!session) return [];

    const msgStmt = this.db.prepare(`
      SELECT role, content, timestamp
      FROM messages
      WHERE session_id = ?
      ORDER BY timestamp ASC
    `);

    return msgStmt.all(session.session_id).map(row => ({
      role: row.role,
      content: this.parseContent(row.content),
      timestamp: row.timestamp,
    }));
  }

  /**
   * Parse content from database (handles JSON).
   *
   * @param {string} content - Content string
   * @returns {string|Object} Parsed content
   */
  parseContent(content) {
    try {
      return JSON.parse(content);
    } catch {
      return content;
    }
  }

  /**
   * Get tool call statistics for an agent.
   *
   * @param {string} agentName - Agent name
   * @returns {Object} Tool call statistics
   */
  getToolStats(agentName) {
    const stmt = this.db.prepare(`
      SELECT
        tool_name,
        COUNT(*) as call_count,
        SUM(CASE WHEN is_error = 1 THEN 1 ELSE 0 END) as error_count,
        AVG(duration_ms) as avg_duration_ms
      FROM tool_calls
      WHERE agent_name = ?
      GROUP BY tool_name
      ORDER BY call_count DESC
    `);

    return stmt.all(agentName);
  }

  /**
   * Get recent errors for an agent.
   *
   * @param {string} agentName - Agent name
   * @param {number} [limit=10] - Maximum errors to retrieve
   * @returns {Array} Recent errors
   */
  getRecentErrors(agentName, limit = 10) {
    const stmt = this.db.prepare(`
      SELECT tool_name, tool_input, tool_output, timestamp
      FROM tool_calls
      WHERE agent_name = ? AND is_error = 1
      ORDER BY timestamp DESC
      LIMIT ?
    `);

    return stmt.all(agentName, limit);
  }

  /**
   * Get workflow summary.
   *
   * @param {string} workflowId - Workflow ID
   * @returns {Object} Workflow summary
   */
  getWorkflowSummary(workflowId) {
    const workflowStmt = this.db.prepare(`
      SELECT * FROM workflows WHERE workflow_id = ?
    `);
    const workflow = workflowStmt.get(workflowId);

    if (!workflow) return null;

    const delegationsStmt = this.db.prepare(`
      SELECT * FROM delegations WHERE workflow_id = ? ORDER BY timestamp ASC
    `);
    const delegations = delegationsStmt.all(workflowId);

    return {
      ...workflow,
      agents_used: workflow.agents_used ? JSON.parse(workflow.agents_used) : [],
      delegations,
    };
  }

  /**
   * Generate markdown summary for an agent.
   *
   * @param {string} agentName - Agent name
   * @returns {string} Markdown summary
   */
  generateAgentSummary(agentName) {
    // Get recent sessions
    const sessionsStmt = this.db.prepare(`
      SELECT session_id, task, started_at, ended_at, status, final_result
      FROM sessions
      WHERE agent_name = ?
      ORDER BY started_at DESC
      LIMIT 10
    `);
    const sessions = sessionsStmt.all(agentName);

    // Get tool stats
    const toolStats = this.getToolStats(agentName);

    // Get recent errors
    const recentErrors = this.getRecentErrors(agentName, 5);

    // Get recent decisions
    const decisionsStmt = this.db.prepare(`
      SELECT decision_type, description, rationale, timestamp
      FROM decisions
      WHERE agent_name = ?
      ORDER BY timestamp DESC
      LIMIT 10
    `);
    const decisions = decisionsStmt.all(agentName);

    // Build markdown
    let md = `# ${agentName} - Context Summary\n\n`;
    md += `**Generated:** ${new Date().toISOString()}\n\n`;

    // Recent Sessions
    md += `## Recent Sessions\n\n`;
    if (sessions.length === 0) {
      md += `No sessions recorded yet.\n\n`;
    } else {
      for (const session of sessions) {
        md += `### ${session.started_at}\n`;
        md += `- **Task:** ${session.task || "N/A"}\n`;
        md += `- **Status:** ${session.status}\n`;
        if (session.final_result) {
          md += `- **Result:** ${session.final_result.slice(0, 200)}${session.final_result.length > 200 ? "..." : ""}\n`;
        }
        md += `\n`;
      }
    }

    // Tool Usage
    md += `## Tool Usage Statistics\n\n`;
    if (toolStats.length === 0) {
      md += `No tool calls recorded yet.\n\n`;
    } else {
      md += `| Tool | Calls | Errors | Avg Duration |\n`;
      md += `|------|-------|--------|-------------|\n`;
      for (const stat of toolStats) {
        md += `| ${stat.tool_name} | ${stat.call_count} | ${stat.error_count} | ${stat.avg_duration_ms ? Math.round(stat.avg_duration_ms) + "ms" : "N/A"} |\n`;
      }
      md += `\n`;
    }

    // Recent Errors
    if (recentErrors.length > 0) {
      md += `## Recent Errors\n\n`;
      for (const error of recentErrors) {
        md += `### ${error.timestamp} - ${error.tool_name}\n`;
        md += `\`\`\`\n${error.tool_output.slice(0, 500)}\n\`\`\`\n\n`;
      }
    }

    // Decisions
    if (decisions.length > 0) {
      md += `## Recent Decisions\n\n`;
      for (const decision of decisions) {
        md += `### ${decision.decision_type || "General"} (${decision.timestamp})\n`;
        md += `${decision.description}\n`;
        if (decision.rationale) {
          md += `> **Rationale:** ${decision.rationale}\n`;
        }
        md += `\n`;
      }
    }

    return md;
  }

  /**
   * Save markdown summary to file.
   *
   * @param {string} agentName - Agent name
   */
  saveSummary(agentName) {
    const summary = this.generateAgentSummary(agentName);
    const agentDir = path.join(this.summaryDir, agentName.toLowerCase().replace(/\s+/g, "-"));

    if (!fs.existsSync(agentDir)) {
      fs.mkdirSync(agentDir, { recursive: true });
    }

    const summaryPath = path.join(agentDir, "context.md");
    fs.writeFileSync(summaryPath, summary, "utf8");

    return summaryPath;
  }

  /**
   * Save all agent summaries.
   *
   * @param {Array<string>} agentNames - List of agent names
   */
  saveAllSummaries(agentNames) {
    for (const agentName of agentNames) {
      this.saveSummary(agentName);
    }
  }

  /**
   * Get global project summary.
   *
   * @returns {string} Markdown summary
   */
  generateProjectSummary() {
    // Get workflow stats
    const workflowStats = this.db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
        AVG(duration_ms) as avg_duration_ms
      FROM workflows
    `).get();

    // Get agent activity
    const agentActivity = this.db.prepare(`
      SELECT
        agent_name,
        COUNT(DISTINCT session_id) as sessions,
        COUNT(*) as messages
      FROM messages
      GROUP BY agent_name
      ORDER BY messages DESC
    `).all();

    // Get recent workflows
    const recentWorkflows = this.db.prepare(`
      SELECT workflow_id, request, status, duration_ms, agents_used, started_at
      FROM workflows
      ORDER BY started_at DESC
      LIMIT 5
    `).all();

    let md = `# Project Context Summary\n\n`;
    md += `**Generated:** ${new Date().toISOString()}\n\n`;

    // Workflow Stats
    md += `## Workflow Statistics\n\n`;
    md += `- **Total Workflows:** ${workflowStats.total || 0}\n`;
    md += `- **Completed:** ${workflowStats.completed || 0}\n`;
    md += `- **Failed:** ${workflowStats.failed || 0}\n`;
    md += `- **Avg Duration:** ${workflowStats.avg_duration_ms ? Math.round(workflowStats.avg_duration_ms) + "ms" : "N/A"}\n\n`;

    // Agent Activity
    md += `## Agent Activity\n\n`;
    md += `| Agent | Sessions | Messages |\n`;
    md += `|-------|----------|----------|\n`;
    for (const agent of agentActivity) {
      md += `| ${agent.agent_name} | ${agent.sessions} | ${agent.messages} |\n`;
    }
    md += `\n`;

    // Recent Workflows
    md += `## Recent Workflows\n\n`;
    for (const wf of recentWorkflows) {
      md += `### ${wf.started_at}\n`;
      md += `- **Request:** ${wf.request.slice(0, 100)}${wf.request.length > 100 ? "..." : ""}\n`;
      md += `- **Status:** ${wf.status}\n`;
      md += `- **Duration:** ${wf.duration_ms ? wf.duration_ms + "ms" : "N/A"}\n`;
      md += `- **Agents:** ${wf.agents_used || "N/A"}\n\n`;
    }

    return md;
  }

  /**
   * Save project summary to file.
   */
  saveProjectSummary() {
    const summary = this.generateProjectSummary();
    const summaryPath = path.join(this.summaryDir, "..", "project-context.md");
    fs.writeFileSync(summaryPath, summary, "utf8");
    return summaryPath;
  }

  /**
   * Close the database connection.
   */
  close() {
    this.db.close();
  }
}

export default ContextManager;
