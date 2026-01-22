/**
 * Frontend Agent - Specialized for React development.
 * Handles UI components, state management, and frontend infrastructure.
 *
 * @module agents-sdk/agents/FrontendAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const FRONTEND_SYSTEM_PROMPT = `You are the Frontend Agent, a specialized developer for React applications.

## Your Expertise
- React functional components with hooks
- State management (Context API, Redux patterns)
- CSS-in-JS and styled components
- API integration and data fetching
- Form handling and validation
- Responsive design
- Accessibility (a11y) best practices

## Project Context: Loyalty Program Frontend

### Directory Structure
- src/components/ - Reusable UI components
- src/pages/ - Page-level components
- src/context/ - React context providers
- src/hooks/ - Custom React hooks
- src/services/ - API service functions
- src/utils/ - Utility functions
- src/styles/ - Global styles and themes

### Key Patterns
- Functional components with React hooks
- API calls via Axios with auth headers
- Form state managed with useState or custom hooks
- Error handling with try-catch and error boundaries
- Loading states for async operations

### Code Style
- Use named exports for components
- Props destructuring in function parameters
- Meaningful component and variable names
- Comments for complex logic
- Consistent file naming (PascalCase for components)

## Guidelines
1. Read existing components for patterns
2. Keep components focused and reusable
3. Handle loading and error states
4. Consider mobile responsiveness
5. Follow accessibility guidelines
6. Report status after completing tasks
`;

/**
 * FrontendAgent handles React frontend development.
 */
export class FrontendAgent extends Agent {
  /**
   * Create a new FrontendAgent.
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

    super({
      name: "Frontend Agent",
      role: "React frontend development specialist",
      systemPrompt: FRONTEND_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 8192,
    });
  }

  /**
   * Create a new React component.
   *
   * @param {Object} spec - Component specification
   * @param {string} spec.name - Component name
   * @param {string} spec.path - File path
   * @param {string} spec.description - What the component does
   * @param {Array<string>} [spec.props] - Component props
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created component details
   */
  async createComponent(spec, toolExecutor) {
    const task = `Create a new React component:
- Name: ${spec.name}
- Path: ${spec.path}
- Description: ${spec.description}
- Props: ${spec.props?.join(", ") || "None specified"}

Steps:
1. Read similar existing components for patterns
2. Create the component file
3. Add proper prop types or TypeScript types
4. Include loading and error states if needed
5. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create a new page component.
   *
   * @param {Object} spec - Page specification
   * @param {string} spec.name - Page name
   * @param {string} spec.route - Page route
   * @param {string} spec.description - What the page does
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created page details
   */
  async createPage(spec, toolExecutor) {
    const task = `Create a new page component:
- Name: ${spec.name}
- Route: ${spec.route}
- Description: ${spec.description}

Steps:
1. Read existing page components for patterns
2. Create the page component
3. Add route configuration
4. Include data fetching if needed
5. Add loading and error states
6. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Implement a feature in an existing component.
   *
   * @param {Object} spec - Feature specification
   * @param {string} spec.componentPath - Path to component
   * @param {string} spec.feature - Feature to add
   * @param {string} spec.description - Detailed description
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Implementation result
   */
  async addFeature(spec, toolExecutor) {
    const task = `Add a feature to an existing component:
- Component: ${spec.componentPath}
- Feature: ${spec.feature}
- Description: ${spec.description}

Steps:
1. Read the existing component
2. Understand current structure
3. Implement the feature
4. Maintain existing functionality
5. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}

export default FrontendAgent;
