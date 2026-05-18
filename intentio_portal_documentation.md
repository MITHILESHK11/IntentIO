# 🌟 Intentio Portal: Enterprise Performance Aligner & AI Copilot
### 🏆 Official Submission for the **Atom Quest Hackathon 2026**
> **GitHub Repository:** [https://github.com/MITHILESHK11/IntentIO](https://github.com/MITHILESHK11/IntentIO)  
> **Live Hosted Portal:** [https://intentio-portal-448887775946.us-central1.run.app](https://intentio-portal-448887775946.us-central1.run.app)  
> **Corporate Security Standard:** NextAuth v5 (Auth.js) · Microsoft Entra ID SSO · MongoDB Cloud Atlas

---

## 1. Executive Summary

Corporate goal tracking is notoriously fragmented. Organizations struggle with "spreadsheet debt"—isolated Excel files, unbalanced capacity weights, opaque managers, and delayed compliance reports.

**Intentio Portal** is a production-grade, serverless enterprise platform built to streamline the entire performance cycle. By enforcing a **strict 100% capacity balance rule**, introducing **custom mathematical Unit of Measure (UoM) progress tracking**, and integrating an autonomous **Gemini-powered AI Agent Copilot**, Intentio transforms performance management from a static administrative chore into a dynamic, intelligent workspace.

---

## 2. Platform Architecture

The Intentio Portal is built on a high-availability, serverless architecture designed for sub-second page loads and seamless transactional updates.

```mermaid
graph TD
    %% Client Layer
    User[Chrome / Edge Client] ---|HTTPS / WSS| CDN[Google Cloud Load Balancer]
    CDN ---|Proxy Traffic| CloudRun[Google Cloud Run Serverless Container]

    %% Middleware & Routing
    subgraph NextJS ["Next.js standalone Container (Node.js 20 Alpine)"]
        Router[App Router Engine]
        AuthEngine[NextAuth v5 Middleware]
        APIRoute[API Routes & Server Actions]
        AIService[AI Agent Service /api/ai/copilot]
    end

    CloudRun --> Router
    Router --> AuthEngine
    Router --> APIRoute
    Router --> AIService

    %% Authentication Providers
    subgraph IdentityProviders ["Identity Providers"]
        Creds[Credentials Provider (Bcrypt Hash)]
        EntraID[Microsoft Entra ID / Azure AD SSO]
    end

    AuthEngine --> Creds
    AuthEngine --> EntraID

    %% AI Loop
    subgraph GeminiNetwork ["Google AI Services"]
        GeminiAPI[Gemini 2.5 Flash API]
        AITools[Copilot Function Toolkit]
    end

    AIService -->|Streaming JSON Trace| GeminiAPI
    GeminiAPI -->|Tool Call Validation| AITools
    AITools -->|Write Transactions| MongoDb

    %% Database Layer
    subgraph DatabaseLayer ["Database Storage"]
        MongoDb[(MongoDB Cloud Atlas Cluster)]
        AuditTrail[(Immutable Governance Logs)]
    end

    APIRoute -->|Native Driver Connection| MongoDb
    APIRoute -->|Write Event Trail| AuditTrail
```

---

## 3. High-Fidelity User Journeys

The platform securely segregates workflows into three distinct roles, each representing a highly optimized business domain.

| Role | Core Thesis | Primary Platform Capabilities |
| :--- | :--- | :--- |
| **HR / Governance Admin** | Institutional alignment and compliance risk mitigation. | Running system-wide compliance sweeps, monitoring grace periods, viewing the immutable audit trail of all manager adjustments. |
| **Team Manager** | Direct report coaching and alignment adjustments. | Reviewing and auditing direct report scorecards, overriding targets and weight distributions inline, locking/unlocking employee goal sheets. |
| **Corporate Employee** | Individual contribution and progress logging. | Drafting goal sheets that sum to exactly 100% capacity, logging quarterly achievements, viewing calculations in real time. |

---

## 4. Deep-Dive Feature Set

### ⚖️ Strict 100% Capacity Balance Engine
Employees cannot submit a goal sheet unless their combined goal weights sum to **exactly 100%**. This eliminates "goal inflation" and forces employees to prioritize their time under realistic capacity constraints.
*   The dashboard dynamically updates weight calculations on every keystroke.
*   Submit buttons are blocked until the state is verified as `✓ Valid (100%/100%)`.

### 📊 Mathematical Unit of Measure (UoM) Solver
Goal progress is computed dynamically based on the specific **Unit of Measure (UoM)** mapped to the goal:
*   **`% (Higher is better)`** (e.g., Target: 75% | Actual: 60% ➔ **80% Progress**)
*   **`ms (Lower is better)`** (e.g., Target: 120ms | Actual: 100ms ➔ **120% Progress**)
*   **`USD (Higher is better)`** (e.g., Target: $1,000,000 | Actual: $1,200,000 ➔ **120% Progress**)
*   **`Count (Higher is better)`** (e.g., Target: 10 units | Actual: 8 units ➔ **80% Progress**)

### 🤖 Gemini-Powered Multi-Agent Copilot
Instead of a simple chatbot, Intentio features an **autonomous agent** built directly on `gemini-2.5-flash`. The agent is bound to your actual MongoDB database through native transactional tools:
1.  **AI Review Drafting Tool (`aiReviewDraftingTool`):** Automatically sweeps direct report goals and writes a personalized, data-driven quarterly performance review draft.
2.  **AI Workload Balancer Tool (`aiWorkloadBalancerTool`):** Re-allocates goal weights dynamically across the team to balance operational capacity, ensuring that no employee is overloaded.
*   **Real-time Streaming Drawer:** The copilot features a terminal ledger that streams raw JSON agent thoughts and execution traces in real time, showing the exact tools the AI decides to execute.

---

## 5. Technology Stack & Security

*   **Frontend Framework:** Next.js 16 (App Router) styled with optimized Vanilla CSS custom themes. Supports gorgeous native animations and real-time canvas confetti bursts upon cycle achievements.
*   **Runtime Security:**
    *   **NextAuth v5 (Auth.js Beta):** Implements secure JWT session tokenization, automatic Cross-Site Request Forgery (CSRF) protection, and OAuth 2.0 authorization flows.
    *   **Microsoft Entra ID SSO:** Ready for corporate single sign-on using the Microsoft Graph API.
    *   **Password Cryptography:** Fast, secure salt hashing via `bcryptjs`.
*   **Container Infrastructure:** Optimized multi-stage Docker environment running on Node 20-Alpine. Leverages **Next.js Standalone Tracing** to compress container sizes from 1.2GB down to 140MB for rapid, autoscaling serverless deployment.

---

## 6. Live Deployment & Credentials Matrix

### 🔗 Live URL
👉 **[https://intentio-portal-448887775946.us-central1.run.app](https://intentio-portal-448887775946.us-central1.run.app)**

> [!NOTE]
> All corporate users in the database share the same testing password: **`Intentio@2026`**

### 🔑 Credentials Matrix

| Workspace Role | User Name | Account Email Address | Test Password | Demo Focus |
| :--- | :--- | :--- | :--- | :--- |
| **HR / Governance Admin** | Alice Vance | `alice.vance@intentio.com` | `Intentio@2026` | Audit logging, compliance sweeps, administrative locks. |
| **Team Manager** | John Connor | `john.connor@intentio.com` | `Intentio@2026` | Scorecard review, inline overrides, AI review drafting. |
| **Corporate Employee** | Sarah Connor | `sarah.connor@intentio.com` | `Intentio@2026` | Goal drafting, 100% capacity check, quarterly progress logging. |

---

## 7. Local Setup & Environment Reference

To run this project locally, create a `.env` file in the root directory:

```env
# Node Environment
NODE_ENV=development

# NextAuth Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=[SECURE_NEXTAUTH_SECRET_SET_IN_ENVIRONMENT]

# Auth.js v5 Variables (Required for Production/Serverless Containers)
AUTH_TRUST_HOST=true
AUTH_SECRET=[SECURE_NEXTAUTH_SECRET_SET_IN_ENVIRONMENT]

# Database Connection
DATABASE_URL=[SECURE_MONGODB_ATLAS_CONNECTION_STRING]

# Google Gemini API
GEMINI_MODEL=gemini-2.5-flash
GEMINI_API_KEY=[SECURE_GEMINI_API_KEY]

# Microsoft Entra ID (Azure AD) Single Sign-On
AZURE_AD_CLIENT_ID=73595940-3cef-4b60-ba0c-ceca81359504
AZURE_AD_CLIENT_SECRET=[SECURE_CLIENT_SECRET_SET_IN_ENVIRONMENT_VARIABLES]
AZURE_AD_TENANT_ID=8ce95091-77a4-48a1-832c-e6b3acae4174
NEXT_PUBLIC_AZURE_AD_CLIENT_ID=73595940-3cef-4b60-ba0c-ceca81359504
```

### ⚙️ Build and Seeding Instructions
```bash
# 1. Install dependencies
npm install

# 2. Seed the MongoDB Cloud Database
npm run db:seed

# 3. Start development server
npm run dev

# 4. Build production bundle locally
npm run build
```

---

## 8. Summary of Accomplished Innovations

*   **Automated standalone container tracing** yielding hyper-fast Cloud Run cold-starts.
*   **Fully integrated Gemini Orchestrator loop** capable of executing transactional database edits natively via custom tools.
*   **Class-based dark/light mode toggle system** with persistence, rendering beautifully on system dark theme hosts without contrast loss.
*   **Pre-configured MongoDB seed automation** ensuring one-click corporate deployment readiness.
