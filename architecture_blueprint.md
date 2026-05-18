# Intentio Platform — Architectural & System Design Blueprint

This document details the architectural specifications, data flows, state synchronization mechanisms, and multi-tool agent routing protocols of the **Intentio OKR & Performance Management Platform**.

---

## ── 1. Architectural System Overview ──────────────────────────────────────────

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
        Prisma[Prisma ORM Client]
        PostgreSQL[(Supabase PostgreSQL / SQLite)]
        AuditLedger[Cron Audit Logs table]
    end

    DashboardView -->|Dispatches mutation| ServerActions
    CopilotDrawer -->|Streams events| AIAgentPost
    AIAgentPost -->|Queries and routes| Gemini
    
    ServerActions -->|Transaction hooks| Prisma
    AIAgentPost -->|Direct DB Tools| Prisma
    Prisma -->|Persists schema| PostgreSQL
    Prisma -->|Logs actions| AuditLedger
    
    ServerActions -->|Re-fetches and syncs| ZustandStore
```

---

## ── 2. The 25-Tool Multi-Agent Reasoning Loop ──────────────────────────────────

When the user queries the AI Copilot, the prompt flows through a deterministic intent parsing engine that determines whether to invoke one of the **25 specialized DB-backed agent tools** before calling Google Gemini for final response synthesis:

```mermaid
sequenceDiagram
    autonumber
    actor User as Portal User (Emp/Mgr/Admin)
    participant Drawer as AI Drawer Interface
    participant Router as API Router (POST /api/ai/copilot)
    participant Tools as DB-Backed Agent Tools Ledger
    participant DB as Supabase PostgreSQL Database
    participant LLM as Google Gemini Engine

    User->>Drawer: Submits prompt / Quick Card action
    Drawer->>Router: POST Request (JSON Stream payload)
    Router->>Router: Parse User Role & RBAC rules
    
    alt Matching Trigger Keyword Detected
        Router->>Tools: Invoke corresponding Agent Tool (e.g., autoDraftScorecardTool)
        Tools->>DB: Execute secure Prisma Transaction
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

## ── 3. Strict Compliance Policy Rules ─────────────────────────────────────────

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
