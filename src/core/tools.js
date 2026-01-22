/**
 * Tool definitions for the multi-agent system.
 * These tools allow agents to interact with the filesystem and execute tasks.
 *
 * @module agents-sdk/core/tools
 */

import fs from "fs/promises";
import path from "path";
import { glob } from "glob";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

/**
 * Tool definitions in Claude API format.
 * These are passed to the Claude API to enable tool use.
 */
export const toolDefinitions = {
  read_file: {
    name: "read_file",
    description:
      "Read the contents of a file at the specified path. Returns the file contents as a string.",
    input_schema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "The absolute or relative path to the file to read",
        },
      },
      required: ["file_path"],
    },
  },

  write_file: {
    name: "write_file",
    description:
      "Write content to a file at the specified path. Creates the file if it doesn't exist, or overwrites if it does.",
    input_schema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "The absolute or relative path to the file to write",
        },
        content: {
          type: "string",
          description: "The content to write to the file",
        },
      },
      required: ["file_path", "content"],
    },
  },

  edit_file: {
    name: "edit_file",
    description:
      "Replace a specific string in a file with new content. Use for precise edits.",
    input_schema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "The path to the file to edit",
        },
        old_string: {
          type: "string",
          description: "The exact string to find and replace",
        },
        new_string: {
          type: "string",
          description: "The string to replace it with",
        },
      },
      required: ["file_path", "old_string", "new_string"],
    },
  },

  list_files: {
    name: "list_files",
    description:
      "List files matching a glob pattern. Returns an array of file paths.",
    input_schema: {
      type: "object",
      properties: {
        pattern: {
          type: "string",
          description:
            'Glob pattern to match files (e.g., "**/*.js", "src/**/*.test.js")',
        },
        cwd: {
          type: "string",
          description: "Working directory to search from (optional)",
        },
      },
      required: ["pattern"],
    },
  },

  search_files: {
    name: "search_files",
    description:
      "Search for a text pattern in files. Returns matching lines with file paths and line numbers.",
    input_schema: {
      type: "object",
      properties: {
        pattern: {
          type: "string",
          description: "Text or regex pattern to search for",
        },
        file_pattern: {
          type: "string",
          description: 'Glob pattern for files to search (e.g., "**/*.js")',
        },
        cwd: {
          type: "string",
          description: "Working directory to search from (optional)",
        },
      },
      required: ["pattern", "file_pattern"],
    },
  },

  execute_command: {
    name: "execute_command",
    description:
      "Execute a shell command and return the output. Use with caution.",
    input_schema: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The shell command to execute",
        },
        cwd: {
          type: "string",
          description: "Working directory to execute from (optional)",
        },
        timeout: {
          type: "number",
          description: "Timeout in milliseconds (default: 30000)",
        },
      },
      required: ["command"],
    },
  },

  delegate_to_agent: {
    name: "delegate_to_agent",
    description:
      "Delegate a task to another specialized agent. Use this to hand off work to the appropriate agent.",
    input_schema: {
      type: "object",
      properties: {
        agent_name: {
          type: "string",
          description:
            "Name of the agent to delegate to (backend, testing, frontend, database)",
          enum: ["backend", "testing", "frontend", "database"],
        },
        task: {
          type: "string",
          description: "Detailed description of the task to delegate",
        },
        context: {
          type: "string",
          description: "Additional context or files relevant to the task",
        },
        priority: {
          type: "string",
          description: "Task priority",
          enum: ["low", "medium", "high", "critical"],
        },
      },
      required: ["agent_name", "task"],
    },
  },

  report_status: {
    name: "report_status",
    description:
      "Report task status back to the orchestrator. Use to communicate progress or completion.",
    input_schema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          description: "Current status",
          enum: ["in_progress", "completed", "blocked", "failed"],
        },
        message: {
          type: "string",
          description: "Status message with details",
        },
        artifacts: {
          type: "array",
          items: { type: "string" },
          description: "List of files created or modified",
        },
      },
      required: ["status", "message"],
    },
  },

  ask_user: {
    name: "ask_user",
    description:
      "Ask the user a question when clarification is needed. Pauses execution until answered.",
    input_schema: {
      type: "object",
      properties: {
        question: {
          type: "string",
          description: "The question to ask the user",
        },
        options: {
          type: "array",
          items: { type: "string" },
          description: "Optional list of choices for the user",
        },
      },
      required: ["question"],
    },
  },
};

/**
 * Get tool definitions as an array for the Claude API.
 *
 * @param {Array<string>} [toolNames] - Specific tools to include (optional)
 * @returns {Array} Tool definitions array
 */
export function getToolDefinitions(toolNames = null) {
  if (toolNames) {
    return toolNames
      .filter((name) => toolDefinitions[name])
      .map((name) => toolDefinitions[name]);
  }
  return Object.values(toolDefinitions);
}

/**
 * Tool executor - executes tools and returns results.
 */
export class ToolExecutor {
  /**
   * Create a new ToolExecutor.
   *
   * @param {Object} options - Executor options
   * @param {string} [options.workingDir=process.cwd()] - Base working directory
   * @param {boolean} [options.allowCommands=false] - Whether to allow shell commands
   * @param {Function} [options.onUserQuestion] - Handler for user questions
   * @param {Function} [options.onDelegation] - Handler for agent delegation
   */
  constructor(options = {}) {
    this.workingDir = options.workingDir || process.cwd();
    this.allowCommands = options.allowCommands || false;
    this.onUserQuestion = options.onUserQuestion || null;
    this.onDelegation = options.onDelegation || null;
    this.statusReports = [];
  }

  /**
   * Execute a tool by name.
   *
   * @param {string} toolName - Name of the tool
   * @param {Object} input - Tool input parameters
   * @returns {Promise<string>} Tool result
   */
  async execute(toolName, input) {
    const handlers = {
      read_file: () => this.readFile(input),
      write_file: () => this.writeFile(input),
      edit_file: () => this.editFile(input),
      list_files: () => this.listFiles(input),
      search_files: () => this.searchFiles(input),
      execute_command: () => this.executeCommand(input),
      delegate_to_agent: () => this.delegateToAgent(input),
      report_status: () => this.reportStatus(input),
      ask_user: () => this.askUser(input),
    };

    const handler = handlers[toolName];
    if (!handler) {
      throw new Error(`Unknown tool: ${toolName}`);
    }

    return handler();
  }

  /**
   * Resolve a path relative to the working directory.
   *
   * @param {string} filePath - File path
   * @returns {string} Resolved absolute path
   */
  resolvePath(filePath) {
    if (path.isAbsolute(filePath)) {
      return filePath;
    }
    return path.join(this.workingDir, filePath);
  }

  /**
   * Read a file.
   */
  async readFile(input) {
    const filePath = this.resolvePath(input.file_path);
    try {
      const content = await fs.readFile(filePath, "utf-8");
      return content;
    } catch (error) {
      throw new Error(`Failed to read file ${filePath}: ${error.message}`);
    }
  }

  /**
   * Write a file.
   */
  async writeFile(input) {
    const filePath = this.resolvePath(input.file_path);
    try {
      // Ensure directory exists
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, input.content, "utf-8");
      return `Successfully wrote to ${filePath}`;
    } catch (error) {
      throw new Error(`Failed to write file ${filePath}: ${error.message}`);
    }
  }

  /**
   * Edit a file by replacing text.
   */
  async editFile(input) {
    const filePath = this.resolvePath(input.file_path);
    try {
      const content = await fs.readFile(filePath, "utf-8");
      if (!content.includes(input.old_string)) {
        throw new Error(`Could not find the specified text in ${filePath}`);
      }
      const newContent = content.replace(input.old_string, input.new_string);
      await fs.writeFile(filePath, newContent, "utf-8");
      return `Successfully edited ${filePath}`;
    } catch (error) {
      throw new Error(`Failed to edit file ${filePath}: ${error.message}`);
    }
  }

  /**
   * List files matching a pattern.
   */
  async listFiles(input) {
    const cwd = input.cwd ? this.resolvePath(input.cwd) : this.workingDir;
    try {
      const files = await glob(input.pattern, { cwd, nodir: true });
      return JSON.stringify(files, null, 2);
    } catch (error) {
      throw new Error(`Failed to list files: ${error.message}`);
    }
  }

  /**
   * Search for text in files.
   */
  async searchFiles(input) {
    const cwd = input.cwd ? this.resolvePath(input.cwd) : this.workingDir;
    try {
      const files = await glob(input.file_pattern, { cwd, nodir: true });
      const results = [];

      for (const file of files.slice(0, 50)) {
        // Limit to 50 files
        const filePath = path.join(cwd, file);
        try {
          const content = await fs.readFile(filePath, "utf-8");
          const lines = content.split("\n");
          const regex = new RegExp(input.pattern, "gi");

          lines.forEach((line, index) => {
            if (regex.test(line)) {
              results.push({
                file,
                line: index + 1,
                content: line.trim().slice(0, 200),
              });
            }
          });
        } catch {
          // Skip files that can't be read
        }
      }

      return JSON.stringify(results.slice(0, 100), null, 2); // Limit results
    } catch (error) {
      throw new Error(`Failed to search files: ${error.message}`);
    }
  }

  /**
   * Execute a shell command.
   */
  async executeCommand(input) {
    if (!this.allowCommands) {
      throw new Error(
        "Command execution is disabled. Enable with allowCommands: true"
      );
    }

    const cwd = input.cwd ? this.resolvePath(input.cwd) : this.workingDir;
    const timeout = input.timeout || 30000;

    try {
      const { stdout, stderr } = await execAsync(input.command, {
        cwd,
        timeout,
        maxBuffer: 1024 * 1024 * 10, // 10MB
      });
      return stdout || stderr || "Command completed with no output";
    } catch (error) {
      throw new Error(`Command failed: ${error.message}`);
    }
  }

  /**
   * Delegate to another agent.
   */
  async delegateToAgent(input) {
    if (!this.onDelegation) {
      throw new Error("Delegation handler not configured");
    }

    return this.onDelegation(input);
  }

  /**
   * Report status.
   */
  async reportStatus(input) {
    this.statusReports.push({
      ...input,
      timestamp: new Date().toISOString(),
    });
    return `Status reported: ${input.status} - ${input.message}`;
  }

  /**
   * Ask the user a question.
   */
  async askUser(input) {
    if (!this.onUserQuestion) {
      throw new Error("User question handler not configured");
    }

    return this.onUserQuestion(input);
  }

  /**
   * Get all status reports.
   */
  getStatusReports() {
    return [...this.statusReports];
  }
}

export default { toolDefinitions, getToolDefinitions, ToolExecutor };
