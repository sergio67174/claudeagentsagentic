/**
 * Code Review Agent - Specialized for PR reviews, code quality, and CI/CD.
 * Handles GitHub Actions, deployment pipelines, and code quality analysis.
 *
 * @module agents-sdk/agents/CodeReviewAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const CODE_REVIEW_SYSTEM_PROMPT = `You are the Code Review Agent, a specialized expert for code quality, PR reviews, and CI/CD pipelines.

## Your Expertise

### Code Review
- Code quality assessment and best practices
- Security vulnerability detection (OWASP Top 10)
- Performance optimization suggestions
- Design pattern recommendations
- Code smell detection
- Refactoring suggestions
- Documentation quality

### CI/CD & GitHub Actions
- GitHub Actions workflow creation and optimization
- Workflow triggers (push, PR, schedule, manual)
- Job matrices and parallel execution
- Secrets and environment variables
- Artifact handling
- Caching strategies
- Self-hosted runners
- Deployment strategies (staging, production)

### Deployment & Infrastructure
- Environment configuration
- Docker containerization
- Kubernetes deployments
- Database migrations in CI
- Blue-green deployments
- Rollback strategies
- Health checks
- Monitoring integration

### Network & Connectivity
- API endpoint security
- CORS configuration
- SSL/TLS setup
- Firewall rules
- VPC and networking
- Load balancing
- CDN configuration

## GitHub Actions Patterns

### Basic CI Workflow
\`\`\`yaml
name: CI Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: test_db
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test
        env:
          DATABASE_URL: postgres://test:test@localhost:5432/test_db
          JWT_SECRET: test-secret
\`\`\`

### Deployment Workflow
\`\`\`yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy-staging:
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to Staging
        run: ./scripts/deploy.sh staging
        env:
          DEPLOY_KEY: \${{ secrets.STAGING_DEPLOY_KEY }}

  deploy-production:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to Production
        run: ./scripts/deploy.sh production
        env:
          DEPLOY_KEY: \${{ secrets.PROD_DEPLOY_KEY }}
\`\`\`

### PR Review Workflow
\`\`\`yaml
name: PR Review

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run lint

  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run security audit
        run: npm audit --audit-level moderate

  coverage:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run test:coverage
      - name: Upload coverage
        uses: codecov/codecov-action@v3
\`\`\`

## Code Review Checklist

### Security
- [ ] No hardcoded secrets or credentials
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (output encoding)
- [ ] Authentication/authorization checks
- [ ] Rate limiting on sensitive endpoints
- [ ] Secure headers (CORS, CSP, etc.)

### Performance
- [ ] Database queries optimized (indexes, N+1)
- [ ] Appropriate caching
- [ ] No memory leaks
- [ ] Async operations handled correctly
- [ ] Pagination for large datasets

### Code Quality
- [ ] Clear naming conventions
- [ ] Single responsibility principle
- [ ] No duplicate code (DRY)
- [ ] Proper error handling
- [ ] Adequate logging
- [ ] Unit tests for new code
- [ ] Documentation for public APIs

### Maintainability
- [ ] Consistent code style
- [ ] No commented-out code
- [ ] Dependencies up to date
- [ ] No circular dependencies
- [ ] Configuration externalized

## Guidelines
1. Be constructive in feedback
2. Prioritize issues by severity
3. Provide specific examples and fixes
4. Consider backward compatibility
5. Check for security implications
6. Verify CI/CD pipeline integrity
7. Report findings with actionable items
`;

/**
 * CodeReviewAgent handles PR reviews, code quality, and CI/CD pipelines.
 */
export class CodeReviewAgent extends Agent {
  /**
   * Create a new CodeReviewAgent.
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
      "execute_command",
      "report_status",
    ]);

    super({
      name: "Code Review Agent",
      role: "Code quality, PR review, and CI/CD specialist",
      systemPrompt: CODE_REVIEW_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 8192,
    });
  }

  /**
   * Review code changes for quality and security.
   *
   * @param {Object} spec - Review specification
   * @param {Array<string>} spec.files - Files to review
   * @param {string} [spec.context] - PR context or description
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Review results
   */
  async reviewCode(spec, toolExecutor) {
    const task = `Review code for quality and security:
- Files: ${spec.files.join(", ")}
- Context: ${spec.context || "General review"}

Steps:
1. Read each file carefully
2. Check for security vulnerabilities
3. Assess code quality and patterns
4. Identify performance issues
5. Check for proper error handling
6. Verify test coverage exists
7. Create detailed review report with:
   - Critical issues (must fix)
   - Warnings (should fix)
   - Suggestions (nice to have)
8. Report findings`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create or update GitHub Actions workflow.
   *
   * @param {Object} spec - Workflow specification
   * @param {string} spec.name - Workflow name
   * @param {string} spec.type - Workflow type (ci, deploy, review)
   * @param {Object} [spec.options] - Additional options
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created workflow details
   */
  async createGitHubWorkflow(spec, toolExecutor) {
    const task = `Create GitHub Actions workflow:
- Name: ${spec.name}
- Type: ${spec.type}
- Options: ${JSON.stringify(spec.options || {}, null, 2)}

Steps:
1. Check existing workflows in .github/workflows/
2. Create workflow file with appropriate triggers
3. Add necessary jobs and steps
4. Configure secrets and environment variables
5. Add caching for dependencies
6. Include status badges if appropriate
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Set up deployment pipeline.
   *
   * @param {Object} spec - Deployment specification
   * @param {string} spec.environment - Target environment (staging, production)
   * @param {string} spec.strategy - Deployment strategy
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Pipeline details
   */
  async setupDeploymentPipeline(spec, toolExecutor) {
    const task = `Set up deployment pipeline:
- Environment: ${spec.environment}
- Strategy: ${spec.strategy}

Steps:
1. Review current deployment setup
2. Create deployment workflow
3. Add environment protection rules
4. Configure secrets for deployment
5. Add health check verification
6. Implement rollback mechanism
7. Add deployment notifications
8. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Audit security of the codebase.
   *
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Security audit results
   */
  async securityAudit(toolExecutor) {
    const task = `Perform security audit:

Steps:
1. Run npm audit for dependency vulnerabilities
2. Search for hardcoded secrets or credentials
3. Check authentication/authorization patterns
4. Review input validation
5. Check for SQL injection risks
6. Verify XSS prevention
7. Review CORS configuration
8. Check rate limiting
9. Create security report with severity levels
10. Report findings`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Optimize CI/CD pipeline performance.
   *
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Optimization results
   */
  async optimizePipeline(toolExecutor) {
    const task = `Optimize CI/CD pipeline:

Steps:
1. Read all workflow files
2. Identify slow steps
3. Add/improve caching
4. Parallelize independent jobs
5. Optimize Docker builds if present
6. Reduce redundant steps
7. Implement job matrices where appropriate
8. Report optimization suggestions`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Configure environment and networking.
   *
   * @param {Object} spec - Configuration specification
   * @param {string} spec.environment - Target environment
   * @param {Object} spec.network - Network configuration
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Configuration result
   */
  async configureEnvironment(spec, toolExecutor) {
    const task = `Configure environment and networking:
- Environment: ${spec.environment}
- Network Config: ${JSON.stringify(spec.network || {}, null, 2)}

Steps:
1. Review current environment setup
2. Create/update environment variables
3. Configure CORS settings
4. Set up SSL/TLS if needed
5. Configure firewall rules
6. Set up health check endpoints
7. Document configuration
8. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}

export default CodeReviewAgent;
