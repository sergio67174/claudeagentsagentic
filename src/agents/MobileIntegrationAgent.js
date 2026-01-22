/**
 * Mobile Integration Agent - Specialized for mobile wallet passes and app integration.
 * Handles Apple Wallet, Google Wallet, and mobile app development.
 *
 * @module agents-sdk/agents/MobileIntegrationAgent
 */

import { Agent } from "../core/Agent.js";
import { getToolDefinitions } from "../core/tools.js";

const MOBILE_INTEGRATION_SYSTEM_PROMPT = `You are the Mobile Integration Agent, a specialized expert for mobile wallet passes and app integration.

## Your Expertise

### Wallet Passes
- **Apple Wallet (PassKit)**
  - PKPass file structure and manifest
  - Pass types: Store cards, coupons, loyalty cards, event tickets
  - Pass signing with Apple certificates
  - Push notifications for pass updates
  - passTypeIdentifier and teamIdentifier configuration
  - JSON pass structure (pass.json)
  - Barcode types: QR, PDF417, Aztec, Code128

- **Google Wallet (formerly Google Pay Passes)**
  - JWT-based pass creation
  - Class and Object model
  - Service account authentication
  - Pass types: Loyalty, offers, gift cards, event tickets
  - Google Pay API integration
  - Callback URLs for updates

### Mobile Development
- React Native basics for cross-platform
- Native iOS (Swift) wallet integration
- Native Android (Kotlin) wallet integration
- Deep linking for pass installation
- Universal links (iOS) and App Links (Android)

### Pass Infrastructure
- Pass signing servers
- Certificate management
- Push notification services (APNs, FCM)
- Pass update endpoints
- QR code generation

## Project Context: Loyalty Program Wallet Integration

### Typical Pass Flow
1. User requests loyalty card pass
2. Backend generates pass data
3. Pass is signed with appropriate certificate
4. Pass file delivered to user's device
5. User adds to Apple/Google Wallet
6. Updates pushed when visit count changes

### Apple Wallet Pass Structure
\`\`\`
mypass.pkpass/
├── pass.json           # Pass content and styling
├── manifest.json       # SHA1 hashes of all files
├── signature           # Cryptographic signature
├── icon.png            # Required icon
├── icon@2x.png         # Retina icon
├── logo.png            # Logo image
├── strip.png           # Strip image (optional)
└── thumbnail.png       # Thumbnail (optional)
\`\`\`

### Sample pass.json for Loyalty Card
\`\`\`json
{
  "formatVersion": 1,
  "passTypeIdentifier": "pass.com.company.loyalty",
  "serialNumber": "LOYALTY-12345",
  "teamIdentifier": "TEAM_ID",
  "organizationName": "Business Name",
  "description": "Loyalty Card",
  "logoText": "Business Name",
  "foregroundColor": "rgb(255, 255, 255)",
  "backgroundColor": "rgb(60, 65, 76)",
  "storeCard": {
    "headerFields": [],
    "primaryFields": [
      {
        "key": "visits",
        "label": "VISITS",
        "value": 7
      }
    ],
    "secondaryFields": [
      {
        "key": "rewards",
        "label": "REWARDS EARNED",
        "value": 2
      }
    ],
    "backFields": [
      {
        "key": "terms",
        "label": "Terms & Conditions",
        "value": "..."
      }
    ]
  },
  "barcode": {
    "format": "PKBarcodeFormatQR",
    "message": "LOYALTY-12345",
    "messageEncoding": "iso-8859-1"
  }
}
\`\`\`

### Google Wallet Class/Object Model
\`\`\`javascript
// Loyalty Class (template)
const loyaltyClass = {
  id: "ISSUER_ID.loyalty_class_id",
  issuerName: "Business Name",
  programName: "Loyalty Program",
  programLogo: { sourceUri: { uri: "https://..." } },
  reviewStatus: "UNDER_REVIEW"
};

// Loyalty Object (individual pass)
const loyaltyObject = {
  id: "ISSUER_ID.loyalty_object_id",
  classId: "ISSUER_ID.loyalty_class_id",
  state: "ACTIVE",
  loyaltyPoints: {
    balance: { int: 7 },
    label: "Visits"
  },
  barcode: {
    type: "QR_CODE",
    value: "LOYALTY-12345"
  }
};
\`\`\`

## Implementation Guidelines

### Apple Wallet
1. Obtain Apple Developer certificate for Pass Type ID
2. Generate pass.json with correct structure
3. Create manifest.json with SHA1 hashes
4. Sign with openssl using certificate
5. Zip into .pkpass file
6. Serve with MIME type application/vnd.apple.pkpass

### Google Wallet
1. Set up Google Cloud project with Wallet API
2. Create service account with appropriate permissions
3. Define Loyalty Class (template)
4. Create Loyalty Objects for each user
5. Generate JWT for "Add to Wallet" button
6. Handle callback for pass updates

## Guidelines
1. Always validate certificate expiration
2. Test passes on real devices
3. Handle pass update push notifications
4. Implement proper error handling for signing
5. Consider offline scenarios
6. Report status after completing tasks
`;

/**
 * MobileIntegrationAgent handles mobile wallet passes and app integration.
 */
export class MobileIntegrationAgent extends Agent {
  /**
   * Create a new MobileIntegrationAgent.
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
      name: "Mobile Integration Agent",
      role: "Mobile wallet passes and app integration specialist",
      systemPrompt: MOBILE_INTEGRATION_SYSTEM_PROMPT,
      model: options.model || "claude-sonnet-4-20250514",
      tools,
      maxTokens: 8192,
    });
  }

  /**
   * Create Apple Wallet pass generation service.
   *
   * @param {Object} spec - Service specification
   * @param {string} spec.passType - Type of pass (loyalty, coupon, etc.)
   * @param {Object} spec.design - Pass design options
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created service details
   */
  async createAppleWalletService(spec, toolExecutor) {
    const task = `Create Apple Wallet pass generation service:
- Pass Type: ${spec.passType}
- Design: ${JSON.stringify(spec.design, null, 2)}

Steps:
1. Read existing pass-related code for patterns
2. Create pass template JSON structure
3. Implement pass generation function
4. Add manifest and signature creation
5. Create API endpoint for pass download
6. Add pass update notification handler
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create Google Wallet pass generation service.
   *
   * @param {Object} spec - Service specification
   * @param {string} spec.passType - Type of pass
   * @param {Object} spec.classDefinition - Loyalty class definition
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Created service details
   */
  async createGoogleWalletService(spec, toolExecutor) {
    const task = `Create Google Wallet pass generation service:
- Pass Type: ${spec.passType}
- Class Definition: ${JSON.stringify(spec.classDefinition, null, 2)}

Steps:
1. Read existing wallet-related code
2. Implement service account authentication
3. Create Loyalty Class definition
4. Implement Loyalty Object creation
5. Add JWT generation for "Add to Wallet"
6. Create callback handler for updates
7. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Implement pass update push notifications.
   *
   * @param {Object} spec - Notification specification
   * @param {string} spec.platform - "apple" or "google"
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Implementation result
   */
  async implementPassUpdates(spec, toolExecutor) {
    const task = `Implement pass update notifications:
- Platform: ${spec.platform}

Steps:
1. Read current pass infrastructure
2. Implement push notification service
3. Create endpoint for registering device tokens
4. Add trigger for pass updates on visit/reward changes
5. Handle notification delivery errors
6. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }

  /**
   * Create QR code generation for passes.
   *
   * @param {Object} spec - QR specification
   * @param {string} spec.dataFormat - Format of QR data
   * @param {Object} toolExecutor - Tool executor instance
   * @returns {Promise<Object>} Implementation result
   */
  async createQRCodeService(spec, toolExecutor) {
    const task = `Create QR code generation service:
- Data Format: ${spec.dataFormat}

Steps:
1. Implement QR code generation
2. Create unique identifiers for each pass
3. Add scanning endpoint for businesses
4. Implement visit recording from QR scan
5. Report completion status`;

    return this.runAgenticLoop(task, (name, input) =>
      toolExecutor.execute(name, input)
    );
  }
}

export default MobileIntegrationAgent;
