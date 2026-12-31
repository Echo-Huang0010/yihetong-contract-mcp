# 宿主接入（`yht-mcp-baseline/v1`）

所有外部 AI 宿主统一接入唯一业务合同 MCP 基线 `yht-mcp-baseline/v1`（服务端 `yihetong-mcp-gateway` Streamable HTTP `https://<domain>/mcp`），不再使用本地回环弹窗或独立桌面业务实现。

## 1. WorkBuddy / CodeBuddy（插件交付）

- 标准交付物是 `yihetong-contract` 插件目录或 ZIP，内置 `.codebuddy-plugin/plugin.json`、`.claude-plugin/plugin.json`、`.codex-plugin/plugin.json`、`.zcode-plugin/plugin.json`、`.mcp.json`、`remote-mcp.example.json`、`skills/`、`.agents/skills/`、`bin/` 与 `runtime/`。
- 启用插件后，宿主自动发现 `yihetong-contract` 与 `yihetong-contract-review` 两个 Skill，并自动启动 `runtime/mcp/server.mjs`（轻量 `stdio-bridge` 转发壳，默认指向官方基线 `https://esign.yi-types.com/mcp`）。
- 首次调用 `setup_status` 应返回 `baselineVersion=yht-mcp-baseline/v1`、`ready=true`、`mode=official`、`toolCount=20`、`manualShellRequired=false`、`manualJsonRequired=false`。
- 未完成 OAuth 2.1 授权时，远程工具调用返回结构化 `AUTH_REQUIRED` 与 `oauthDiscoveryUrl`，引导通过 OAuth 2.1 + PKCE (`S256`) 浏览器流程授权，或使用受保护令牌环境变量 `YHT_MCP_GATEWAY_TOKEN`；高风险写操作通过网关托管 HTTPS 页面 `/ai-confirm/:token` 完成人类核对。插件不需要静态密码或 `userConfig` 秘密。

## 2. Claude Code / Codex / Cursor / Pi（原生 Streamable HTTP 优先）

支持 Streamable HTTP MCP 的宿主可直接配置远程网关地址 `https://<domain>/mcp`（官方默认 `https://esign.yi-types.com/mcp`，格式参考插件包内 `remote-mcp.example.json`），宿主收到 `401` + `WWW-Authenticate` 后自动完成 `/.well-known/oauth-protected-resource`、`/.well-known/oauth-authorization-server` 发现、动态客户端注册与 PKCE `S256` 授权：

- **Claude Code**：`claude mcp add --transport http yihetong "https://esign.yi-types.com/mcp"`，或直接导入 `yihetong-contract` 插件包（`.claude-plugin/plugin.json`）。
- **Codex**：在 `~/.codex/config.toml` 配置 `[mcp_servers.yihetong] url = "https://esign.yi-types.com/mcp"`，或直接加载 `.codex-plugin/plugin.json` + `.agents/skills/`。
- **Cursor / Pi**：在 MCP 配置中填写 `transport: "streamable-http"` 与 `url: "https://esign.yi-types.com/mcp"`。

## 3. Emoo 与企业后台宿主（S2S 多用户 + 审批卡）

- 服务端采用 `s2s` 模式直连 `https://<domain>/mcp`：携带 `Authorization: Bearer <YHT_AI_GATEWAY_S2S_CLIENT_SECRET>`、`X-Yht-External-Provider`、`X-Yht-External-User`（必须来自可信运行时上下文）、`X-Yht-Subject` 与 `Idempotency-Key`。
- 高风险写工具（`contract_commit`、`contract_urge`、`contract_revoke`）必须在代码层对 LLM 屏蔽，仅允许经宿主审批卡冻结参数并由确定性回调签发 `X-Yht-Approval-Assertion` 后提交。
- 完整参考代码与部署说明见 `docs/ai-integration/MCP_AUTH_AND_CALL_BASELINE.md` 与 `docs/ai-integration/README.md`。

## 4. Dify / Coze（Remote MCP）

- 在平台远程 MCP 中新增 Streamable HTTP 服务，填写 `https://<domain>/mcp`，认证选择 OAuth 2.1 自动发现，并将平台回调域名加入客户配置 `capabilities.aiGateway.allowedRedirectHosts`。
- 若业务场景需企业多用户统一代理，应经受控 S2S 适配层隔离用户身份，严禁在工作流节点明文配置个人账号密码。

## 5. 私有部署切换规则

- 仅当用户明确说明“私有部署 / 客户独立域名”时切换目标实例；不得让 AI 猜测域名或跨客户混用状态。
- 方式一（推荐直连）：配置客户交付的 HTTPS 网关地址 `https://<customer-api-domain>/mcp`（或设置 `YHT_MCP_GATEWAY_URL`）。
- 方式二（Profile 模式）：由交付方提供非秘密连接 Profile（包含 `apiBaseUrl` / `mcpUrl` 与对应 `profileId`），配置 `YHT_CONTRACT_MODE=private`、`YHT_CONTRACT_PROFILE_FILE` 与 `YHT_CONTRACT_PROFILE_ID` 后重启 MCP。
- 若私有模式未提供有效域名或 Profile，`runtime/mcp/server.mjs` 将安全进入仅配置模式，只暴露 `setup_status` 并返回 `ready=false` / `CONNECTION_PROFILE_REQUIRED`。
