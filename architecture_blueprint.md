# 📐 Intentio Platform — Architectural & System Design Blueprint
### 🏆 Official Architecture Submission for the **Atom Quest Hackathon 2026**
> **GitHub Repository:** [https://github.com/MITHILESHK11/IntentIO](https://github.com/MITHILESHK11/IntentIO)  
> **Live Hosted Portal:** [https://intentio-portal-448887775946.us-central1.run.app](https://intentio-portal-448887775946.us-central1.run.app)  
> **Database Platform:** MongoDB Cloud Atlas Cluster (Native Driver Layer)

This document details the architectural specifications, data flows, state synchronization mechanisms, and multi-tool agent routing protocols of the **Intentio OKR & Performance Management Platform**.

---

## ── 1. Architectural System Overview ──────────────────────────────────────────

The Intentio architecture is built on Next.js 16 standalone containerized nodes, leveraging a reactive state loop sync between the frontend Zustand context and the serverless MongoDB data collections.

```mermaid
graph TB
    subgraph Client Layer [Client-Side UI - Next.js App Router]
        ZustandStore[Zustand Global Store]
        DashboardView[Interactive Dashboard Tabs]
        CopilotDrawer[AI Copilot Drawer Panel]
        ConsoleFeeds[Diagnostic Console Log Feed]
        ZustandStore -->|Reactive Sync| DashboardView
    end

    subgraph Server Layer [Server Actions & Routing]
        ServerActions[Server Actions Ledger]
        NextAuth[NextAuth.js Credentials / SSO]
        AIAgentPost[POST /api/ai/copilot]
        Gemini[Google Gemini Reasoning Engine]
    end

    subgraph Data Layer [Database & Logging]
        MongoDb[(MongoDB Cloud Atlas Cluster)]
        AuditLedger[Cron Audit Logs Collection]
    end

    DashboardView -->|Dispatches mutation| ServerActions
    CopilotDrawer -->|Streams events| AIAgentPost
    AIAgentPost -->|Queries and routes| Gemini
    
    ServerActions -->|Transaction hooks| MongoDb
    AIAgentPost -->|Direct DB Tools| MongoDb
    MongoDb -->|Logs actions| AuditLedger
    
    ServerActions -->|Re-fetches and syncs| ZustandStore
```

---

## ── 2. Gemini Multi-Agent Tool Calling Loop ──────────────────────────────────

When the user queries the AI Copilot, the prompt flows through a secure intent router that decides whether to trigger specialized DB-backed agent tools natively via Gemini tool-calls before returning the response:

```mermaid
sequenceDiagram
    autonumber
    actor User as Portal User (Emp/Mgr/Admin)
    participant Drawer as AI Drawer Interface
    participant Router as API Router (POST /api/ai/copilot)
    participant Tools as DB-Backed Agent Tools Ledger
    participant DB as MongoDB Cloud Atlas Database
    participant LLM as Google Gemini Engine

    User->>Drawer: Submits prompt / Quick Card action
    Drawer->>Router: POST Request (JSON Stream payload)
    Router->>Router: Parse User Role & RBAC rules
    
    alt Matching Trigger Keyword Detected
        Router->>Tools: Invoke corresponding Agent Tool (e.g., aiReviewDraftingTool)
        Tools->>DB: Execute secure Native Collection Mutation
        DB-->>Tools: Returns transactional data metadata
        Tools-->>Router: Tool execution status complete
        Router->>Drawer: Stream event: tool_start & tool_complete
    else Conversational Intent Only
        Router->>LLM: Dispatch context-augmented prompt
        LLM-->>Router: Stream clean text paragraphs
    end

    Router->>Drawer: Stream event: message content
    Drawer-->>User: Renders bubble response & flashes console diagnostic lines
    Drawer->>User: Automatically triggers getDatabaseStateAction() to sync UI
```

---

## ── 3. Featured AI Orchestration Functions ────────────────────────────────────

The core innovation of Intentio's AI layer is its ability to perform secure, stateful transactional overrides using Gemini-backed agent functions:

### 📑 1. Performance Review Auto-Drafting (`aiReviewDraftingTool`)
*   **Orchestration Logic:** The tool queries direct report goals and check-in scorecards to compile metric completions, UoM progress scores, and active logs.
*   **Execution:** Generates a structured performance review draft natively inside the database, ready for managers to tweak and finalize.

### ⚖️ 2. Operational Workload Balancer (`aiWorkloadBalancerTool`)
*   **Orchestration Logic:** Analyzes individual weight assignments across the team scorecard matrix to find overloaded individuals (over 100%) or under-utilized capacity.
*   **Execution:** Re-balances the weights programmatically, creating balanced distributions that strictly respect the compliance constraints of the business.

---

## ── 4. Strict Compliance Policy Rules ─────────────────────────────────────────

1. **Maximum Ceiling Policy**:
   * No scorecard may exceed **8 goals**. If exceeded, the dashboard validation banner flags a critical error block and denies submission.
2. **Exactly 100% Weightage Rule**:
   * The sum weightage of all goals must equal **exactly 100%** before the employee can submit the scorecard.
3. **Role-Based State Transition Cycle**:
   ```mermaid
   stateDiagram-v2
       [*] --> Draft: User seeds/adds goals
       Draft --> Pending_Approval: Employee clicks "Submit Scorecard" (Locked for edits)
       Pending_Approval --> Approved: Manager reviews and approves (Locked for employee/manager edits)
       Pending_Approval --> Draft: Manager rejects and returns (Unlocked for employee edits)
   ```
