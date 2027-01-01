<p align="center">
  <img src="docs/assets/mcp-architecture.png" alt="Yihetong AI Electronic Contract MCP Plugin & Controlled Gateway Architecture (yht-mcp-baseline/v1)" width="100%">
</p>

<h1 align="center">yihetong-contract-mcp</h1>

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-echo-huang0010-yihetong-contract-mcp-054cfbe4/badge.svg)](https://www.tensorblock.co/mcp/servers/github-echo-huang0010-yihetong-contract-mcp-054cfbe4)


<p align="center">
  <strong>Controlled AI Electronic Contract MCP Server &amp; Multi-Host Agent Plugin for Yihetong / Contract.Pro</strong>
</p>

<p align="center">
  <a href="README.md">中文文档</a> ·
  <a href="https://yihetong.yi-types.com/">Website</a> ·
  <a href="https://smart.yi-types.com/">Open Platform</a> ·
  <a href="https://github.com/Echo-Huang0010/yihetong-contract">Main Repo (GitHub)</a> ·
  <a href="https://gitee.com/yi-lian-shu-ju/Contract.Pro">Main Repo (Gitee)</a> ·
  <a href="SUPPORT_MATRIX.md">Support Matrix</a>
</p>

> Official external AI plugin & MCP Server for **Yihetong / Contract.Pro (formerly Mini-Contract)** implementing the unified `yht-mcp-baseline/v1` specification (plugin version `2.2.2`, Official MCP Registry ID: `com.yi-types.esign/yihetong-contract`).
>
> Works out of the box with **Claude Code**, **OpenAI Codex**, **Cursor**, **WorkBuddy / CodeBuddy**, **ZCode**, **Pi**, **Dify**, **Coze**, and enterprise S2S agents — supporting both the **official remote MCP gateway (`https://esign.yi-types.com/mcp`)** and **self-hosted private Contract.Pro deployments**.

---

## Why a Controlled Contract MCP Plugin

Electronic contracts carry legal and financial weight. Giving an LLM raw API keys or letting it commit contracts without explicit verification introduces tenant mix-ups, credential exposure, and unintended signatures.

`yihetong-contract-mcp` enforces a strict division of labor between AI agents and humans:

- **What AI handles**: inspecting templates & seals, ingesting documents (or merging 1–20 scanned images into a PDF), drafting contracts, screening clauses for commercial risk, comparing contract versions, tracking signing status, and minting one-time archive downloads.
- **What stays strictly human-controlled**: OAuth 2.1 + PKCE browser login, choosing the active signing subject (`personal` vs `company:<id>`), approving every state-changing write (`commit`, `batch_commit`, `urge`, `revoke`) on a hosted HTTPS confirmation page (`/ai-confirm/:token`) or enterprise approval card, and personally completing identity verification and CA signing.
- **Legally binding CA workflow**: backed by Yihetong / Contract.Pro and certified CA signing services (legal enforceability depends on proper signing flow, evidence integrity, applicable law, and business scenario).

---

## Highlights

- **Single-Source Dual Protocol (`MCP` + `OpenAPI 3.1`)**: The backend `yihetong-mcp-gateway` exposes both Streamable HTTP MCP (`/mcp`) and same-origin OpenAPI 3.1 REST Actions (`/ai-gw/v1/openapi.json`) from one Zod v4 tool registry. This repository ships the lightweight `stdio-bridge` (`runtime/mcp/server.mjs`) for local stdio hosts.
- **Multi-Host Native Plugin Manifests**: Pre-configured manifests for `.claude-plugin/`, `.codex-plugin/`, `.codebuddy-plugin/`, `.zcode-plugin/`, `.mcp.json`, and `remote-mcp.example.json`.
- **Two Built-in Agent Skills**:
  - `yihetong-contract`: Orchestrates readiness checks, OAuth/S2S auth handoff, per-request subject isolation, three independent readiness gates, draft assembly, two-phase confirmation, internal approval routing, and archive retrieval.
  - `yihetong-contract-review`: Agent-native commercial contract risk screening (structured 13-section output tied to clause numbers/pages; explicitly neutral screening, not formal legal advice).
- **Zero Secrets in Chat & Per-Request Subject Isolation**: Passwords, SMS codes, raw tokens, unmasked mobile numbers, and raw object storage URLs never enter prompts or tool arguments. Every call carries an explicit `subject` / `X-Yht-Subject` header so concurrent personal and multi-company workflows never leak state.
- **3-Pack Least-Privilege Tool Surface (28 Tools Total)**: Defaults to `core-signing` (**24 tools**); optional `approval-admin` (**2 tools**) and `admin-ops` (**2 tools**) stay disabled unless explicitly enabled server-side with isolated admin binding. Clients can only narrow packs via intersection and can never escalate permissions.

<p align="center">
  <img src="docs/assets/ai-clause-diff.jpg" alt="AI Contract Clause Risk Screening and Version Comparison" width="92%">
</p>

---

## Quick Start

### Option 1: Native Streamable HTTP (Recommended, Zero Local Install)

Point any Streamable HTTP MCP host to `https://<domain>/mcp` (official default `https://esign.yi-types.com/mcp`, or your self-hosted Contract.Pro HTTPS domain). The host automatically discovers `/.well-known/oauth-protected-resource` and runs OAuth 2.1 + PKCE (`S256`).

**Claude Code:**

```bash
claude mcp add --transport http yihetong "https://esign.yi-types.com/mcp"
```

**OpenAI Codex (`~/.codex/config.toml`):**

```toml
[mcp_servers.yihetong]
url = "https://esign.yi-types.com/mcp"
```

**Cursor / Pi / Generic Remote MCP (see [`remote-mcp.example.json`](remote-mcp.example.json)):**

```json
{
  "mcpServers": {
    "yihetong-contract": {
      "transport": "streamable-http",
      "type": "http",
      "url": "https://esign.yi-types.com/mcp"
    }
  }
}
```

**Dify / Coze / FastGPT / n8n:**

- Add Remote MCP (`https://<domain>/mcp`) with OAuth 2.1 auto-discovery, or import the same-origin OpenAPI 3.1 spec at `https://<domain>/ai-gw/v1/openapi.json`.

---

### Option 2: Pre-Bundled Plugin ZIP (Zero CLI for Desktop Hosts)

Download the official self-contained bundle (includes vendored `runtime/node_modules`):

- **Bundle (`v2.2.2`)**: [`yihetong-contract.zip`](https://yeeco.oss-cn-chengdu.aliyuncs.com/open-source/contract-pro/releases/2.1.0/yihetong-contract.zip) (`2,169,776` bytes)
- **SHA-256**: `86fb56f7695c1ba07866d9f4ca7b0b5b5f6079523a64981f263c180a5606c782`

Unzip and import the `yihetong-contract` folder into WorkBuddy, CodeBuddy, Claude Code, Codex, or ZCode, then ask your agent to verify `setup_status`.

---

### Option 3: Local `stdio-bridge` from Source (Node.js >= 20)

```bash
git clone https://github.com/Echo-Huang0010/yihetong-contract-mcp.git
cd yihetong-contract-mcp
npm run setup:runtime
```

Load the repository directory as a local plugin or launch `node runtime/mcp/server.mjs` via `.mcp.json`. Calling `setup_status` returns `ready: true`, `baselineVersion: "yht-mcp-baseline/v1"`, and `toolCount: 24`.

---

## Connecting to a Self-Hosted Private Deployment

The same plugin seamlessly switches to any enterprise **Contract.Pro (`v2.1.0+`)** deployment:

1. **Direct Gateway URL**: Set `YHT_MCP_GATEWAY_URL=https://<your-domain>/mcp` (or configure your domain directly in Remote MCP).
2. **Non-Secret Connection Profile**: Follow [`skills/yihetong-contract/references/connection-profile.example.json`](skills/yihetong-contract/references/connection-profile.example.json) and pass:

```bash
YHT_CONTRACT_MODE=private
YHT_CONTRACT_PROFILE_FILE=/path/to/connection-profiles.json
YHT_CONTRACT_PROFILE_ID=customer-a
```

If `YHT_CONTRACT_MODE=private` is set without a valid HTTPS domain or profile, the server enters a **setup-only fail-closed mode** exposing only `setup_status` (`CONNECTION_PROFILE_REQUIRED`) — zero contract write tools are exposed and it never falls back to the official endpoint.

---

## Tool Surface (28 Tools Across 3 Packs)

### Default Pack: `core-signing` (24 Tools)

| Category | Tools | Human Gate | Purpose |
| --- | --- | --- | --- |
| Readiness & Context | `setup_status`, `context_bootstrap` | No | Baseline status, redacted user profile, personal/company subjects, and 3 independent readiness gates |
| Auth & Identity | `auth_handoff_link`, `company_auth_status`, `company_ocr` | No | Hosted OAuth/binding/auth/quota handoff links, enterprise auth status, redacted business-license OCR |
| Templates & Seals | `template_list`, `template_get`, `signer_contacts_list`, `company_seal_list` | No | Enabled templates, component/approval metadata, masked signer contacts, and company seals |
| Files & Drafts | `file_ingest`, `file_images_to_pdf`, `draft_upsert`, `draft_prepare` | No | Principal-scoped file upload (≤20 MiB), 1–20 image PDF merge, draft assembly, deterministic `previewHash` & `/ai-confirm/:token` |
| Gated Commits | `contract_commit`, `contract_batch_commit` | **Yes** | Commit single or batch (1–50) contracts after hosted confirmation or S2S HMAC assertion; auto-routes internal approval when required |
| Lifecycle & Signing | `contract_list`, `contract_status`, `contract_signing_link` | No | List/sync contracts and fetch allowlisted single or batch (2–10) personal signing links (AI never signs on your behalf) |
| Gated Actions | `contract_urge`, `contract_revoke` | **Yes** | Send reminders or revoke in-progress contracts (both confirmation-gated; `contract_revoke` is destructive) |
| Approvals & Archive | `approval_list`, `approval_continue`, `contract_archive_fetch` | No | Track/finalize internal approvals and mint single-use 5-minute archive PDF download links with SHA-256 |
| Clause Comparison | `contract_ai_compare` | No | Structured clause-by-clause comparison between two contract files or drafts |

### Opt-In Admin Packs (Disabled by Default, Isolated Admin `pf` Domain)

- **`approval-admin` (2 tools)**: `approval_todo_list`, `approval_task_decide` (confirmation-gated)
- **`admin-ops` (2 tools)**: `admin_ops_diagnostics`, `admin_sms_templates_status`

---

## Single-Source Provenance

This repository does not fork runtime logic from the core release. All runtime scripts, manifests, and skills are synced deterministically from the official `yihetong-contract.zip` deliverable via [`scripts/sync-from-release.mjs`](scripts/sync-from-release.mjs) and verified against [`UPSTREAM_SYNC.json`](UPSTREAM_SYNC.json).

## Registry & Online Inspection

- **Official MCP Registry**: [`com.yi-types.esign/yihetong-contract`](https://registry.modelcontextprotocol.io/v0.1/servers/com.yi-types.esign%2Fyihetong-contract/versions/latest) (`v2.2.2`)
- **Glama MCP Listing**: Visit our [Glama MCP Connector](https://glama.ai/mcp/connectors/com.yi-types.esign/yihetong-contract) or [Glama MCP Server listing](https://glama.ai/mcp/servers/Echo-Huang0010/yihetong-contract-mcp) to browse the server's tools, check endpoint health and quality score, or test the server online using [MCP Inspector](https://glama.ai/mcp/inspector) before installing.

[![Yihetong Electronic Contract MCP connector](https://glama.ai/mcp/connectors/com.yi-types.esign/yihetong-contract/badges/score.svg)](https://glama.ai/mcp/connectors/com.yi-types.esign/yihetong-contract)
[![Echo-Huang0010/yihetong-contract-mcp MCP server](https://glama.ai/mcp/servers/Echo-Huang0010/yihetong-contract-mcp/badges/score.svg)](https://glama.ai/mcp/servers/Echo-Huang0010/yihetong-contract-mcp)

## Related Links & Licensing

- **Product Website**: [https://yihetong.yi-types.com/](https://yihetong.yi-types.com/)
- **Open Platform**: [https://smart.yi-types.com/](https://smart.yi-types.com/)
- **Self-Hosted Platform Repo**: [GitHub (`Echo-Huang0010/yihetong-contract`)](https://github.com/Echo-Huang0010/yihetong-contract) · [Gitee (`yi-lian-shu-ju/Contract.Pro`)](https://gitee.com/yi-lian-shu-ju/Contract.Pro)
- **Licenses**: See [`LICENSES.md`](LICENSES.md) for Yihetong plugin usage terms and third-party MIT / ISC / BSD-3-Clause notices.
