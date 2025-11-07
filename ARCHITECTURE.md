# Autonomous Website Monitor - Architecture Deep Dive

## System Components

### 1. Durable Object: WebsiteMonitor

**File**: `src/durable-objects/WebsiteMonitor.ts`

Each website being monitored has its own Durable Object instance. The DO is responsible for:

- **Persistent State Storage**:

  - URL being monitored
  - Previous content hash (SHA-256)
  - Previous HTML content
  - Realtime session ID (for sending alerts)
  - Check interval configuration
  - Monitoring status (active/inactive)
  - Check statistics (last check time, count, status)

- **Autonomous Execution via Alarms**:

  ```typescript
  // Setting an alarm schedules autonomous execution
  await this.state.storage.setAlarm(Date.now() + 600000); // 10 minutes

  // When alarm fires, alarm() method is automatically called
  async alarm(): Promise<void> {
    await this.performWebsiteCheck(url);
    await this.state.storage.setAlarm(Date.now() + 600000); // Reschedule
  }
  ```

- **API Endpoints** (accessed via fetch):
  - `/start` - Begin monitoring (stores config, sets first alarm)
  - `/stop` - Stop monitoring (deactivates, clears alarm)
  - `/status` - Get current monitoring status

**Key Methods**:

1. `performWebsiteCheck()`:

   - Fetches the target website
   - Checks HTTP status
   - Hashes content for comparison
   - Detects changes
   - Triggers LLM analysis if changed
   - Sends alerts via Realtime

2. `analyzeContentChange()`:

   - Calls Workers AI with Llama 3.3
   - Sends old and new HTML
   - Gets semantic summary of changes
   - Returns natural language description

3. `sendAlert()`:
   - Pushes messages to user via Realtime
   - Uses stored session ID
   - Supports different alert types (error, change, success)

### 2. Main Worker: Agent Orchestrator

**File**: `src/index.ts`

The Worker acts as the central coordinator using the Agents SDK:

**Responsibilities**:

- Receive commands from Realtime WebSocket
- Parse and interpret user commands
- Route to appropriate Durable Objects
- Manage DO lifecycle (create, get, interact)

**Flow**:

```
User Command → Worker → Agents SDK → Durable Object
     ↑                                      ↓
     └────────── Realtime Alert ←───────────┘
```

**Key Functions**:

1. `handleAgentCommand()`:

   - Receives user messages
   - Creates Agent instance with system prompt
   - Interprets intent (monitor, stop, status, help)
   - Delegates to appropriate handler

2. `interpretCommand()`:

   - Simple pattern matching for commands
   - Extracts URLs from messages
   - Normalizes URLs (adds https://)
   - Returns action + parameters

3. `startMonitoring()`:
   - Creates unique DO ID from hostname
   - Gets or creates DO instance
   - Calls DO's /start endpoint
   - Passes Realtime session ID for alerts

### 3. Frontend: Cloudflare Pages

**File**: `public/index.html`

Single-page chat interface:

**Features**:

- WebSocket connection simulation (Realtime)
- Command input with examples
- Message history display
- Alert categorization (error, success, warning)
- Browser notifications
- Connection status indicator

**JavaScript Functions**:

1. `sendMessage()`:

   - POSTs to Worker's `/agent` endpoint
   - Includes message + session ID
   - Displays responses in chat

2. `handleIncomingAlert()`:

   - Would be called by Realtime WebSocket
   - Displays alerts in chat
   - Triggers browser notifications

3. `connectToRealtime()`:
   - Establishes WebSocket connection
   - Handles reconnection on failure
   - Updates UI status

## Data Flow Examples

### Scenario 1: User Starts Monitoring

```
1. User types: "monitor example.com"
   ↓
2. Frontend sends POST to /agent:
   {
     message: "monitor example.com",
     sessionId: "session_abc123"
   }
   ↓
3. Worker interprets command:
   - Action: "monitor"
   - URL: "https://example.com"
   ↓
4. Worker gets DO for hostname "example.com":
   - doId = env.WEBSITE_MONITOR.idFromName("example.com")
   - stub = env.WEBSITE_MONITOR.get(doId)
   ↓
5. Worker calls DO's /start endpoint:
   {
     url: "https://example.com",
     realtimeSessionId: "session_abc123",
     checkIntervalMinutes: 10
   }
   ↓
6. DO stores state and sets alarm:
   - await storage.put('url', url)
   - await storage.put('realtimeSessionId', sessionId)
   - await storage.setAlarm(Date.now() + 5000) // First check in 5s
   ↓
7. DO returns success response
   ↓
8. Worker returns to frontend:
   {
     success: true,
     message: "Monitoring started for https://example.com"
   }
   ↓
9. Frontend displays confirmation in chat
```

### Scenario 2: Autonomous Content Change Detection

```
1. Alarm fires in DO after 10 minutes
   ↓
2. alarm() method automatically executes:
   ↓
3. Fetch website:
   - response = await fetch('https://example.com')
   - status = 200 ✓
   - html = await response.text()
   ↓
4. Calculate hash:
   - newHash = await hashContent(html)
   - previousHash = await storage.get('contentHash')
   ↓
5. Compare hashes:
   - newHash !== previousHash ✓ (change detected!)
   ↓
6. Call Workers AI (Llama 3.3):
   - const analysis = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
       prompt: "Compare these HTMLs...",
       max_tokens: 150
     })
   - Result: "Homepage updated with new product announcement banner"
   ↓
7. Update stored state:
   - await storage.put('contentHash', newHash)
   - await storage.put('previousHtml', html)
   ↓
8. Send alert via Realtime:
   - await env.REALTIME.send(sessionId, {
       type: 'content_change',
       message: "Content changed on example.com: Homepage updated with new product announcement banner"
     })
   ↓
9. Frontend WebSocket receives message:
   - handleIncomingAlert() is called
   - Alert displayed in chat
   - Browser notification shown
   ↓
10. Schedule next check:
    - await storage.setAlarm(Date.now() + 600000) // 10 min
```

### Scenario 3: Website Down Detection

```
1. Alarm fires in DO
   ↓
2. Fetch website:
   - response = await fetch('https://example.com')
   - status = 503 ✗
   ↓
3. Immediately send alert:
   - await sendAlert({
       type: 'status_error',
       message: "⚠️ Website example.com returned status 503"
     })
   ↓
4. Skip content checking
   ↓
5. Reschedule alarm for next check
```

## LLM Prompt Engineering

The prompt sent to Llama 3.3 is carefully crafted:

```typescript
const prompt = `You are a website analyst. Compare the following two versions 
of a webpage's HTML. Summarize the semantic difference in one concise sentence. 
Focus on changes to the main content or marketing message, not minor code changes.

Old HTML:
${truncatedOld}

New HTML:
${truncatedNew}

Provide a brief, one-sentence summary of the key changes:`
```

**Why this works**:

- Clear role definition ("website analyst")
- Specific task (compare, summarize)
- Output constraint (one sentence)
- Focus directive (content, not code)
- Truncation (first 5000 chars to fit token limits)

**Example Outputs**:

- "Homepage updated with new Q4 sales promotion banner"
- "Added testimonials section with customer reviews"
- "Changed pricing tiers and feature comparison table"
- "Updated hero image and call-to-action button text"

## State Management in Durable Objects

The DO uses Cloudflare's transactional storage API:

```typescript
// Store single values
await this.state.storage.put('url', 'https://example.com')
await this.state.storage.put('contentHash', 'abc123...')

// Store complex objects
await this.state.storage.put('config', {
	interval: 10,
	enabled: true
})

// Retrieve values with type safety
const url = await this.state.storage.get<string>('url')
const config = await this.state.storage.get<object>('config')

// Atomic operations
await this.state.storage.transaction(async (txn) => {
	const count = (await txn.get('checkCount')) || 0
	await txn.put('checkCount', count + 1)
	await txn.put('lastCheck', Date.now())
})

// Alarms (persistent timers)
await this.state.storage.setAlarm(timestamp)
await this.state.storage.deleteAlarm()
```

**Important**: All data persists across:

- Worker restarts
- Code deployments
- Regional failovers

## Cloudflare Agents SDK Integration

The Agents SDK provides high-level orchestration:

```typescript
const agent = new Agent({
	name: 'WebsiteMonitorAgent',
	model: env.AI,
	systemPrompt: `...`
})

// The agent can:
// 1. Interpret natural language commands
// 2. Access tools/functions
// 3. Make decisions
// 4. Coordinate multiple services
```

**Benefits**:

- Simplified LLM interaction
- Built-in prompt management
- Tool/function calling support
- Stateful conversations (if needed)
- Cloudflare-optimized

## Security Considerations

1. **URL Validation**:

   - Always validate and sanitize user-provided URLs
   - Use `new URL()` to parse and validate
   - Consider allowlist/blocklist

2. **Rate Limiting**:

   - Limit number of monitored sites per user
   - Implement backoff for failed checks
   - Prevent abuse of LLM calls

3. **Content Size**:

   - Truncate HTML before LLM analysis (5000 chars)
   - Prevents token limit issues
   - Reduces costs

4. **Session Management**:
   - Generate unique session IDs
   - Validate session ownership
   - Implement timeouts

## Scalability

**Durable Objects**:

- Each website = separate DO instance
- DO instances distributed globally
- Automatic migration to user's region
- Isolated state and compute

**Workers**:

- Auto-scales to millions of requests
- Edge deployment (low latency)
- No cold starts (typically <1ms)

**Workers AI**:

- Runs at Cloudflare edge
- No external API calls
- Fast inference (<200ms)
- Built-in rate limiting

## Cost Optimization

1. **Alarm Frequency**:

   - 10 minutes = 144 checks/day
   - Adjust based on importance
   - Critical sites: 5 min
   - Low priority: 1 hour

2. **LLM Calls**:

   - Only when content changes
   - Most sites: 1-5 calls/day
   - Truncate input to minimize tokens

3. **Storage**:
   - Store only hash + truncated HTML
   - Delete old monitoring sessions
   - Clean up inactive DOs

## Monitoring & Debugging

**Logs**:

```typescript
console.log('[ALARM] Checking website:', url)
console.log('Content changed for', url)
console.error('Error checking website:', error)
```

**Wrangler Tail** (live logs):

```bash
wrangler tail
```

**DO Inspector**:

```bash
wrangler dev --inspector
```

**Health Checks**:

- `/health` endpoint on Worker
- `/status` on each DO
- Monitor alarm firing frequency

## Future Enhancements

1. **Advanced Analysis**:

   - Screenshot comparison
   - SEO changes detection
   - Performance monitoring

2. **Multi-User**:

   - User authentication
   - Per-user monitoring lists
   - Team sharing

3. **Notifications**:

   - Email alerts
   - Slack integration
   - SMS for critical alerts

4. **Analytics**:

   - Change frequency charts
   - Uptime statistics
   - Content trend analysis

5. **AI Features**:
   - Anomaly detection
   - Predictive alerts
   - Change categorization
