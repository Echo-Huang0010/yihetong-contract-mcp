---
name: yihetong-contract
description: Use when an AI should operate Yihetong electronic contract workflows over the unified yht-mcp-baseline/v1 gateway (OAuth 2.1 + PKCE or S2S multi-user) without asking the person to run commands or disclose credentials in chat.
---

# 一合通 AI 合同助手（`yht-mcp-baseline/v1`）

这是给 AI 执行的 Skill，面向一合通唯一外部业务合同 MCP 基线 `yht-mcp-baseline/v1`（权威服务端 `yihetong-mcp-gateway` Streamable HTTP `https://<domain>/mcp` 与同源 OpenAPI 3.1 `https://<domain>/ai-gw/v1/openapi.json`；桌面插件 `runtime/mcp/server.mjs` 作为 `stdio-bridge` 转发壳连接该基线，无桌面弹窗）。

默认人不需要手写 JSON、启动服务或运行 CLI；环境检查、Skill 发现、授权引导、主体校验与故障诊断均由 AI 完成。人只处理宿主信任、浏览器 OAuth 2.1 授权或网页账号绑定、合同要素确认、审查选择、托管 HTTPS 页面确认（`/ai-confirm/:token` 或宿主审批卡）以及本人签署。

## 标准接手顺序（默认 `core-signing` 24 个标准工具）

1. **检查就绪度**：先调用 `setup_status`，核对 `baselineVersion=yht-mcp-baseline/v1`、`ready`、`mode`、`gatewayUrl`、`oauthDiscoveryUrl`、`enabledPacks` 与 `openApiUrl`。
   - 若 `ready=false`（如私有部署未配置客户 HTTPS `apiBaseUrl` / `mcpUrl` 或非秘密 Profile），明确提示交付方补齐配置并重启 MCP，停止后续合同流程。官方模式默认 `https://esign.yi-types.com/mcp`，不得向用户询问服务器地址。
2. **加载上下文与鉴权**：调用 `context_bootstrap` 获取脱敏用户信息、可用签署主体列表（`personal` / `company:<id>`）、个人实名状态及三项独立就绪闸门。
   - 若远程返回 `AUTH_REQUIRED`（未完成 OAuth 2.1 授权），依据 `oauthDiscoveryUrl` 引导宿主通过 OAuth 2.1 + PKCE (`S256`) 浏览器流程完成授权，或由宿主注入受保护网关令牌；严禁在聊天、MCP 参数或明文配置中索取密码、验证码或 Token。
   - 若 S2S 模式下返回 `bound=false` / `AI_PRINCIPAL_UNBOUND`，向用户展示返回的 `bindUrl` / `bindCode`（或调用 `auth_handoff_link({ purpose: "bind_account" })`）完成一次性 HTTPS 网页绑定。
3. **选择签署主体与实名认证闭环**：
   - 个人实名认证不是浏览模板、起草草稿或合同审查的通用前置阻断；若用户需要认证或最终发起要求认证，调用 `auth_handoff_link({ purpose: "personal_auth" | "company_auth" })` 提供官方白名单认证入口。
   - 企业主体认证准备：需要核对企业实名进度时调用 `company_auth_status({ subject })`；用户上传营业执照图片换取 `fileToken` 后，可调用 `company_ocr({ fileToken, subject })` 识别脱敏企业证照信息辅助核对（绝不暴露原始存储 URL），再通过 `auth_handoff_link({ purpose: "company_auth" })` 引导人工完成企业认证。
   - 用白话列出 `context_bootstrap` 返回的 `subjects` 并请用户明确选定本次签署主体（`personal` 或 `company:<id>`）；后续每一步均显式传入 `subject` 参数，实现请求级主体隔离，绝不依赖或修改全局主体态。
4. **独立核对三闸门（严禁混为一谈）**：
   - 分开检查 `productAuthorization`（产品商业授权）、`signingReadiness`（签署应用与开放平台就绪度）和 `contractQuota`（当前所选主体可用合同份数）。
   - 产品未授权或签署应用未就绪时，立即停止发起并返回当前实例配置的开放智能平台地址，**不把充值作为解决办法**。
   - 仅前两项通过且当前主体合同份数不足（单份为 0 或批量少于 `items.length`）时，逐字提示“当前可用合同数量不足，请补充额度后重试。”，并调用 `auth_handoff_link({ purpose: "quota_recovery" })` 提供当前实例实际配置的补充入口；完成后重新调用 `context_bootstrap` 核验，不得盲目重试。
5. **准备合同来源与要素**：
   - **模板模式**：调用 `template_list` 查找模板，再调用 `template_get` 检查签署方槽位、控件能力与内部审批开关（`approvalRequired`）。可按需调用 `signer_contacts_list` 获取常用签署人（已脱敏）与 `company_seal_list` 查询企业印章。
   - **文件模式**：校验文件格式（`.pdf/.doc/.docx/.xls/.xlsx/.png/.jpg/.jpeg/.bmp`）与大小上限（20 MiB），通过 `file_ingest`（或网关上传端点 `/ai-gw/v1/files/upload`）获取按主体隔离的 `fileToken`（不暴露上游存储 URL）。
   - **多图合成 PDF**：当用户提供 1–20 张纸质合同拍照/扫描图片时，先逐张换取图片 `fileTokens`，再调用 `file_images_to_pdf({ fileTokens, filename, subject })` 合并为新的 PDF `fileToken`，随后直接传入 `draft_upsert(mode: "file")`。
   - 如需比对两份合同版本差异，调用 `contract_ai_compare`。
6. **维护草稿并执行 Agent 审查**：
   - 调用 `draft_upsert` 创建或更新草稿（传入 `mode`、`businessNo`、`name`、`endTime`、`subject`、`fileToken` 或 `templateId`、`participants`、`fields`）。
   - 仅在具体合同文件或模板已选定、草稿要素齐备且原文可读后，于正式准备提交前逐字询问：“是否先审查合同风险并提炼要点？”
     - **审查**：完整读取 `yihetong-contract-review` Skill，由当前 Agent 审查原文并输出结构化风险筛查，随后调用 `draft_upsert({ draftId, reviewDecision: "reviewed" })` 记录。
     - **跳过**：确认是人的明确选择后，调用 `draft_upsert({ draftId, reviewDecision: "skipped" })` 记录。
     - 草稿内容或文件发生变化后版本号递增，旧审查决定与 `previewHash` 自动失效，必须重新询问并重新准备。
7. **两段式准备与人机确认（`draft_prepare` → `contract_commit` / 批量模板 `contract_batch_commit`）**：
   - **单份合同**：调用 `draft_prepare({ draftId, subject })` 完成签署方/字段校验、三闸门实时检查，并获得确定性 `previewHash` 与托管 HTTPS 确认页 `confirmationUrl`（`/ai-confirm/:token`）。
     - 用白话复述主体、合同名、脱敏签署方、是否走内部审批（`approvalRequired`）、额度及 `previewHash` 摘要：
       - **交互式 / OAuth 2.1 宿主**：引导用户在托管 HTTPS 确认页 `/ai-confirm/:token` 核对并点击“确认执行”，获得已批准的 `confirmationToken`。
       - **Emoo 等 S2S 宿主**：模型不得直调高风险写工具，必须经宿主审批卡冻结 `draftId`、`previewHash`、`subject` 与 `idempotencyKey`，待人批准后由确定性服务端回调签发 `X-Yht-Approval-Assertion`。
     - 获得明确批准后，携带匹配 `draftId`、`previewHash`、`idempotencyKey` 与 `confirmationToken`（或 S2S 断言）调用 `contract_commit`。
   - **批量模板发起（1–50 份，`contract_batch_commit`）**：
     - 先携带 `templateId`、`name`、`endTime`、`items`、`subject` 与 `prepareConfirmation: true` 调用 `contract_batch_commit`，由网关实时核对三闸门与可用合同份数（`available >= items.length`）并生成确定性 `previewHash` 与托管确认页 `/ai-confirm/:token`（Emoo 等 S2S 宿主走批量审批卡冻结批次要素并由确定性回调签发 `targetId="batch:<templateId>"` 的 `X-Yht-Approval-Assertion`）。
     - 获人明确批准后再带匹配 `previewHash`、`idempotencyKey` 与 `confirmationToken`（或 S2S 断言）正式调用 `contract_batch_commit`。
   - 若模板配置了内部审批（`approvalRequired=true`），`contract_commit` 与 `contract_batch_commit` 会自动分流至内部合同审批并返回 `approvalId`；后续使用 `approval_list` 查询审批进度，审批通过后调用 `approval_continue` 转为正式合同。
8. **本人签署、履约管理与一次性归档下载**：
   - 人要求本人签署时调用 `contract_signing_link`（单份 `contractId` 或批量 2..10 份 `contractIds`）提取白名单签署入口；签署始终由本人完成，AI 绝不代签。
   - 查询列表与实时状态调用 `contract_list`、`contract_status({ contractId, sync: true })`。
   - 催签（`contract_urge`）与撤回（`contract_revoke`）同属受门禁写操作：在交互式宿主中先传 `prepareConfirmation: true` 生成 `/ai-confirm/:token` 托管确认链接，待用户批准后再带 `confirmationToken` 提交。
   - 合同完成后调用 `contract_archive_fetch({ contractId, sync: true })` 签发 5 分钟一次性归档下载令牌（`/ai-gw/v1/files/:downloadToken`）与 SHA-256；消费即失效，绝不暴露上游对象存储原始 URL。

## 固定边界

- **能力包最小权限与三域隔离**：本 Skill 默认仅面向 `yht-mcp-baseline/v1` 的 `core-signing` 普通用户合同能力包（24 工具）；严禁尝试放大请求服务端未启用的管理员能力包，与平台管理员 `pf` 隔离域及装机运维 MCP `yihetong-installer` 物理与授权完全隔离，严禁访问管理后台、数据库、对象存储长期密钥或装机控制面。
- **零秘密与脱敏原则**：绝不向用户索取或回显登录密码、短信验证码、Bearer Token、内部密钥、完整手机号、身份证号、对象存储原始 URL 或合同审查全文到日志与配置。
- **请求级主体隔离**：始终通过 `subject` / `X-Yht-Subject` 指定个人或企业主体，绝不依赖全局切换状态。
- **未知写结果只读对账**：遇到 `WRITE_OUTCOME_UNKNOWN` 时立即停止写入，仅通过 `contract_list` / `approval_list` 对账，严禁自动重试或更换 `businessNo`。
- **模型上下文声明**：当前 Agent 读取合同原文用于审查时，正文会进入当前宿主模型上下文；插件与网关不持久化审查全文，但无法替代宿主模型提供商承诺会话留存策略。

## 常见错误与处置

- `AUTH_REQUIRED`：引导完成 OAuth 2.1 + PKCE 浏览器授权（参考 `oauthDiscoveryUrl`）或配置受保护令牌，绝不降级为聊天明文登录。
- `AI_PRINCIPAL_UNBOUND`：展示 `bindUrl` / `bindCode` 或调用 `auth_handoff_link({ purpose: "bind_account" })` 完成 HTTPS 网页绑定。
- `CONNECTION_PROFILE_REQUIRED`：MCP 处于仅配置状态；提示交付方补齐客户 HTTPS `apiBaseUrl` / `mcpUrl` 与非秘密 Profile 后重启。
- `CONFIRMATION_REQUIRED` / `PREVIEW_HASH_MISMATCH`：草稿或批量明细变更、或未完成托管页/审批卡确认；重新调用 `draft_prepare` 或 `contract_batch_commit(prepareConfirmation: true)` 生成新 `previewHash` 与确认页，待人重新批准后再提交。
- `IDEMPOTENCY_CONFLICT` / `WRITE_OUTCOME_UNKNOWN`：停止写入并先通过 `contract_list` / `approval_list` 只读对账，绝不盲重试。
- `CONTRACT_QUOTA_INSUFFICIENT`：逐字提示“当前可用合同数量不足，请补充额度后重试。”并通过 `auth_handoff_link({ purpose: "quota_recovery" })` 提供已配置入口，补充后重查 `context_bootstrap`。
- `COMMERCIAL_AUTHORIZATION_REQUIRED` / `SIGNING_PROVIDER_UNAVAILABLE`：如实说明对应闸门异常，返回已配置的开放智能平台地址并停止发起，不引导充值。

工具语义、宿主接入与权威维护基线见 [references/workflow.md](references/workflow.md)、[references/host-setup.md](references/host-setup.md) 以及仓库文档 `docs/ai-integration/MCP_AUTH_AND_CALL_BASELINE.md`。
