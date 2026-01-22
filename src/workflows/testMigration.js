/**
 * Test Migration Workflow
 *
 * Orchestrates the migration of test files from the legacy TestBase pattern
 * to the new transaction-based TransactionTestBase pattern.
 *
 * @module agents-sdk/workflows/testMigration
 *
 * Usage:
 *   node src/workflows/testMigration.js
 *   npm run workflow:test-migration
 */

import { AgentRunner } from "../core/AgentRunner.js";
import chalk from "chalk";
import dotenv from "dotenv";

dotenv.config();

const TEST_MIGRATION_WORKFLOW = `
# Test Architecture Migration Workflow

## Objective
Migrate all test files from the legacy TestBase pattern to the new transaction-based
TransactionTestBase pattern for improved test isolation and reliability.

## Phase 1: Analysis (Testing Agent)
1. Analyze current test architecture
2. Identify all test files using legacy patterns
3. Create prioritized migration list

## Phase 2: Infrastructure Verification (Backend Agent)
1. Verify TransactionTestBase exists and is functional
2. Verify TestContextFactory has all required methods
3. Check baseline_test_seed.js is ready

## Phase 3: Migration (Testing Agent)
For each test file:
1. Read the existing test file
2. Replace TestBase with TransactionTestBase
3. Replace testDataBuilder with TestContextFactory
4. Fix describe.each 'this' context issues
5. Preserve all test assertions

## Files to Migrate
- backend/src/tests/unit/login_users.test.js
- backend/src/tests/unit/loyalty_card_updates.test.js
- backend/src/tests/unit/dashboard.test.js

## Success Criteria
- All test files use TransactionTestBase
- All test files use TestContextFactory for data creation
- No 'this' context issues in describe.each blocks
- All original test assertions preserved
`;

async function runTestMigrationWorkflow() {
  console.log(chalk.cyan("\n═══════════════════════════════════════════════════════"));
  console.log(chalk.bold.white("  Test Architecture Migration Workflow"));
  console.log(chalk.cyan("═══════════════════════════════════════════════════════\n"));

  // Check for API key
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log(chalk.red("Error: ANTHROPIC_API_KEY environment variable not set"));
    console.log(chalk.yellow("Please set your API key in .env file or environment"));
    process.exit(1);
  }

  const runner = new AgentRunner({
    workingDir: process.cwd(),
    allowCommands: false, // Code-only operations
    verbose: true,
  });

  console.log(chalk.gray("Starting orchestrated workflow...\n"));

  try {
    // Run the orchestrated workflow
    const result = await runner.runWorkflow(TEST_MIGRATION_WORKFLOW, {
      maxIterations: 50, // Allow more iterations for complex migration
    });

    console.log(chalk.green("\n═══════════════════════════════════════════════════════"));
    console.log(chalk.bold.green("  Migration Workflow Completed Successfully"));
    console.log(chalk.green("═══════════════════════════════════════════════════════\n"));

    // Print summary
    console.log(chalk.bold("Summary:"));
    console.log(chalk.gray("─".repeat(50)));

    if (result.delegations) {
      console.log(chalk.cyan(`  Delegations: ${result.delegations.length}`));
      result.delegations.forEach((d, i) => {
        console.log(chalk.gray(`    ${i + 1}. ${d.agent}: ${d.status}`));
      });
    }

    if (result.errors && result.errors.length > 0) {
      console.log(chalk.yellow(`\n  Warnings/Errors: ${result.errors.length}`));
      result.errors.forEach((e) => {
        console.log(chalk.yellow(`    - ${e.error || e.message}`));
      });
    }

    // Print final response
    if (result.finalResponse) {
      console.log(chalk.bold("\nFinal Report:"));
      console.log(chalk.gray("─".repeat(50)));
      console.log(result.finalResponse);
    }
  } catch (error) {
    console.log(chalk.red("\n═══════════════════════════════════════════════════════"));
    console.log(chalk.bold.red("  Migration Workflow Failed"));
    console.log(chalk.red("═══════════════════════════════════════════════════════\n"));
    console.log(chalk.red(`Error: ${error.message}`));

    if (error.stack) {
      console.log(chalk.gray("\nStack trace:"));
      console.log(chalk.gray(error.stack));
    }

    process.exit(1);
  } finally {
    await runner.cleanup();
  }
}

// Run if executed directly
runTestMigrationWorkflow();

export { runTestMigrationWorkflow };
