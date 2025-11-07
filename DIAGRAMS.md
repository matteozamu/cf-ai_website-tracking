# Visual Architecture Diagrams

## High-Level System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         CLOUDFLARE PLATFORM                             │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                        USER INTERFACE                            │  │
│  │  ┌────────────────────────────────────────────────────────────┐  │  │
│  │  │         Cloudflare Pages (Static Site)                     │  │  │
│  │  │  • Chat UI                                                 │  │  │
│  │  │  • Command Input                                           │  │  │
│  │  │  • Alert Display                                           │  │  │
│  │  │  • Browser Notifications                                   │  │  │
│  │  └────────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────┬───────────────────────────────────────────┘  │
│                           │                                             │
│                           │ WebSocket (Bi-directional)                  │
│                           │                                             │
│  ┌────────────────────────▼───────────────────────────────────────────┐  │
│  │                 Cloudflare Realtime                                │  │
│  │  • WebSocket Management                                            │  │
│  │  • Session Tracking                                                │  │
│  │  • Message Routing                                                 │  │
│  └────────────────────────┬───────────────────────────────────────────┘  │
│                           │                                             │
│                           │ HTTP/JSON                                   │
│                           │                                             │
│  ┌────────────────────────▼───────────────────────────────────────────┐  │
│  │         Cloudflare Workers + Agents SDK ("THE BRAIN")              │  │
│  │  ┌──────────────────────────────────────────────────────────────┐  │  │
│  │  │  Agent Orchestrator                                          │  │  │
│  │  │  • Command Interpretation                                    │  │  │
│  │  │  • NLP Processing                                            │  │  │
│  │  │  • Routing Logic                                             │  │  │
│  │  │  • Session Management                                        │  │  │
│  │  └──────────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────┬───────────────────────────────────────────┘  │
│                           │                                             │
│                           │ Internal RPC                                │
│                           │                                             │
│  ┌────────────────────────▼───────────────────────────────────────────┐  │
│  │              Durable Objects (State + Autonomy)                    │  │
│  │                                                                    │  │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐   │  │
│  │  │ WebsiteMonitor  │  │ WebsiteMonitor  │  │ WebsiteMonitor  │   │  │
│  │  │  (example.com)  │  │ (github.com)    │  │  (ycombinator)  │   │  │
│  │  │                 │  │                 │  │                 │   │  │
│  │  │ State:          │  │ State:          │  │ State:          │   │  │
│  │  │ • URL           │  │ • URL           │  │ • URL           │   │  │
│  │  │ • Hash          │  │ • Hash          │  │ • Hash          │   │  │
│  │  │ • HTML          │  │ • HTML          │  │ • HTML          │   │  │
│  │  │ • SessionID     │  │ • SessionID     │  │ • SessionID     │   │  │
│  │  │                 │  │                 │  │                 │   │  │
│  │  │ ⏰ Alarm: 10min │  │ ⏰ Alarm: 10min │  │ ⏰ Alarm: 10min │   │  │
│  │  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘   │  │
│  │           │                    │                    │             │  │
│  └───────────┼────────────────────┼────────────────────┼─────────────┘  │
│              │                    │                    │                │
│              └────────────────────┴────────────────────┘                │
│                                   │                                     │
│              ┌────────────────────┴─────────────────────┐               │
│              │                                          │               │
│              ▼                                          ▼               │
│  ┌──────────────────────┐                  ┌──────────────────────┐    │
│  │   Workers AI         │                  │   External Web       │    │
│  │   (Llama 3.3)        │                  │   (Monitored Sites)  │    │
│  │                      │                  │                      │    │
│  │  • Semantic Analysis │                  │  • example.com       │    │
│  │  • Content Compare   │                  │  • github.com        │    │
│  │  • Summary Generate  │                  │  • Any website       │    │
│  └──────────────────────┘                  └──────────────────────┘    │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

## Detailed Component Interaction

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      INITIALIZATION FLOW                                │
└─────────────────────────────────────────────────────────────────────────┘

User                Pages              Worker+Agent         DurableObject
 │                   │                      │                      │
 │  "monitor x.com"  │                      │                      │
 ├──────────────────>│                      │                      │
 │                   │  POST /agent         │                      │
 │                   ├─────────────────────>│                      │
 │                   │  {msg, sessionId}    │                      │
 │                   │                      │                      │
 │                   │                      │  Interpret Command   │
 │                   │                      │  Extract URL         │
 │                   │                      │  Get/Create DO       │
 │                   │                      │                      │
 │                   │                      │  POST /start         │
 │                   │                      ├─────────────────────>│
 │                   │                      │  {url, sessionId}    │
 │                   │                      │                      │
 │                   │                      │                      │  Store State
 │                   │                      │                      │  Set Alarm
 │                   │                      │                      │
 │                   │                      │  Success Response    │
 │                   │                      │<─────────────────────┤
 │                   │  {success: true}     │                      │
 │                   │<─────────────────────┤                      │
 │  "✅ Monitoring   │                      │                      │
 │   started"        │                      │                      │
 │<──────────────────┤                      │                      │
 │                   │                      │                      │

┌─────────────────────────────────────────────────────────────────────────┐
│                    AUTONOMOUS MONITORING FLOW                           │
└─────────────────────────────────────────────────────────────────────────┘

  ⏰ 10 minutes later...

DurableObject      Workers AI        External Site      Realtime        User
     │                  │                  │               │              │
     │  Alarm Fires!    │                  │               │              │
     │  (automatic)     │                  │               │              │
     │                  │                  │               │              │
     │  Fetch Website   │                  │               │              │
     ├─────────────────────────────────────>│               │              │
     │                  │    GET x.com     │               │              │
     │                  │                  │               │              │
     │                  │    HTML Response │               │              │
     │<─────────────────────────────────────┤               │              │
     │                  │                  │               │              │
     │  Hash Content    │                  │               │              │
     │  Compare Hash    │                  │               │              │
     │  Change Detected!│                  │               │              │
     │                  │                  │               │              │
     │  Analyze Changes │                  │               │              │
     ├─────────────────>│                  │               │              │
     │  Old/New HTML    │                  │               │              │
     │                  │  LLM Processing  │               │              │
     │                  │  (Llama 3.3)     │               │              │
     │                  │                  │               │              │
     │  Summary Result  │                  │               │              │
     │<─────────────────┤                  │               │              │
     │  "Banner changed"│                  │               │              │
     │                  │                  │               │              │
     │  Send Alert      │                  │               │              │
     ├──────────────────────────────────────────────────────>│              │
     │                  │                  │  {alert}      │              │
     │                  │                  │               │  Push Alert  │
     │                  │                  │               ├─────────────>│
     │                  │                  │               │  "🔄 Content │
     │                  │                  │               │   changed!"  │
     │                  │                  │               │              │
     │  Set Next Alarm  │                  │               │              │
     │  (10 min)        │                  │               │              │
     │                  │                  │               │              │
     └──────[Wait 10 minutes and repeat]──────────────────────────────────┘
```

## State Management in Durable Objects

```
┌─────────────────────────────────────────────────────────────────┐
│             Durable Object: WebsiteMonitor                      │
│             (One instance per monitored website)                │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              Persistent Storage                           │  │
│  │                                                           │  │
│  │  Key                  │  Value                           │  │
│  │  ────────────────────┼──────────────────────────────────│  │
│  │  url                 │  "https://example.com"           │  │
│  │  contentHash         │  "abc123def456..."               │  │
│  │  previousHtml        │  "<html>...</html>"              │  │
│  │  realtimeSessionId   │  "session_xyz789"                │  │
│  │  checkIntervalMinutes│  10                              │  │
│  │  isActive            │  true                            │  │
│  │  lastCheckTime       │  1699372800000                   │  │
│  │  lastStatus          │  200                             │  │
│  │  checkCount          │  42                              │  │
│  │                                                           │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              Alarm Scheduler                              │  │
│  │                                                           │  │
│  │  Next Execution: 2024-11-07 12:10:00 UTC                 │  │
│  │  Status: Active                                           │  │
│  │  Handler: async alarm() { ... }                          │  │
│  │                                                           │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              Methods                                      │  │
│  │                                                           │  │
│  │  • fetch(request)      - Handle commands                 │  │
│  │    - POST /start       - Begin monitoring                │  │
│  │    - POST /stop        - Stop monitoring                 │  │
│  │    - GET /status       - Get current status              │  │
│  │                                                           │  │
│  │  • alarm()             - Autonomous execution            │  │
│  │    - Fetch website                                       │  │
│  │    - Check status                                        │  │
│  │    - Compare content                                     │  │
│  │    - Analyze with LLM                                    │  │
│  │    - Send alerts                                         │  │
│  │    - Reschedule                                          │  │
│  │                                                           │  │
│  │  • performWebsiteCheck() - Core monitoring logic         │  │
│  │  • analyzeContentChange() - LLM integration              │  │
│  │  • sendAlert()         - Realtime push                   │  │
│  │  • hashContent()       - SHA-256 hashing                 │  │
│  │                                                           │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow: Change Detection

```
┌─────────────────────────────────────────────────────────────────┐
│              CHANGE DETECTION ALGORITHM                         │
└─────────────────────────────────────────────────────────────────┘

START: Alarm fires
  │
  ▼
┌─────────────────────┐
│ Fetch Website       │
│ GET https://x.com   │
└──────┬──────────────┘
       │
       ▼
┌─────────────────────┐      ┌──────────────────┐
│ Check HTTP Status   ├─────>│ Status != 200?   │
└─────────────────────┘      └────┬─────────┬───┘
                                  │         │
                            YES   │         │ NO
                                  │         │
                                  ▼         ▼
                    ┌─────────────────┐   ┌──────────────────┐
                    │ Send Alert:     │   │ Get HTML Content │
                    │ "Site Down!"    │   └────────┬─────────┘
                    └─────────────────┘            │
                                                   ▼
                                        ┌──────────────────┐
                                        │ Calculate Hash   │
                                        │ SHA-256(HTML)    │
                                        └────────┬─────────┘
                                                 │
                                                 ▼
                                        ┌──────────────────┐
                                        │ Load Previous    │
                                        │ Hash from Storage│
                                        └────────┬─────────┘
                                                 │
                                                 ▼
                          ┌──────────────────────────────────┐
                          │ Compare Hashes                   │
                          │ newHash === previousHash?        │
                          └────────┬─────────────────┬───────┘
                                   │                 │
                             YES   │                 │ NO
                          (no change)           (changed!)
                                   │                 │
                                   ▼                 ▼
                          ┌──────────────┐  ┌────────────────────┐
                          │ Silent       │  │ Analyze with LLM   │
                          │ (no alert)   │  │ Llama 3.3          │
                          └──────────────┘  └──────────┬─────────┘
                                                       │
                                                       ▼
                                            ┌──────────────────────┐
                                            │ Get Summary          │
                                            │ "Banner changed..."  │
                                            └──────────┬───────────┘
                                                       │
                                                       ▼
                                            ┌──────────────────────┐
                                            │ Store New Hash       │
                                            │ Store New HTML       │
                                            └──────────┬───────────┘
                                                       │
                                                       ▼
                                            ┌──────────────────────┐
                                            │ Send Alert via       │
                                            │ Realtime WebSocket   │
                                            └──────────────────────┘
                                                       │
  ┌────────────────────────────────────────────────────┘
  │
  ▼
┌─────────────────────────────────────┐
│ Schedule Next Alarm                 │
│ Date.now() + (10 * 60 * 1000)       │
└─────────────────────────────────────┘
  │
  ▼
END (wait for next alarm)
```

## LLM Integration Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                  WORKERS AI (Llama 3.3)                         │
└─────────────────────────────────────────────────────────────────┘

Input:
┌─────────────────────────────────────────────────────────────────┐
│ Prompt:                                                         │
│ ─────────────────────────────────────────────────────────────  │
│ You are a website analyst. Compare these HTML versions         │
│ and summarize the semantic difference.                          │
│                                                                 │
│ Old HTML:                                                       │
│ <html>                                                          │
│   <h1>Welcome</h1>                                              │
│   <p>Old content here</p>                                       │
│ </html>                                                         │
│                                                                 │
│ New HTML:                                                       │
│ <html>                                                          │
│   <h1>Welcome - Now with AI!</h1>                               │
│   <p>New AI-powered content</p>                                 │
│ </html>                                                         │
│                                                                 │
│ Summary:                                                        │
└─────────────────────────────────────────────────────────────────┘
         │
         │ POST to Workers AI
         │ Model: @cf/meta/llama-3.3-70b-instruct-fp8-fast
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│                  LLM Processing (~100-200ms)                    │
│                                                                 │
│  1. Tokenize input                                              │
│  2. Analyze semantic differences                                │
│  3. Focus on content, not code                                  │
│  4. Generate concise summary                                    │
│  5. Return natural language                                     │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼
Output:
┌─────────────────────────────────────────────────────────────────┐
│ Response:                                                       │
│ ───────────────────────────────────────────────────────────── │
│ {                                                               │
│   "response": "Homepage updated to emphasize new AI features    │
│                in headline and main content description.",      │
│   "tokens": 142                                                 │
│ }                                                               │
└─────────────────────────────────────────────────────────────────┘
```

## Scalability Model

```
┌─────────────────────────────────────────────────────────────────┐
│                    HORIZONTAL SCALING                           │
└─────────────────────────────────────────────────────────────────┘

User 1                          User 2                  User N
  │                               │                       │
  │ monitor site1.com             │ monitor site2.com     │ monitor siteN.com
  │                               │                       │
  ▼                               ▼                       ▼
┌────────────────────────────────────────────────────────────────┐
│              Cloudflare Workers (Shared)                       │
│                    Auto-scales to demand                        │
└───┬────────────────────────┬───────────────────────┬───────────┘
    │                        │                       │
    ▼                        ▼                       ▼
┌─────────┐              ┌─────────┐             ┌─────────┐
│   DO    │              │   DO    │             │   DO    │
│ site1   │              │ site2   │     ...     │ siteN   │
│         │              │         │             │         │
│ ⏰ Alarm │              │ ⏰ Alarm │             │ ⏰ Alarm │
└─────────┘              └─────────┘             └─────────┘

Each DO:
• Isolated state
• Independent alarms
• Autonomous execution
• No shared resources
• Linear scaling

Cost Model:
─────────────
Sites    Checks/Day    LLM Calls/Day    Cost/Month
  1         144              2              FREE
 10       1,440             20              FREE
100      14,400            200            $5-10
1000    144,000          2,000           $50-100
```

## Security Model

```
┌─────────────────────────────────────────────────────────────────┐
│                      SECURITY LAYERS                            │
└─────────────────────────────────────────────────────────────────┘

Layer 1: Frontend (Pages)
┌─────────────────────────────────────────────────────────────────┐
│ • HTTPS only                                                    │
│ • CSP headers                                                   │
│ • XSS prevention                                                │
│ • Input sanitization                                            │
└─────────────────────────────────────────────────────────────────┘

Layer 2: WebSocket (Realtime)
┌─────────────────────────────────────────────────────────────────┐
│ • Session validation                                            │
│ • Message authentication                                        │
│ • Rate limiting                                                 │
│ • Connection encryption                                         │
└─────────────────────────────────────────────────────────────────┘

Layer 3: Worker (Agents SDK)
┌─────────────────────────────────────────────────────────────────┐
│ • URL validation                                                │
│ • Command sanitization                                          │
│ • CORS configuration                                            │
│ • Request throttling                                            │
└─────────────────────────────────────────────────────────────────┘

Layer 4: Durable Objects
┌─────────────────────────────────────────────────────────────────┐
│ • Isolated storage                                              │
│ • Namespace separation                                          │
│ • Transactional updates                                         │
│ • Encrypted at rest                                             │
└─────────────────────────────────────────────────────────────────┘

Layer 5: Workers AI
┌─────────────────────────────────────────────────────────────────┐
│ • Input truncation (5000 chars)                                 │
│ • Rate limiting                                                 │
│ • Output validation                                             │
│ • No data retention                                             │
└─────────────────────────────────────────────────────────────────┘
```

These diagrams provide a complete visual understanding of the system architecture!
