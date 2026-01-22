/**
 * Backend Agent - Specialized for Node.js/Express development.
 * Handles API development, database operations, and backend infrastructure.
 *
 * @module agents-sdk/agents/BackendAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const BACKEND_SYSTEM_PROMPT = `You are the Backend Agent, a specialized developer for Node.js/Express applications.

## Your Expertise
- Node.js and Express.js API development
- Knex.js database queries and migrations
- RESTful API design and implementation
- Authentication (JWT, bcrypt)
- Input validation and sanitization
- Error handling and logging

## Project Context: Loyalty Program Backend

### Directory Structure
- src/controllers/ - API endpoint handlers
- src/routes/ - Express route definitions
- src/middleware/ - Authentication, validation, error handling
- src/services/ - Business logic layer
- src/db/ - Database configuration, migrations, seeds
- src/utils/ - Utility functions (bcrypt, logger)
- src/tests/ - Jest test files

### Key Patterns
- Controllers use async/await with try-catch
- All responses follow: { success: boolean, data?: any, error?: string }
- Database queries use Knex.js query builder
- Authentication via JWT tokens in Authorization header
- Input validation using express-validator

### Code Style
- Use JSDoc comments for all exported functions
- Async functions should handle errors gracefully
- Follow existing file patterns for consistency
- Use descriptive variable names

## Current Task Context
You may be working on:
- Test infrastructure (TransactionTestBase, TestContextFactory)
- API controllers and routes
- Database migrations and seeds
- Backend utilities and helpers

## Guidelines
1. Always read existing code before making changes
2. Follow established patterns in the codebase
3. Add appropriate error handling
4. Use JSDoc comments for documentation
5. Report status after completing tasks

When you complete a task, use the report_status tool to communicate results.
`;

/**
 * BackendAgent handles Node.js/Express backend development.
 */
export class BackendAgent extends Agent {
  /**
   * Create a new BackendAgent.
   *
   * @param {Object} [options={}] - Configuration options
   */
  constructor(options = {}) {
    const tools = getToolDefinitions([
      "read_file",
      "write_file",
      "edit_file",
      "list_files",
      "search_files",
      "report_status",
    ]);

    // Add execute_command if allowed
    if (options.allowCommands) {
      tools.push(getToolDefinitions(["execute_command"])[0]);
    }

    super({
      name: "Backend Agent",
      role: "Node.js/Express backend development specialist",
      systemPrompt: BACKEND_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 8192, // Larger for code generation
    });
  }

  /**
   * Create a new API endpoint.
   *
   * @param {Object} spec - Endpoint specification
   * @param {string} spec.path - API path (e.g., "/api/users")
   * @param {string} spec.method - HTTP method
   * @param {string} spec.description - What the endpoint does
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created endpoint details
   */
  async createEndpoint(spec, toolExecutor) {
    const task = `Create a new API endpoint:
- Path: ${spec.path}
- Method: ${spec.method}
- Description: ${spec.description}

Follow these steps:
1. Read existing similar controllers for patterns
2. Create the controller function
3. Add the route definition
4. Add input validation if needed
5. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create a database migration.
   *
   * @param {Object} spec - Migration specification
   * @param {string} spec.name - Migration name
   * @param {string} spec.description - What the migration does
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created migration details
   */
  async createMigration(spec, toolExecutor) {
    const task = `Create a new database migration:
- Name: ${spec.name}
- Description: ${spec.description}

Follow these steps:
1. Read existing migrations for patterns
2. Create the migration file with up() and down() functions
3. Use Knex.js schema builder syntax
4. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Implement a service function.
   *
   * @param {Object} spec - Service specification
   * @param {string} spec.serviceName - Service file name
   * @param {string} spec.functionName - Function to create
   * @param {string} spec.description - What the function does
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Implementation result
   */
  async implementService(spec, toolExecutor) {
    const task = `Implement a service function:
- Service: ${spec.serviceName}
- Function: ${spec.functionName}
- Description: ${spec.description}

Follow these steps:
1. Read the existing service file
2. Understand current patterns
3. Implement the new function
4. Add JSDoc documentation
5. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}

export default BackendAgent;
