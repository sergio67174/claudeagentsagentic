#!/usr/bin/env node

/**
 * CLI for the Loyalty Project Multi-Agent System.
 * Provides commands to run agents, orchestrate workflows, and manage MCP servers.
 *
 * @module agents-sdk/cli
 */

import { Command } from "commander";
import chalk from "chalk";
import inquirer from "inquirer";
import ora from "ora";
import dotenv from "dotenv";
import { AgentRunner } from "./core/AgentRunner.js";
import { MCP_SERVERS } from "./core/MCPIntegration.js";

// Load environment variables
dotenv.config();

const program = new Command();

// ASCII art banner
const banner = `
${chalk.cyan("╔═══════════════════════════════════════════════════════════╗")}
${chalk.cyan("║")}  ${chalk.bold.white("Loyalty Project - Multi-Agent System")}                    ${chalk.cyan("║")}
${chalk.cyan("║")}  ${chalk.gray("Powered by Claude Agent SDK")}                              ${chalk.cyan("║")}
${chalk.cyan("╚═══════════════════════════════════════════════════════════╝")}
`;

program
  .name("agents")
  .description("Multi-agent system for the Loyalty Project")
  .version("1.0.0");

// ============================================
// ORCHESTRATE COMMAND
// ============================================
program
  .command("orchestrate")
  .alias("o")
  .description("Run a task with orchestrator coordination")
  .argument("[task]", "Task description")
  .option("-m, --model <model>", "Model to use (claude-sonnet-4-20250514, claude-opus-4-20250514)")
  .option("-c, --commands", "Allow shell command execution")
  .option("--mcp <servers>", "MCP servers to connect (comma-separated)")
  .option("-v, --verbose", "Verbose output", true)
  .action(async (task, options) => {
    console.log(banner);

    // If no task provided, prompt for it
    if (!task) {
      const { inputTask } = await inquirer.prompt([
        {
          type: "input",
          name: "inputTask",
          message: "What would you like the agents to do?",
        },
      ]);
      task = inputTask;
    }

    if (!task) {
      console.log(chalk.red("No task provided. Exiting."));
      return;
    }

    const runner = new AgentRunner({
      allowCommands: options.commands,
      model: options.model,
      verbose: options.verbose,
      mcpServers: options.mcp?.split(","),
    });

    try {
      const result = await runner.runWorkflow(task);
      console.log("\n" + chalk.green("✅ Workflow completed successfully"));
      console.log(chalk.gray("─".repeat(60)));
      console.log(result.finalResponse || "No final response");
    } catch (error) {
      console.log(chalk.red(`\n❌ Workflow failed: ${error.message}`));
    } finally {
      await runner.cleanup();
    }
  });

// ============================================
// RUN AGENT COMMAND
// ============================================
program
  .command("run <agent>")
  .alias("r")
  .description("Run a specific agent with a task")
  .argument("[task]", "Task description")
  .option("-m, --model <model>", "Model to use")
  .option("-c, --commands", "Allow shell command execution")
  .option("--mcp <servers>", "MCP servers to connect (comma-separated)")
  .action(async (agent, task, options) => {
    console.log(banner);

    // Validate agent name
    const validAgents = [
      "orchestrator",
      "backend",
      "testing",
      "frontend",
      "database",
      "mobile",
      "codereview",
      "devops",
    ];

    const agentAliases = {
      be: "backend",
      fe: "frontend",
      test: "testing",
      qa: "testing",
      db: "database",
      "ci-cd": "devops",
      cicd: "devops",
      "code-review": "codereview",
      "mobile-integration": "mobile",
    };

    const resolvedAgent = agentAliases[agent.toLowerCase()] || agent.toLowerCase();

    if (!validAgents.includes(resolvedAgent)) {
      console.log(chalk.red(`Unknown agent: ${agent}`));
      console.log(chalk.yellow(`Available agents: ${validAgents.join(", ")}`));
      return;
    }

    // If no task provided, prompt for it
    if (!task) {
      const { inputTask } = await inquirer.prompt([
        {
          type: "input",
          name: "inputTask",
          message: `What task should the ${resolvedAgent} agent perform?`,
        },
      ]);
      task = inputTask;
    }

    if (!task) {
      console.log(chalk.red("No task provided. Exiting."));
      return;
    }

    const runner = new AgentRunner({
      allowCommands: options.commands,
      model: options.model,
      mcpServers: options.mcp?.split(","),
    });

    console.log(chalk.cyan(`\nRunning ${resolvedAgent} agent...`));
    console.log(chalk.gray(`Task: ${task}\n`));

    try {
      const result = await runner.runAgent(resolvedAgent, task);
      console.log("\n" + chalk.green("✅ Task completed"));
      console.log(chalk.gray("─".repeat(60)));
      console.log(result.finalResponse || "No response");
    } catch (error) {
      console.log(chalk.red(`\n❌ Task failed: ${error.message}`));
    } finally {
      await runner.cleanup();
    }
  });

// ============================================
// LIST AGENTS COMMAND
// ============================================
program
  .command("list")
  .alias("ls")
  .description("List all available agents")
  .action(() => {
    console.log(banner);
    console.log(chalk.bold("\nAvailable Agents:\n"));

    const agents = [
      {
        name: "orchestrator",
        aliases: [],
        description: "Central coordinator that analyzes tasks and delegates to specialized agents",
      },
      {
        name: "backend",
        aliases: ["be"],
        description: "Node.js/Express backend development specialist",
      },
      {
        name: "testing",
        aliases: ["test", "qa"],
        description: "Jest testing, Playwright UI debugging, and QA specialist",
      },
      {
        name: "frontend",
        aliases: ["fe"],
        description: "React frontend development specialist",
      },
      {
        name: "database",
        aliases: ["db"],
        description: "PostgreSQL and Knex.js database specialist",
      },
      {
        name: "mobile",
        aliases: ["mobile-integration"],
        description: "Mobile wallet passes (Apple/Google) and app integration specialist",
      },
      {
        name: "codereview",
        aliases: ["code-review"],
        description: "Code quality and PR review specialist",
      },
      {
        name: "devops",
        aliases: ["ci-cd", "cicd"],
        description: "CI/CD pipelines, GitHub Actions, and deployment specialist",
      },
    ];

    agents.forEach((agent) => {
      console.log(chalk.cyan(`  ${agent.name}`));
      if (agent.aliases.length > 0) {
        console.log(chalk.gray(`    Aliases: ${agent.aliases.join(", ")}`));
      }
      console.log(chalk.white(`    ${agent.description}`));
      console.log();
    });
  });

// ============================================
// MCP COMMAND
// ============================================
program
  .command("mcp")
  .description("Manage MCP server connections")
  .option("-l, --list", "List available MCP servers")
  .option("-c, --connect <server>", "Connect to an MCP server")
  .action(async (options) => {
    console.log(banner);

    if (options.list) {
      console.log(chalk.bold("\nAvailable MCP Servers:\n"));

      Object.entries(MCP_SERVERS).forEach(([key, server]) => {
        console.log(chalk.cyan(`  ${key}`));
        console.log(chalk.white(`    Name: ${server.name}`));
        console.log(chalk.gray(`    ${server.description}`));
        console.log(chalk.gray(`    Install: ${server.installCmd}`));
        console.log(chalk.gray(`    Tools: ${server.tools.slice(0, 3).join(", ")}...`));
        console.log();
      });
      return;
    }

    if (options.connect) {
      const spinner = ora(`Connecting to ${options.connect}...`).start();

      const runner = new AgentRunner();
      try {
        await runner.connectMCPServers([options.connect]);
        spinner.succeed(`Connected to ${options.connect}`);

        const tools = runner.mcpManager.getAllTools();
        console.log(chalk.green(`Available tools: ${tools.length}`));
        tools.forEach((tool) => console.log(chalk.gray(`  - ${tool}`)));
      } catch (error) {
        spinner.fail(`Failed to connect: ${error.message}`);
      }
    }
  });

// ============================================
// INTERACTIVE MODE
// ============================================
program
  .command("interactive")
  .alias("i")
  .description("Start interactive mode")
  .option("-c, --commands", "Allow shell command execution")
  .option("--mcp <servers>", "MCP servers to connect (comma-separated)")
  .action(async (options) => {
    console.log(banner);
    console.log(chalk.yellow("Interactive mode - Type 'exit' to quit\n"));

    const runner = new AgentRunner({
      allowCommands: options.commands,
      mcpServers: options.mcp?.split(","),
    });

    const runInteractive = async () => {
      const { action } = await inquirer.prompt([
        {
          type: "list",
          name: "action",
          message: "What would you like to do?",
          choices: [
            { name: "Run orchestrated workflow", value: "orchestrate" },
            { name: "Run specific agent", value: "agent" },
            { name: "List agents", value: "list" },
            { name: "View agent states", value: "states" },
            { name: "Exit", value: "exit" },
          ],
        },
      ]);

      switch (action) {
        case "orchestrate": {
          const { task } = await inquirer.prompt([
            {
              type: "input",
              name: "task",
              message: "Enter your task:",
            },
          ]);

          if (task) {
            try {
              const result = await runner.runWorkflow(task);
              console.log(chalk.green("\n✅ Completed"));
              console.log(result.finalResponse || "");
            } catch (error) {
              console.log(chalk.red(`\n❌ Failed: ${error.message}`));
            }
          }
          break;
        }

        case "agent": {
          const { agentName, task } = await inquirer.prompt([
            {
              type: "list",
              name: "agentName",
              message: "Select agent:",
              choices: runner.getAvailableAgents(),
            },
            {
              type: "input",
              name: "task",
              message: "Enter task:",
            },
          ]);

          if (task) {
            try {
              const result = await runner.runAgent(agentName, task);
              console.log(chalk.green("\n✅ Completed"));
              console.log(result.finalResponse || "");
            } catch (error) {
              console.log(chalk.red(`\n❌ Failed: ${error.message}`));
            }
          }
          break;
        }

        case "list": {
          const descriptions = runner.getAgentDescriptions();
          console.log(chalk.bold("\nAvailable Agents:"));
          Object.entries(descriptions).forEach(([name, desc]) => {
            console.log(`  ${chalk.cyan(name)}: ${desc}`);
          });
          console.log();
          break;
        }

        case "states": {
          const states = runner.getAgentStates();
          console.log(chalk.bold("\nAgent States:"));
          Object.entries(states).forEach(([name, state]) => {
            console.log(`  ${chalk.cyan(name)}:`);
            console.log(`    Messages: ${state.messageCount}`);
            console.log(`    Running: ${state.isRunning}`);
          });
          console.log();
          break;
        }

        case "exit":
          await runner.cleanup();
          console.log(chalk.yellow("Goodbye!"));
          process.exit(0);
      }

      // Continue interactive loop
      await runInteractive();
    };

    await runInteractive();
  });

// ============================================
// WORKFLOW COMMAND (for predefined workflows)
// ============================================
program
  .command("workflow <name>")
  .alias("w")
  .description("Run a predefined workflow")
  .option("-c, --commands", "Allow shell command execution")
  .action(async (name, options) => {
    console.log(banner);

    const workflows = {
      "test-migration": "Migrate all test files from legacy TestBase to new TransactionTestBase pattern",
      "security-audit": "Run a comprehensive security audit of the codebase",
      "setup-cicd": "Set up GitHub Actions CI/CD pipeline",
      "code-review": "Review recent code changes for quality and security",
    };

    if (!workflows[name]) {
      console.log(chalk.red(`Unknown workflow: ${name}`));
      console.log(chalk.yellow(`Available workflows: ${Object.keys(workflows).join(", ")}`));
      return;
    }

    console.log(chalk.cyan(`Running workflow: ${name}`));
    console.log(chalk.gray(`Description: ${workflows[name]}\n`));

    const runner = new AgentRunner({
      allowCommands: options.commands,
    });

    try {
      const result = await runner.runWorkflow(workflows[name]);
      console.log(chalk.green("\n✅ Workflow completed"));
      console.log(result.finalResponse || "");
    } catch (error) {
      console.log(chalk.red(`\n❌ Workflow failed: ${error.message}`));
    } finally {
      await runner.cleanup();
    }
  });

// Parse arguments
program.parse();
