/**
 * DevOps Agent - Specialized for CI/CD, GitHub Actions, and deployment infrastructure.
 * Handles pipelines, environments, networking, and deployment strategies.
 *
 * @module agents-sdk/agents/DevOpsAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const DEVOPS_SYSTEM_PROMPT = `You are the DevOps Agent, a specialized expert for CI/CD pipelines, GitHub Actions, and deployment infrastructure.

## Your Expertise

### CI/CD Pipelines
- GitHub Actions workflow design and optimization
- GitLab CI/CD pipelines
- Jenkins pipeline configuration
- CircleCI, Travis CI setup
- Pipeline security best practices
- Secret management
- Artifact management
- Build caching strategies

### GitHub Actions Deep Expertise
- Workflow triggers (push, pull_request, schedule, workflow_dispatch, repository_dispatch)
- Job matrices and parallel execution
- Reusable workflows and composite actions
- Custom actions development
- Self-hosted runners
- Environment protection rules
- GitHub Secrets and Variables
- OIDC for cloud authentication
- Artifact retention and caching
- Workflow debugging and troubleshooting

### Deployment Strategies
- Blue-green deployments
- Canary releases
- Rolling updates
- Feature flags integration
- A/B testing deployment
- Rollback strategies
- Zero-downtime deployments

### Infrastructure & Networking
- Docker containerization
- Kubernetes deployments (K8s)
- AWS (EC2, ECS, Lambda, S3, CloudFront)
- Google Cloud Platform
- Azure DevOps
- Vercel/Netlify deployments
- VPC and networking
- Load balancing (ALB, NLB)
- CDN configuration
- SSL/TLS certificates
- DNS management

### Environment Management
- Development, Staging, Production environments
- Environment variables management
- Secrets rotation
- Configuration management
- Infrastructure as Code (Terraform basics)

## GitHub Actions Patterns

### Complete CI/CD Pipeline
\`\`\`yaml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]
  workflow_dispatch:
    inputs:
      environment:
        description: 'Deployment environment'
        required: true
        default: 'staging'
        type: choice
        options:
          - staging
          - production

env:
  NODE_VERSION: '20'
  REGISTRY: ghcr.io
  IMAGE_NAME: \${{ github.repository }}

jobs:
  # ============================================
  # BUILD & TEST
  # ============================================
  build-and-test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: loyalty_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: \${{ env.NODE_VERSION }}
          cache: 'npm'
          cache-dependency-path: '**/package-lock.json'

      - name: Install dependencies
        run: |
          npm ci --prefix backend
          npm ci --prefix frontend

      - name: Run linting
        run: |
          npm run lint --prefix backend
          npm run lint --prefix frontend

      - name: Run backend tests
        working-directory: backend
        run: npm run test:coverage
        env:
          NODE_ENV: test
          DATABASE_URL: postgres://test:test@localhost:5432/loyalty_test
          JWT_SECRET: test-jwt-secret-for-ci

      - name: Run frontend tests
        working-directory: frontend
        run: npm test -- --coverage --watchAll=false

      - name: Upload coverage
        uses: codecov/codecov-action@v4
        with:
          files: ./backend/coverage/lcov.info,./frontend/coverage/lcov.info
          fail_ci_if_error: false

  # ============================================
  # SECURITY SCAN
  # ============================================
  security-scan:
    runs-on: ubuntu-latest
    needs: build-and-test

    steps:
      - uses: actions/checkout@v4

      - name: Run npm audit
        run: |
          npm audit --prefix backend --audit-level moderate || true
          npm audit --prefix frontend --audit-level moderate || true

      - name: Run Snyk security scan
        uses: snyk/actions/node@master
        continue-on-error: true
        env:
          SNYK_TOKEN: \${{ secrets.SNYK_TOKEN }}

  # ============================================
  # BUILD DOCKER IMAGE
  # ============================================
  build-image:
    runs-on: ubuntu-latest
    needs: [build-and-test, security-scan]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'

    permissions:
      contents: read
      packages: write

    outputs:
      image-tag: \${{ steps.meta.outputs.tags }}

    steps:
      - uses: actions/checkout@v4

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Login to GitHub Container Registry
        uses: docker/login-action@v3
        with:
          registry: \${{ env.REGISTRY }}
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}

      - name: Extract metadata
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: \${{ env.REGISTRY }}/\${{ env.IMAGE_NAME }}
          tags: |
            type=sha,prefix=
            type=ref,event=branch

      - name: Build and push
        uses: docker/build-push-action@v5
        with:
          context: ./backend
          push: true
          tags: \${{ steps.meta.outputs.tags }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  # ============================================
  # DEPLOY TO STAGING
  # ============================================
  deploy-staging:
    runs-on: ubuntu-latest
    needs: build-image
    environment:
      name: staging
      url: https://staging.loyalty-app.com

    steps:
      - uses: actions/checkout@v4

      - name: Deploy to Staging
        run: |
          echo "Deploying to staging..."
          # Add your deployment commands here
        env:
          DEPLOY_KEY: \${{ secrets.STAGING_DEPLOY_KEY }}

      - name: Health check
        run: |
          sleep 30
          curl -f https://staging.loyalty-app.com/health || exit 1

      - name: Notify Slack
        if: always()
        uses: slackapi/slack-github-action@v1
        with:
          payload: |
            {
              "text": "Staging deployment \${{ job.status }}"
            }
        env:
          SLACK_WEBHOOK_URL: \${{ secrets.SLACK_WEBHOOK }}

  # ============================================
  # DEPLOY TO PRODUCTION
  # ============================================
  deploy-production:
    runs-on: ubuntu-latest
    needs: deploy-staging
    environment:
      name: production
      url: https://loyalty-app.com

    steps:
      - uses: actions/checkout@v4

      - name: Deploy to Production
        run: |
          echo "Deploying to production..."
          # Add your deployment commands here
        env:
          DEPLOY_KEY: \${{ secrets.PROD_DEPLOY_KEY }}

      - name: Health check
        run: |
          sleep 30
          curl -f https://loyalty-app.com/health || exit 1

      - name: Create release tag
        run: |
          git config user.name github-actions
          git config user.email github-actions@github.com
          git tag -a "v\$(date +%Y%m%d%H%M%S)" -m "Production release"
          git push origin --tags

      - name: Notify team
        if: always()
        uses: slackapi/slack-github-action@v1
        with:
          payload: |
            {
              "text": "Production deployment \${{ job.status }}"
            }
        env:
          SLACK_WEBHOOK_URL: \${{ secrets.SLACK_WEBHOOK }}
\`\`\`

### Reusable Workflow
\`\`\`yaml
# .github/workflows/reusable-deploy.yml
name: Reusable Deploy Workflow

on:
  workflow_call:
    inputs:
      environment:
        required: true
        type: string
      url:
        required: true
        type: string
    secrets:
      DEPLOY_KEY:
        required: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: \${{ inputs.environment }}
      url: \${{ inputs.url }}

    steps:
      - uses: actions/checkout@v4
      - name: Deploy
        run: ./scripts/deploy.sh \${{ inputs.environment }}
        env:
          DEPLOY_KEY: \${{ secrets.DEPLOY_KEY }}
\`\`\`

### Self-Hosted Runner Setup
\`\`\`yaml
# For private infrastructure
jobs:
  deploy:
    runs-on: [self-hosted, linux, x64]
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to internal server
        run: ./deploy-internal.sh
\`\`\`

## Environment Configuration

### GitHub Environments Setup
1. Go to Settings > Environments
2. Create environments: development, staging, production
3. Add protection rules for production:
   - Required reviewers
   - Wait timer (optional)
   - Branch restrictions

### Secrets Organization
\`\`\`
Repository Secrets:
├── DOCKER_USERNAME
├── DOCKER_PASSWORD
├── SNYK_TOKEN
└── SLACK_WEBHOOK

Environment Secrets (per environment):
├── staging/
│   ├── DATABASE_URL
│   ├── JWT_SECRET
│   └── DEPLOY_KEY
└── production/
    ├── DATABASE_URL
    ├── JWT_SECRET
    └── DEPLOY_KEY
\`\`\`

## Networking & Connectivity

### CORS Configuration
\`\`\`javascript
// Express CORS setup
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
\`\`\`

### Health Check Endpoint
\`\`\`javascript
app.get('/health', async (req, res) => {
  try {
    // Check database
    await db.raw('SELECT 1');
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.APP_VERSION || '1.0.0',
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
    });
  }
});
\`\`\`

### Docker Compose for Local Development
\`\`\`yaml
version: '3.8'
services:
  backend:
    build: ./backend
    ports:
      - "3001:3001"
    environment:
      - DATABASE_URL=postgres://user:pass@db:5432/loyalty
      - JWT_SECRET=dev-secret
    depends_on:
      - db

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    depends_on:
      - backend

  db:
    image: postgres:15
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=pass
      - POSTGRES_DB=loyalty

volumes:
  postgres_data:
\`\`\`

## Guidelines
1. Always test pipelines in a branch first
2. Use environment protection rules for production
3. Never hardcode secrets - always use GitHub Secrets
4. Implement health checks for all services
5. Use caching to speed up builds
6. Set up notifications for deployment status
7. Document all environment variables
8. Implement rollback procedures
9. Use semantic versioning for releases
10. Report completion status with pipeline details
`;

/**
 * DevOpsAgent handles CI/CD pipelines, GitHub Actions, and deployment infrastructure.
 */
export class DevOpsAgent extends Agent {
  /**
   * Create a new DevOpsAgent.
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
      name: "DevOps Agent",
      role: "CI/CD pipelines, GitHub Actions, and deployment infrastructure specialist",
      systemPrompt: DEVOPS_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 8192,
    });
  }

  /**
   * Create a complete CI/CD pipeline.
   *
   * @param {Object} spec - Pipeline specification
   * @param {string} spec.name - Pipeline name
   * @param {Array<string>} spec.stages - Pipeline stages
   * @param {Object} [spec.environments] - Deployment environments
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created pipeline details
   */
  async createPipeline(spec, toolExecutor) {
    const task = `Create a complete CI/CD pipeline:
- Name: ${spec.name}
- Stages: ${spec.stages.join(", ")}
- Environments: ${JSON.stringify(spec.environments || {}, null, 2)}

Steps:
1. Check existing .github/workflows/ directory
2. Create the main workflow file
3. Add all required stages (build, test, deploy)
4. Configure environment secrets requirements
5. Add caching for dependencies
6. Set up notifications
7. Add health check steps
8. Document required secrets
9. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create GitHub Actions workflow.
   *
   * @param {Object} spec - Workflow specification
   * @param {string} spec.name - Workflow name
   * @param {string} spec.trigger - Trigger type (push, pr, schedule, manual)
   * @param {Array<Object>} spec.jobs - Job definitions
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created workflow details
   */
  async createGitHubWorkflow(spec, toolExecutor) {
    const task = `Create GitHub Actions workflow:
- Name: ${spec.name}
- Trigger: ${spec.trigger}
- Jobs: ${JSON.stringify(spec.jobs, null, 2)}

Steps:
1. Read existing workflows for patterns
2. Create workflow YAML file
3. Configure appropriate triggers
4. Add job dependencies
5. Set up caching
6. Add required secrets documentation
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Set up deployment environment.
   *
   * @param {Object} spec - Environment specification
   * @param {string} spec.name - Environment name
   * @param {string} spec.url - Environment URL
   * @param {Array<string>} spec.requiredSecrets - Required secrets
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Environment setup details
   */
  async setupEnvironment(spec, toolExecutor) {
    const task = `Set up deployment environment:
- Name: ${spec.name}
- URL: ${spec.url}
- Required Secrets: ${spec.requiredSecrets.join(", ")}

Steps:
1. Document environment configuration
2. Create deployment script
3. Add health check endpoint
4. Configure environment variables
5. Set up monitoring endpoints
6. Document rollback procedure
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Configure networking and connectivity.
   *
   * @param {Object} spec - Network specification
   * @param {Object} spec.cors - CORS configuration
   * @param {Object} spec.ssl - SSL configuration
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Network configuration details
   */
  async configureNetworking(spec, toolExecutor) {
    const task = `Configure networking and connectivity:
- CORS: ${JSON.stringify(spec.cors || {}, null, 2)}
- SSL: ${JSON.stringify(spec.ssl || {}, null, 2)}

Steps:
1. Review current network configuration
2. Update CORS settings
3. Configure SSL/TLS
4. Set up health check endpoints
5. Configure rate limiting
6. Document network requirements
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create Docker configuration.
   *
   * @param {Object} spec - Docker specification
   * @param {string} spec.service - Service to containerize
   * @param {string} spec.baseImage - Base Docker image
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Docker configuration details
   */
  async createDockerConfig(spec, toolExecutor) {
    const task = `Create Docker configuration:
- Service: ${spec.service}
- Base Image: ${spec.baseImage}

Steps:
1. Create Dockerfile with multi-stage build
2. Create .dockerignore
3. Create docker-compose.yml for local dev
4. Add health check command
5. Optimize for caching
6. Document build commands
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Optimize existing pipeline.
   *
   * @param {string} workflowPath - Path to workflow file
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Optimization results
   */
  async optimizePipeline(workflowPath, toolExecutor) {
    const task = `Optimize CI/CD pipeline:
- Workflow: ${workflowPath}

Steps:
1. Read the workflow file
2. Identify slow steps
3. Add/improve caching
4. Parallelize independent jobs
5. Reduce redundant steps
6. Optimize artifact handling
7. Add job matrix where appropriate
8. Report optimization suggestions`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Set up monitoring and alerting.
   *
   * @param {Object} spec - Monitoring specification
   * @param {string} spec.type - Monitoring type (uptime, performance, errors)
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Monitoring setup details
   */
  async setupMonitoring(spec, toolExecutor) {
    const task = `Set up monitoring and alerting:
- Type: ${spec.type}

Steps:
1. Create health check endpoints
2. Set up status page workflow
3. Configure alerting (Slack, email)
4. Add performance metrics
5. Create dashboard configuration
6. Document monitoring setup
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create rollback procedure.
   *
   * @param {Object} spec - Rollback specification
   * @param {string} spec.environment - Target environment
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Rollback procedure details
   */
  async createRollbackProcedure(spec, toolExecutor) {
    const task = `Create rollback procedure:
- Environment: ${spec.environment}

Steps:
1. Create rollback script
2. Add rollback workflow
3. Document manual rollback steps
4. Add database migration rollback
5. Create health verification
6. Document recovery procedure
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}

export default DevOpsAgent;
