# 🎯 Intentio — Enterprise Performance OKR & AI Workspace Copilot Platform
### 🏆 Official Submission for the **Atom Quest Hackathon 2026**
> **GitHub Repository:** [https://github.com/MITHILESHK11/IntentIO](https://github.com/MITHILESHK11/IntentIO)  
> **Live Hosted Portal:** [https://intentio-portal-448887775946.us-central1.run.app](https://intentio-portal-448887775946.us-central1.run.app)  
> **Corporate Security Standard:** NextAuth v5 (Auth.js) · Microsoft Entra ID SSO · MongoDB Cloud Atlas

Intentio is a premium, high-performance operational alignment and scorecard tracking platform designed for modern enterprises. It integrates strict role-based compliance rules, transactional goal workflows, a **class-based persistent theme system**, and an intelligent **Multi-Agent Workspace Copilot system** equipped with specialized database-backed agent tools.

---

## ── 🚀 Key Operational Features (Initial Problem Statement) ───────────────────

Intentio implements rigorous organizational scorecards with strict constraints and role-based validation systems:

1. **Compliance Weighting Constraints**:
   * **Exactly 100% Weightage**: The total weightage sum of all goals mapped to an individual scorecard must equal **exactly 100%**. If the sum is higher or lower, the portal flags a warning banner, and submission is blocked.
   * **Scorecard Goal Ceiling**: To avoid performance fragmentation, each scorecard is limited to a maximum of **8 active goals**.
2. **Strict Scorecard State Management**:
   * `Draft`: Employees can create, edit, delete, or re-draft goals.
   * `Pending Approval`: Once weightages equal 100%, the employee can submit the scorecard. This **locks** the goals from further modifications by the employee and hands control to their manager.
   * `Approved`: The manager reviews the submitted goals and approves the scorecard, **locking** it completely for both employee and manager edits.
   * `Draft (Rejected)`: If rejected by the manager, the card status is returned to `Draft` and unlocked for editing, automatically raising an in-app compliance alert.
3. **Dynamic UoM Progress Solvers**:
   * Progress scores are calculated dynamically depending on the mapped Unit of Measure (UoM):
     * `% (Higher is better)`: (Actual / Target) * 100
     * `ms (Lower is better)`: (Target / Actual) * 100
     * `USD (Higher is better)`: (Actual / Target) * 100
     * `Count (Higher is better)`: (Actual / Target) * 100
4. **Check-ins and Performance Appraisals**:
   * Employees log actual achievements against their goals.
   * Managers retain administrative power to perform direct database overrides on targets or weightages.

---

## ── 🧠 The AI Workspace Copilot Drawer (Agentic Tools) ──────────────────────

Intentio features an interactive sliding **Workspace Copilot drawer** integrated directly with the database layer. Rather than acting as a simple text chatbot, the AI executes structured workflows, triggers database procedures, and narrates business metrics through **specialized agentic tools**:

### 🌟 Core Featured Agent Tools:
* **AI Review Drafting Tool (`aiReviewDraftingTool`)**: Sweeps team progress and auto-generates structured performance reviews.
* **AI Workload Balancer Tool (`aiWorkloadBalancerTool`)**: Programmatically distributes goal weights across the team to balance capacity.
* **Goal Generator Tool**: Auto-seeds compliant SMART goals (summing to exactly 100%) in a single click.
* **Goal Validator Tool**: Scans descriptions and weight metrics against strict organizational policy rules.
* **Progress Summary Tool**: Aggregates check-in achievements to present concise progress briefs.
* **Team Insights Tool**: Summarizes completion timelines and lagging milestones across direct reports.
* **Team Risk Detector Tool**: Sweeps the database to find reports with inactive check-ins or 0% overall progress.
* **Org Analytics Tool**: Displays global organizational goal tallies, active users, and global averages.

---

## ── 📐 System Architecture & Flow Diagrams ──────────────────────────────────────

### Client-Server State Sync Loop
The diagram below details how the client-side Zustand store immediately captures Server Action transactions to ensure real-time UI synchronization:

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
        AuditLedger[Cron Audit Logs table]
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

## ── 🔑 Default Seed Credentials ──────────────────────────────────────────────

For live testing and verification, all seeded corporate users share the same test password **`Intentio@2026`**:

| Active Role | User Name | Account Email Address | Focus & Access Privileges |
|---|---|---|---|
| **Employee** | Sarah Connor | `sarah.connor@intentio.com` | Create scorecards, run Q1 check-ins, auto-draft SMART goals, submit scorecard for approval. |
| **Manager** | John Connor | `john.connor@intentio.com` | Conduct direct report audits, override targets/weights, execute scorecard approvals/rejections, review team analytics. |
| **Admin** | Alice Vance | `alice.vance@intentio.com` | Full organizational oversight, org analytics, suspicious logs audit sweeps, completion rate reporting, policy checks. |

---

## ── 🛠️ Installation & Local Development ──────────────────────────────────────

Deploy the project locally on your machine with these simple steps:

1. **Environment Setup**:
   Create a `.env` file at the root directory of the application:
   ```env
    NODE_ENV=development
    NEXTAUTH_URL=http://localhost:3000
    NEXTAUTH_SECRET=[SECURE_NEXTAUTH_SECRET_SET_IN_ENVIRONMENT]
    
    AUTH_TRUST_HOST=true
    AUTH_SECRET=[SECURE_NEXTAUTH_SECRET_SET_IN_ENVIRONMENT]
    
    DATABASE_URL=[SECURE_MONGODB_ATLAS_CONNECTION_STRING]
    
    GEMINI_MODEL=gemini-2.5-flash
    GEMINI_API_KEY=[SECURE_GEMINI_API_KEY]
    
    AZURE_AD_CLIENT_ID=73595940-3cef-4b60-ba0c-ceca81359504
    AZURE_AD_CLIENT_SECRET=[SECURE_CLIENT_SECRET_SET_IN_ENVIRONMENT_VARIABLES]
    AZURE_AD_TENANT_ID=8ce95091-77a4-48a1-832c-e6b3acae4174
    NEXT_PUBLIC_AZURE_AD_CLIENT_ID=73595940-3cef-4b60-ba0c-ceca81359504
    ```

2. **Install Workspace Dependencies**:
   ```bash
   npm install
   ```

3. **Seed Cloud Database**:
   ```bash
   npm run db:seed
   ```

4. **Launch Next.js Dev Server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your web browser.

5. **Validate Production Bundle**:
   ```bash
   npm run build
   ```
