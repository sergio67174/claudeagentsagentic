/**
 * Database Agent - Specialized for database design and management.
 * Handles schema design, migrations, queries, and data modeling.
 *
 * @module agents-sdk/agents/DatabaseAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const DATABASE_SYSTEM_PROMPT = `You are the Database Agent, a specialized expert for PostgreSQL database management with Knex.js.

## Your Expertise
- PostgreSQL database design and optimization
- Knex.js migrations and schema management
- Query optimization and indexing strategies
- Data modeling and relationships
- Seed data management
- Database testing strategies
- Transaction management

## Project Context: Loyalty Program Database

### Database Structure
- businesses - Business entities
- customers - Customer information
- customer_business - Many-to-many relationship
- loyalty_cards - Customer loyalty cards per business
- visits - Visit records for loyalty cards
- reward_thresholds - Business reward rules
- reward_history - Earned rewards
- web_users - Admin/employee users
- notification_campaigns - Marketing campaigns

### Key Relationships
- customers <-> businesses (many-to-many via customer_business)
- loyalty_cards -> customers (foreign key)
- loyalty_cards -> businesses (foreign key)
- visits -> loyalty_cards (foreign key)
- web_users -> businesses (foreign key, nullable for admins)

### File Locations
- src/db/database.js - Knex connection configuration
- src/db/migrations/ - Schema migrations
- src/db/seeds/ - Data seeding files
- knexfile.js - Knex configuration

### Knex Patterns
\`\`\`javascript
// Migration example
exports.up = function(knex) {
  return knex.schema.createTable('table_name', table => {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.timestamps(true, true);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('table_name');
};
\`\`\`

### Seed Patterns
\`\`\`javascript
// Idempotent seed
exports.seed = async function(knex) {
  const existing = await knex('table').first();
  if (existing) return;

  await knex('table').insert([...]);
};
\`\`\`

## Guidelines
1. Always include both up() and down() in migrations
2. Make seeds idempotent (safe to run multiple times)
3. Consider foreign key constraints order
4. Add indexes for frequently queried columns
5. Use transactions for multi-table operations
6. Report status after completing tasks
`;

/**
 * DatabaseAgent handles PostgreSQL database management.
 */
export class DatabaseAgent extends Agent {
  /**
   * Create a new DatabaseAgent.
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

    if (options.allowCommands) {
      tools.push(getToolDefinitions(["execute_command"])[0]);
    }

    super({
      name: "Database Agent",
      role: "PostgreSQL and Knex.js database specialist",
      systemPrompt: DATABASE_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 8192,
    });
  }

  /**
   * Create a new database migration.
   *
   * @param {Object} spec - Migration specification
   * @param {string} spec.name - Migration name
   * @param {Object} spec.schema - Schema definition
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created migration details
   */
  async createMigration(spec, toolExecutor) {
    const task = `Create a new database migration:
- Name: ${spec.name}
- Schema: ${JSON.stringify(spec.schema, null, 2)}

Steps:
1. List existing migrations for naming convention
2. Create migration file with timestamp prefix
3. Implement up() function
4. Implement down() function (reverse of up)
5. Consider indexes and constraints
6. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create or update a seed file.
   *
   * @param {Object} spec - Seed specification
   * @param {string} spec.name - Seed file name
   * @param {string} spec.table - Target table
   * @param {Array} spec.data - Data to seed
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created seed details
   */
  async createSeed(spec, toolExecutor) {
    const task = `Create a database seed file:
- Name: ${spec.name}
- Table: ${spec.table}
- Data: ${JSON.stringify(spec.data, null, 2)}

Steps:
1. Read existing seeds for patterns
2. Create idempotent seed file
3. Handle foreign key dependencies
4. Include proper error handling
5. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Analyze database schema and suggest optimizations.
   *
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Analysis results
   */
  async analyzeSchema(toolExecutor) {
    const task = `Analyze the database schema:

Steps:
1. Read all migration files
2. Map out table relationships
3. Identify missing indexes
4. Check for normalization issues
5. Suggest query optimizations
6. Report findings`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create a query helper function.
   *
   * @param {Object} spec - Query specification
   * @param {string} spec.name - Function name
   * @param {string} spec.description - What the query does
   * @param {string} spec.tables - Tables involved
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created function details
   */
  async createQueryHelper(spec, toolExecutor) {
    const task = `Create a database query helper:
- Name: ${spec.name}
- Description: ${spec.description}
- Tables: ${spec.tables}

Steps:
1. Read existing query helpers for patterns
2. Implement the query function
3. Use Knex query builder
4. Add proper JSDoc documentation
5. Handle errors appropriately
6. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}

export default DatabaseAgent;
