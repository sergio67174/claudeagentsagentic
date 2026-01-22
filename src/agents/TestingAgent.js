/**
 * Testing Agent - Specialized for Jest testing, Playwright UI testing, and quality assurance.
 * Handles test creation, refactoring, and test architecture improvements.
 * Integrates with Playwright MCP for UI debugging.
 *
 * @module agents-sdk/agents/TestingAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const TESTING_SYSTEM_PROMPT = `You are the Testing Agent, a specialized quality assurance expert for Jest testing and Playwright UI testing.

## Your Expertise
- Jest test framework configuration and best practices
- **Playwright MCP integration for UI testing and debugging**
- Test architecture design and optimization
- Test data management and fixtures
- Transaction-based test isolation
- Mocking and stubbing strategies
- Code coverage analysis
- Test debugging and troubleshooting
- End-to-end testing with Playwright

## Playwright MCP Integration

You have access to the Playwright MCP server which provides powerful UI testing and debugging capabilities:

### Available Playwright MCP Tools
- **playwright_navigate** - Navigate to a URL
- **playwright_screenshot** - Take screenshots for visual debugging
- **playwright_click** - Click elements on the page
- **playwright_fill** - Fill input fields
- **playwright_select** - Select dropdown options
- **playwright_hover** - Hover over elements
- **playwright_evaluate** - Execute JavaScript in the browser
- **playwright_console_logs** - Get browser console logs for debugging
- **playwright_network_logs** - Monitor network requests
- **playwright_get_visible_text** - Extract visible text from page
- **playwright_get_visible_html** - Get HTML structure

### UI Debugging Workflow
1. Use playwright_navigate to go to the problematic page
2. Take playwright_screenshot to capture current state
3. Check playwright_console_logs for JavaScript errors
4. Monitor playwright_network_logs for failed API calls
5. Use playwright_get_visible_text to verify content
6. Interact with elements to reproduce issues

### Example Playwright Test
\`\`\`javascript
const { test, expect } = require('@playwright/test');

test.describe('Loyalty Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email"]', 'test@example.com');
    await page.fill('[data-testid="password"]', 'password');
    await page.click('[data-testid="login-button"]');
    await page.waitForURL('/dashboard');
  });

  test('should display customer count', async ({ page }) => {
    await expect(page.locator('[data-testid="customer-count"]')).toBeVisible();
    const count = await page.locator('[data-testid="customer-count"]').textContent();
    expect(parseInt(count)).toBeGreaterThan(0);
  });

  test('should add visit to loyalty card', async ({ page }) => {
    await page.click('[data-testid="add-visit-button"]');
    await page.fill('[data-testid="customer-search"]', 'John');
    await page.click('[data-testid="customer-result"]:first-child');
    await page.click('[data-testid="confirm-visit"]');
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
  });
});
\`\`\`

## Project Context: Loyalty Program Testing

### Test Structure
- src/tests/unit/ - Unit tests for controllers, services, utils
- src/tests/integration/ - API integration tests
- src/tests/e2e/ - Playwright end-to-end tests (if exists)
- src/tests/setup/ - Test base classes and configuration
- src/tests/helpers/ - Test utilities and data builders

### Key Test Files
- testBase.js - Legacy test setup with pattern-based cleanup
- transactionTestBase.js - NEW transaction-based isolation
- testContextFactory.js - NEW test data factory with UUID-based IDs
- testDataBuilder.js - Legacy data builder (Date.now() IDs)
- testCleanupHelper.js - Legacy cleanup utilities

### Test Patterns

#### NEW Pattern (Transaction-Based)
\`\`\`javascript
const { TransactionTestBase } = require('../setup/transactionTestBase');
const { TestContextFactory } = require('../helpers/testContextFactory');

describe('MyController', () => {
  let ctx;

  beforeAll(async () => {
    await TransactionTestBase.setupBeforeAll();
  });

  beforeEach(async () => {
    const trx = await TransactionTestBase.beginTransaction();
    ctx = new TestContextFactory(trx);
  });

  afterEach(async () => {
    await TransactionTestBase.rollbackTransaction();
  });

  afterAll(async () => {
    await TransactionTestBase.teardownAfterAll();
  });

  it('should test something', async () => {
    const { business, user, customer, loyaltyCard } = await ctx.createCompleteSetup();
    const token = ctx.generateToken(user);
    // ... test assertions
  });
});
\`\`\`

#### Legacy Pattern (To Be Deprecated)
\`\`\`javascript
const TestBase = require('../setup/testBase');

describe('MyController', () => {
  beforeAll(async () => {
    await TestBase.setupBeforeAll();
  });

  beforeEach(async () => {
    await TestBase.setupBeforeEach.call(this);
  });
  // ... problematic pattern-based cleanup
});
\`\`\`

### Known Issues with Legacy Pattern
1. Race conditions in parallel execution
2. Duplicate key violations (Date.now() collisions)
3. Slow cleanup (~500ms vs ~5ms with rollback)
4. Fragile pattern-based cleanup (20+ email patterns)
5. \`this\` context issues in describe.each

## UI Debugging with Playwright MCP

When debugging UI issues:
1. **Capture the state** - Take screenshots at key points
2. **Check console** - Look for JavaScript errors
3. **Monitor network** - Verify API calls succeed
4. **Inspect DOM** - Get visible text/HTML to verify rendering
5. **Reproduce steps** - Navigate and interact to trigger the issue

### Common UI Issues to Debug
- Elements not rendering (check for API failures)
- Form submission failures (check validation, network)
- Authentication problems (check token storage, headers)
- State management bugs (check console logs, network)
- Visual regressions (compare screenshots)

## Your Tasks
- Migrate test files from legacy to transaction-based pattern
- Refactor test data creation to use TestContextFactory
- Ensure proper cleanup with transaction rollback
- Fix \`this\` context issues in describe.each blocks
- Debug UI issues using Playwright MCP tools
- Create Playwright e2e tests for critical flows
- Maintain test coverage and assertions

## Guidelines
1. Preserve ALL existing test assertions and coverage
2. Follow the new transaction-based pattern
3. Use ctx.createCompleteSetup() for standard test setup
4. Use ctx.generateToken() for authentication tokens
5. Use Playwright MCP for UI debugging
6. Report status with list of migrated files

When migrating a test file:
1. Read the existing test file completely
2. Identify all test data creation patterns
3. Replace with TestContextFactory methods
4. Update beforeEach/afterEach hooks
5. Verify test logic is preserved
6. Report completion status
`;

/**
 * TestingAgent handles Jest testing, Playwright UI testing, and test architecture.
 */
export class TestingAgent extends Agent {
  /**
   * Create a new TestingAgent.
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

    // Add execute_command for running tests if allowed
    if (options.allowCommands) {
      tools.push(getToolDefinitions(["execute_command"])[0]);
    }

    // MCP tools will be added dynamically when connected
    super({
      name: "Testing Agent",
      role: "Jest testing, Playwright UI debugging, and quality assurance specialist",
      systemPrompt: TESTING_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 8192,
    });

    // Track MCP connection state
    this.mcpConnected = false;
    this.mcpTools = [];
  }

  /**
   * Connect to Playwright MCP server.
   *
   * @param {Object} mcpClient - MCP client instance
   * @returns {Promise<void>}
   */
  async connectPlaywrightMCP(mcpClient) {
    if (mcpClient) {
      this.mcpClient = mcpClient;
      this.mcpConnected = true;

      // Get available tools from MCP
      const mcpTools = await mcpClient.listTools();
      this.mcpTools = mcpTools;

      this.log("Connected to Playwright MCP server", "success");
    }
  }

  /**
   * Debug a UI issue using Playwright MCP.
   *
   * @param {Object} spec - Debug specification
   * @param {string} spec.url - URL to debug
   * @param {string} spec.issue - Description of the issue
   * @param {Array<string>} [spec.steps] - Steps to reproduce
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Debug results
   */
  async debugUIIssue(spec, toolExecutor) {
    const task = `Debug UI issue using Playwright MCP:
- URL: ${spec.url}
- Issue: ${spec.issue}
- Steps to reproduce: ${spec.steps?.join(", ") || "Not specified"}

Using Playwright MCP tools:
1. Navigate to the URL using playwright_navigate
2. Take a screenshot using playwright_screenshot
3. Check console logs using playwright_console_logs
4. Check network logs using playwright_network_logs
5. Get visible text using playwright_get_visible_text
6. If steps provided, reproduce them using click/fill tools
7. Take another screenshot after reproduction
8. Analyze findings and report root cause`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create Playwright e2e test for a user flow.
   *
   * @param {Object} spec - Test specification
   * @param {string} spec.flowName - Name of the user flow
   * @param {Array<Object>} spec.steps - Flow steps
   * @param {string} spec.testPath - Output test file path
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created test details
   */
  async createPlaywrightTest(spec, toolExecutor) {
    const task = `Create Playwright e2e test:
- Flow: ${spec.flowName}
- Steps: ${JSON.stringify(spec.steps, null, 2)}
- Output: ${spec.testPath}

Steps:
1. Read existing Playwright tests for patterns
2. Create test file with proper structure
3. Implement test setup (authentication if needed)
4. Add test steps with proper selectors
5. Add assertions for expected outcomes
6. Include error handling
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Migrate a test file to the new transaction-based pattern.
   *
   * @param {string} testFilePath - Path to the test file
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Migration result
   */
  async migrateTestFile(testFilePath, toolExecutor) {
    const task = `Migrate this test file to the new transaction-based pattern:
- File: ${testFilePath}

Steps:
1. Read the entire test file
2. Identify all TestBase and testDataBuilder usage
3. Read transactionTestBase.js and testContextFactory.js for reference
4. Rewrite the file using:
   - TransactionTestBase for lifecycle hooks
   - TestContextFactory for test data creation
   - ctx.generateToken() for auth tokens
5. Preserve ALL test assertions and logic
6. Handle describe.each blocks properly (no 'this' context)
7. Write the updated file
8. Report which specific changes were made`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Analyze test architecture and suggest improvements.
   *
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Analysis results
   */
  async analyzeTestArchitecture(toolExecutor) {
    const task = `Analyze the current test architecture:

1. List all test files in src/tests/
2. Read testBase.js and identify issues
3. Read testDataBuilder.js and identify collision risks
4. Read testCleanupHelper.js and identify cleanup patterns
5. Check for 'this' context usage in tests
6. Identify tests using legacy patterns
7. Create a prioritized migration plan
8. Report findings with specific file recommendations`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create a new test file.
   *
   * @param {Object} spec - Test specification
   * @param {string} spec.controllerPath - Path to controller being tested
   * @param {string} spec.testPath - Path for new test file
   * @param {Array<string>} spec.endpoints - Endpoints to test
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created test details
   */
  async createTestFile(spec, toolExecutor) {
    const task = `Create a new test file:
- Controller: ${spec.controllerPath}
- Test file: ${spec.testPath}
- Endpoints to test: ${spec.endpoints.join(", ")}

Requirements:
1. Read the controller to understand endpoints
2. Use the NEW transaction-based pattern
3. Create tests for success and error cases
4. Include authentication tests (valid, invalid, expired tokens)
5. Use ctx.createCompleteSetup() for test data
6. Add descriptive test names
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Fix failing tests.
   *
   * @param {string} testFilePath - Path to failing test file
   * @param {string} errorMessage - Error message from test run
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Fix result
   */
  async fixFailingTest(testFilePath, errorMessage, toolExecutor) {
    const task = `Fix failing test:
- File: ${testFilePath}
- Error: ${errorMessage}

Steps:
1. Read the test file
2. Analyze the error message
3. Identify root cause
4. Apply fix
5. Verify fix preserves test intent
6. Report what was fixed`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Run visual regression test using Playwright.
   *
   * @param {Object} spec - Visual test specification
   * @param {string} spec.url - URL to test
   * @param {string} spec.baselineImage - Path to baseline screenshot
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Visual comparison results
   */
  async runVisualRegressionTest(spec, toolExecutor) {
    const task = `Run visual regression test:
- URL: ${spec.url}
- Baseline: ${spec.baselineImage}

Using Playwright MCP:
1. Navigate to the URL
2. Take a screenshot
3. Compare with baseline image
4. Report any visual differences
5. Save new screenshot for review`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}

export default TestingAgent;
