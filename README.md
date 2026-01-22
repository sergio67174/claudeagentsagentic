# Loyalty Project Multi-Agent System

A true multi-agent system built on the Claude Agent SDK for the Loyalty Project.

## Features

- **8 Specialized Agents**: Each with deep domain expertise
- **Orchestrator Coordination**: Automatic task delegation and workflow management
- **MCP Integration**: Connect to Playwright, GitHub, and other MCP servers
- **CLI Interface**: Run agents from the command line
- **Extensible**: Easy to add new agents or customize existing ones

## Installation

```bash
cd agents-sdk
npm install
```

### Environment Setup

Create a `.env` file in the root or `agents-sdk` directory:

```env
ANTHROPIC_API_KEY=your-api-key-here
```

## Available Agents

| Agent | Aliases | Description |
|-------|---------|-------------|
| **orchestrator** | - | Central coordinator that analyzes tasks and delegates to specialized agents |
| **backend** | be | Node.js/Express backend development specialist |
| **testing** | test, qa | Jest testing, Playwright UI debugging, and QA specialist |
| **frontend** | fe | React frontend development specialist |
| **database** | db | PostgreSQL and Knex.js database specialist |
| **mobile** | mobile-integration | Mobile wallet passes (Apple/Google) and app integration |
| **codereview** | code-review | Code quality and PR review specialist |
| **devops** | ci-cd, cicd | CI/CD pipelines, GitHub Actions, and deployment specialist |

## CLI Usage

### Run Orchestrated Workflow

```bash
# Interactive mode - prompts for task
npm run cli orchestrate

# With task directly
npm run cli orchestrate "Migrate test files to new transaction-based pattern"

# With options
npm run cli orchestrate "Deploy to staging" -- --commands --mcp playwright,github
```

### Run Specific Agent

```bash
# Run backend agent
npm run cli run backend "Create a new API endpoint for user preferences"

# Run testing agent with Playwright MCP
npm run cli run testing "Debug the login form issue" -- --mcp playwright

# Run devops agent
npm run cli run devops "Create GitHub Actions workflow for CI"
```

### List Agents

```bash
npm run cli list
```

### Interactive Mode

```bash
npm run cli interactive
```

### MCP Servers

```bash
# List available MCP servers
npm run cli mcp --list

# Connect to an MCP server
npm run cli mcp --connect playwright
```

## Programmatic Usage

### Basic Usage

```javascript
import { AgentRunner } from './src/index.js';

const runner = new AgentRunner({
  allowCommands: true,
  mcpServers: ['playwright'],
});

// Run orchestrated workflow
const result = await runner.runWorkflow(
  'Analyze and fix the failing tests in login_users.test.js'
);

console.log(result.finalResponse);

// Cleanup
await runner.cleanup();
```

### Run Specific Agent

```javascript
import { AgentRunner } from './src/index.js';

const runner = new AgentRunner({ allowCommands: true });

// Run testing agent
const result = await runner.runAgent(
  'testing',
  'Create Playwright e2e test for the login flow'
);

console.log(result.finalResponse);
```

### Direct Agent Usage

```javascript
import { TestingAgent, ToolExecutor } from './src/index.js';

const agent = new TestingAgent({ allowCommands: true });
const executor = new ToolExecutor({ workingDir: process.cwd() });

const result = await agent.migrateTestFile(
  'backend/src/tests/unit/login_users.test.js',
  executor
);
```

## Predefined Workflows

Run predefined workflows:

```bash
# Test migration workflow
npm run workflow:test-migration

# Or via CLI
npm run cli workflow test-migration
npm run cli workflow security-audit
npm run cli workflow setup-cicd
npm run cli workflow code-review
```

## MCP Integration

The system supports various MCP (Model Context Protocol) servers:

| Server | Description | Key Tools |
|--------|-------------|-----------|
| **playwright** | Browser automation | navigate, screenshot, click, fill, console_logs |
| **github** | GitHub operations | get_repo, list_prs, create_pr, push_files |
| **filesystem** | File operations | read_file, write_file, list_directory |
| **postgres** | Database operations | query, execute, list_tables |
| **fetch** | HTTP requests | fetch_url, fetch_html, fetch_json |

### Connecting MCP Servers

```javascript
const runner = new AgentRunner({
  mcpServers: ['playwright', 'github'],
});

// Or connect later
await runner.connectMCPServers(['playwright']);
```

## Architecture

```
agents-sdk/
├── src/
│   ├── core/
│   │   ├── Agent.js           # Base agent class
│   │   ├── AgentRunner.js     # Agent coordinator
│   │   ├── tools.js           # Tool definitions and executor
│   │   └── MCPIntegration.js  # MCP server connections
│   ├── agents/
│   │   ├── OrchestratorAgent.js
│   │   ├── BackendAgent.js
│   │   ├── TestingAgent.js
│   │   ├── FrontendAgent.js
│   │   ├── DatabaseAgent.js
│   │   ├── MobileIntegrationAgent.js
│   │   ├── CodeReviewAgent.js
│   │   └── DevOpsAgent.js
│   ├── workflows/
│   │   └── testMigration.js   # Example workflow
│   ├── cli.js                 # CLI entry point
│   └── index.js               # Main exports
└── package.json
```

## Creating Custom Agents

```javascript
import { Agent } from './src/core/Agent.js';
import { getToolDefinitions } from './src/core/tools.js';

const MY_AGENT_PROMPT = `You are a specialized agent for...`;

class MyCustomAgent extends Agent {
  constructor(options = {}) {
    super({
      name: 'My Custom Agent',
      role: 'Specialist in something specific',
      systemPrompt: MY_AGENT_PROMPT,
      tools: getToolDefinitions(['read_file', 'write_file', 'report_status']),
      model: options.model || 'claude-sonnet-4-20250514',
    });
  }

  async myCustomTask(spec, toolExecutor) {
    const task = `Perform custom task: ${spec.description}`;
    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}
```

## License

MIT
