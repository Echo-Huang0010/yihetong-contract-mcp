# AI 工具流程（`yht-mcp-baseline/v1`）

普通用户不需要记忆命令或手工编辑配置。所有外部 AI 宿主统一调用唯一业务合同 MCP 基线 `yht-mcp-baseline/v1`（服务端 `yihetong-mcp-gateway` Streamable HTTP `https://<domain>/mcp`；桌面插件 `runtime/mcp/server.mjs` 通过 `stdio-bridge.mjs` 透明桥接，零桌面弹窗）。

## 端到端标准调用链

1. **就绪检查**：`setup_status` → 若 `ready=false` 则提示交付方配置客户 HTTPS `apiBaseUrl` / `mcpUrl` 与非秘密 Profile 后重启并停止。
2. **授权与上下文**：`context_bootstrap` → 若返回 `AUTH_REQUIRED`，按 `oauthDiscoveryUrl` 引导完成 OAuth 2.1 + PKCE (`S256`) 浏览器授权；若 S2S 返回 `bound=false`，展示 `bindUrl` 或调用 `auth_handoff_link({ purpose: "bind_account" })` 完成 HTTPS 网页绑定。
3. **主体、实名与三闸门**：由用户从 `subjects` 中明确选择 `personal` 或 `company:<id>` 并随每次调用显式传入 `subject`（请求级 `X-Yht-Subject` 隔离，绝不修改全局主体）。需要认证时调用 `auth_handoff_link({ purpose: "personal_auth" | "company_auth" })`。分别核对产品授权、签署应用就绪度与当前主体合同份数；前两项异常时返回开放智能平台地址并停止；仅份数为 0 时提示“当前可用合同数量不足，请补充额度后重试。”并调用 `auth_handoff_link({ purpose: "quota_recovery" })`，补充后重查 `context_bootstrap`。
4. **模板/文件与草稿准备**：
   - 模板流：`template_list` → `template_get`（核对 `approvalRequired` 内部审批开关与控件能力）→ 可选 `signer_contacts_list` / `company_seal_list`。
   - 文件流：`file_ingest`（校验扩展名与 20 MiB 上限，返回隔离 `fileToken`）。
   - 差异比对（可选）：`contract_ai_compare`。
   - 草稿与审查：`draft_upsert` 创建/更新草稿与签署方/字段 → 原文可读后询问是否由当前 Agent 审查风险 → 通过 `draft_upsert({ draftId, reviewDecision: "reviewed" | "skipped" })` 记录。
5. **两段式确认与提交**：`draft_prepare` 计算确定性 `previewHash` 并生成托管 HTTPS 确认页 `/ai-confirm/:token` → 交互式宿主由人在托管页点击确认获得 `confirmationToken`（Emoo 等 S2S 宿主走审批卡并由确定性回调签发 `X-Yht-Approval-Assertion`）→ `contract_commit`（强校验 `previewHash`、`idempotencyKey` 与确认门禁）。
6. **审批分流与履约闭环**：
   - 模板需内部审批（`approvalRequired=true`）：`contract_commit` 自动提交内部审批，后续用 `approval_list` 跟踪并通过 `approval_continue` 转为正式签署。
   - 本人签署：`contract_signing_link` 获取白名单签署入口（支持单份或 2..10 份批量），签署始终由本人完成。
   - 状态与受控写操作：`contract_list`、`contract_status(sync=true)`；催签 `contract_urge` 与撤回 `contract_revoke` 同样先获取人工确认（`prepareConfirmation=true` 生成 `/ai-confirm/:token` 或走 S2S 审批卡）再提交。
   - 一次性归档下载：`contract_archive_fetch(sync=true)` 签发 5 分钟一次性 `/ai-gw/v1/files/:downloadToken` 与 SHA-256，下载一次即销毁。

## 20 个标准工具分层速查

- **只读（`readonly`）**：`setup_status`、`context_bootstrap`、`template_list`、`template_get`、`signer_contacts_list`、`company_seal_list`、`contract_list`、`contract_status`、`contract_archive_fetch`、`approval_list`、`contract_ai_compare`。
- **受控跳转（`handoff`）**：`auth_handoff_link`、`contract_signing_link`。
- **草稿准备（`prepare`）**：`file_ingest`、`draft_upsert`、`draft_prepare`。
- **门禁写入（`gated_write`）**：`contract_commit`（强制确认）、`contract_urge`（强制确认）、`contract_revoke`（强制确认、破坏性）、`approval_continue`（内部审批通过后继续）。

## 诊断后备 CLI 与隔离边界

- CLI `yht` / `yhtctl contract` 仅作为交付与排障后备入口，不是外部 MCP 协议面，也不面向普通用户手敲命令。
- 业务合同 MCP 与装机运维 MCP `yihetong-installer` 物理与授权完全隔离；严禁在聊天、日志或参数中出现明文密码、验证码、Token、内部密钥或上游存储原始 URL。
