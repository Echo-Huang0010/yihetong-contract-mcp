<p align="center">
  <img src="docs/assets/mcp-architecture.png" alt="一合通 AI 电子合同插件与受控网关架构（yht-mcp-baseline/v1）" width="100%">
</p>

<h1 align="center">yihetong-contract-mcp（一合通 AI 电子合同插件）</h1>

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-echo-huang0010-yihetong-contract-mcp-054cfbe4/badge.svg)](https://www.tensorblock.co/mcp/servers/github-echo-huang0010-yihetong-contract-mcp-054cfbe4)


<p align="center">
  <strong>让 Claude Code、Codex、Cursor、WorkBuddy、Dify / Coze 与企业智能体安全办理真实电子合同</strong>
</p>

<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="https://yihetong.yi-types.com/">产品官网</a> ·
  <a href="https://smart.yi-types.com/">开放智能平台</a> ·
  <a href="https://github.com/Echo-Huang0010/yihetong-contract">私有化主仓（GitHub）</a> ·
  <a href="https://gitee.com/yi-lian-shu-ju/Contract.Pro">私有化主仓（Gitee）</a> ·
  <a href="SUPPORT_MATRIX.md">支持矩阵</a>
</p>

> `yihetong-contract-mcp` 是**一合通 / Contract.Pro（原开源项目 Mini-Contract）**面向外部 AI 宿主与企业智能体的官方插件仓库，遵循统一业务基线 `yht-mcp-baseline/v1`（当前插件版本 `2.2.2`，Official MCP Registry ID：`com.yi-types.esign/yihetong-contract`）。
>
> 仓库源码与一合通正式发行包 `yihetong-contract.zip` 保持单源同步（见 [`UPSTREAM_SYNC.json`](UPSTREAM_SYNC.json)），同时支持连接**官方电子合同远程入口（`https://esign.yi-types.com/mcp`）**与**企业私有化部署实例**。

---

## 为什么把 AI 合同做成独立受控插件

在日常办公和企业业务流里，直接把合同系统账号或高层 API 密钥交到对话窗口存在明显风险：AI 可能在未经核对的情况下发错对象、串用企业主体，或者把敏感信息写进对话日志。

`yihetong-contract-mcp` 把整套合同流转拆成**人机权责清晰的受控链路**：

- **AI 负责跑腿与初筛**：查询模板与印章、上传文件或合并拍照图片为 PDF、整理签署草稿、做条款风险初筛与版本比对、查询签署状态、整理待办与归档下载。
- **人保留所有关键拍板权**：浏览器完成 OAuth 2.1 + PKCE 登录授权、选择本次签署主体（个人或指定企业）、在托管 HTTPS 页面 `/ai-confirm/:token`（或企业审批卡）核对并批准发起/催签/撤回、通过本人签署链接亲自完成实名与 CA 签章。
- **正式签署与存证能力**：对接一合通后端及权威 CA 签章服务，按配置完成实名认证、意愿核验、数字证书签署与归档留存（具体法律效力以实际签署流程、证据完整性、适用法律及业务场景为准）。

---

## 架构总览与核心特性

- **双协议同源，一套网关零漂移**：服务端 `yihetong-mcp-gateway` 基于单一工具注册表，同时提供 **MCP Streamable HTTP（`/mcp`）** 与 **OpenAPI 3.1 / REST Action（`/ai-gw/v1/openapi.json`）**；本仓库内置轻量 `stdio-bridge`（`runtime/mcp/server.mjs`），兼容仅支持本地 stdio 的桌面宿主。
- **多宿主开箱即用**：仓库内置 `.claude-plugin/`、`.codex-plugin/`、`.codebuddy-plugin/`、`.zcode-plugin/`、`.mcp.json` 与 `remote-mcp.example.json`，覆盖 Claude Code、Codex、WorkBuddy / CodeBuddy、ZCode、Cursor、Pi、Dify、Coze 与企业 S2S 智能体。
- **双内置 Agent Skill**：
  - `yihetong-contract`：编排就绪检查、授权引导、个人/企业主体隔离、三闸门核验、模板/文件草稿、两段式确认发起、内部审批分流与归档下载。
  - `yihetong-contract-review`：在正式提交前由当前宿主 Agent 读取原文做中国大陆商事合同风险筛查（按 13 项固定结构输出高/中/低风险与条款定位；不扮演律师，也不替代正式法律意见）。
- **零明文秘密与请求级主体隔离**：聊天与工具参数中禁止出现密码、短信验证码、Token、完整手机号或原始对象存储 URL；每次调用显式传入 `subject` / `X-Yht-Subject`（`personal` 或 `company:<id>`），并发请求互不串态。
- **三能力包分级隔离（24 + 2 + 2 = 28 工具）**：默认仅开放普通用户合同包 `core-signing`（24 项工具）；管理员审批（`approval-admin`，2 项）与运维诊断（`admin-ops`，2 项）默认关闭，须服务端显式启用并绑定独立管理员会话。客户端只能收窄可见范围，无法越权放大。

<p align="center">
  <img src="docs/assets/ai-clause-diff.jpg" alt="AI 合同条款审查与版本比对" width="92%">
</p>

---

## 快速上手（3 种接入方式）

### 方式一：原生 Streamable HTTP 直连（推荐，免安装 Node.js）

支持远程 Streamable HTTP MCP 的宿主可直接指向网关地址（官方默认 `https://esign.yi-types.com/mcp`；私有部署替换为客户自有 HTTPS 域名 `https://<your-domain>/mcp`），宿主会自动完成 `/.well-known/oauth-protected-resource` 与 OAuth 2.1 + PKCE (`S256`) 授权流程。

**Claude Code：**

```bash
claude mcp add --transport http yihetong "https://esign.yi-types.com/mcp"
```

**OpenAI Codex（`~/.codex/config.toml`）：**

```toml
[mcp_servers.yihetong]
url = "https://esign.yi-types.com/mcp"
```

**Cursor / Pi / 通用 Remote MCP（参考 [`remote-mcp.example.json`](remote-mcp.example.json)）：**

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

**Dify / Coze / FastGPT / n8n：**

- 支持 Remote MCP 的平台直接填写 `https://<domain>/mcp` 并开启 OAuth 2.1 自动发现；
- 非 MCP 工作流平台可直接导入同源 OpenAPI 3.1 描述：`https://<domain>/ai-gw/v1/openapi.json`。

---

### 方式二：下载预打包插件包（适合 WorkBuddy / CodeBuddy / ZCode，免跑命令）

不想装依赖的桌面用户，直接下载已内置运行时依赖的官方插件包：

- **预打包下载（v2.2.2）**：[`yihetong-contract.zip`](https://yeeco.oss-cn-chengdu.aliyuncs.com/open-source/contract-pro/releases/2.1.0/yihetong-contract.zip)（`2,169,776` 字节）
- **SHA-256 校验值**：`86fb56f7695c1ba07866d9f4ca7b0b5b5f6079523a64981f263c180a5606c782`

1. 校验并解压 `yihetong-contract.zip`；
2. 将解压后的 `yihetong-contract` 目录直接导入 WorkBuddy、CodeBuddy、Claude Code、Codex 或 ZCode（WorkBuddy 人工验收步骤见 [`WORKBUDDY_UAT.md`](WORKBUDDY_UAT.md)）；
3. 新建对话，直接对 Agent 说：“检查一合通合同插件是否可用。”

---

### 方式三：克隆源码使用本地 `stdio-bridge`（需要 Node.js >= 20）

```bash
git clone https://github.com/Echo-Huang0010/yihetong-contract-mcp.git
# 国内可使用 Gitee 镜像：
# git clone https://gitee.com/yi-lian-shu-ju/yihetong-contract-mcp.git

cd yihetong-contract-mcp
npm run setup:runtime
```

安装完成后，可将仓库目录按宿主本地插件加载，或在 `.mcp.json` 中启动 `node runtime/mcp/server.mjs`。首次调用 `setup_status` 返回 `ready: true`、`baselineVersion: "yht-mcp-baseline/v1"` 与 `toolCount: 24` 即表示本地桥接就绪（这仅代表连接基线可用，不代表已登录或已发起合同）。

---

## 切换至企业私有化实例

同一份插件不绑定单一服务器。如果企业已经部署了一合通（Contract.Pro `v2.1.0+`）私有实例，只需任选以下一种配置方式：

1. **直接指定客户网关地址（推荐）**：设置环境变量 `YHT_MCP_GATEWAY_URL=https://<your-domain>/mcp`，或在 Remote MCP 配置中直接填写客户域名。
2. **非秘密连接 Profile 模式**：参考 [`skills/yihetong-contract/references/connection-profile.example.json`](skills/yihetong-contract/references/connection-profile.example.json) 维护非秘密 Profile 文件，并通过以下环境变量启动：

```bash
YHT_CONTRACT_MODE=private
YHT_CONTRACT_PROFILE_FILE=/path/to/connection-profiles.json
YHT_CONTRACT_PROFILE_ID=customer-a
```

当 `YHT_CONTRACT_MODE=private` 且未提供有效 HTTPS 域名或 Profile 时，插件会自动进入**仅配置安全态**——只暴露 `setup_status` 并返回 `CONNECTION_PROFILE_REQUIRED`，不会暴露任何业务写工具，也不会回落到官方地址。

---

## 28 项标准工具清单（3 能力包）

完整协议规范、错误码与真实支持边界见 [`SUPPORT_MATRIX.md`](SUPPORT_MATRIX.md) 与 [`skills/yihetong-contract/references/workflow.md`](skills/yihetong-contract/references/workflow.md)。

### 1. 默认能力包 `core-signing`（24 项，普通用户与企业签署）

| 分层 | 工具名 | 人工确认门禁 | 说明 |
| --- | --- | --- | --- |
| 只读与就绪 | `setup_status`、`context_bootstrap` | 否 | 检查基线就绪度、脱敏账号、可用主体（个人/多企业）与三项独立闸门 |
| 实名与跳转 | `auth_handoff_link`、`company_auth_status`、`company_ocr` | 否 | 浏览器绑定/认证/额度恢复跳转、企业实名态查询、营业执照脱敏 OCR |
| 模板与印章 | `template_list`、`template_get`、`signer_contacts_list`、`company_seal_list` | 否 | 查可用模板、控件能力、内部审批开关、脱敏常用签署人与企业印章 |
| 文件与草稿 | `file_ingest`、`file_images_to_pdf`、`draft_upsert`、`draft_prepare` | 否 | 上传文件（≤20 MiB）、1–20 张图片合 PDF、维护草稿并生成 `previewHash` 与 `/ai-confirm/:token` |
| 受控发起 | `contract_commit`、`contract_batch_commit` | **是** | 核验 `previewHash`、`Idempotency-Key` 与托管确认页/审批卡后发起单份或 1–50 份批量合同（按模板自动分流内部审批） |
| 履约与签章 | `contract_list`、`contract_status`、`contract_signing_link` | 否 | 查列表、同步实时状态、获取单份或批量（2–10 份）本人签署白名单入口 |
| 催签与撤回 | `contract_urge`、`contract_revoke` | **是** | 催签提醒与撤回待签合同（均受人工确认门禁保护，`contract_revoke` 为破坏性操作） |
| 审批与归档 | `approval_list`、`approval_continue`、`contract_archive_fetch` | 否 | 查内部审批、审批通过后转正式签署、签发 5 分钟一次性归档 PDF 下载链接与 SHA-256 |
| 条款比对 | `contract_ai_compare` | 否 | 对比两份合同文件或草稿的结构化条款差异 |

### 2. 可选扩展包（默认关闭，须服务端显式启用 + 独立管理员 `pf` 绑定）

| 能力包 | 工具名 | 人工确认门禁 | 说明 |
| --- | --- | --- | --- |
| `approval-admin`（2 项） | `approval_todo_list`、`approval_task_decide` | 决策需确认 | 管理员待办合同审批列表查询与同意/驳回 |
| `admin-ops`（2 项） | `admin_ops_diagnostics`、`admin_sms_templates_status` | 否 | 脱敏平台运维诊断快照、短信模板配置与缓存同步状态 |

---

## 安全边界与人工门禁

1. **三闸门独立判断**：每次发起前分开核对**产品商业授权**、**签署应用就绪度**与**当前主体可用合同份数**，不把授权或配置异常混同为余额不足。
2. **草稿变更自动失效**：文件摘要、模板、参与方或字段发生修改后，草稿版本号递增，原有 `reviewDecision` 与 `previewHash` 自动失效，必须重新审查/跳过并重新调用 `draft_prepare`。
3. **强制人工确认门禁**：`contract_commit`、`contract_batch_commit`、`contract_urge`、`contract_revoke` 与 `approval_task_decide` 均要求用户先在托管确认页 `/ai-confirm/:token`（或 S2S 审批卡签发 `X-Yht-Approval-Assertion`）完成批准。
4. **未知写结果绝不盲重试**：若网络超时返回 `WRITE_OUTCOME_UNKNOWN`，立即停止写入，仅通过 `contract_list` / `approval_list` 只读对账。
5. **非律师审查边界**：`yihetong-contract-review` 的输出仅是基于当前文件与已知事实的风险筛查，不是律师出具的正式法律意见；合同内容会进入当前宿主模型上下文，插件本身不持久化审查全文，但无法代替宿主模型服务商承诺会话留存策略。

---

## 仓库目录结构与单源同步机制

```text
yihetong-contract-mcp/
├─ .claude-plugin/plugin.json         # Claude Code 插件清单
├─ .codex-plugin/plugin.json          # Codex 插件清单
├─ .codebuddy-plugin/plugin.json      # WorkBuddy / CodeBuddy 插件清单
├─ .zcode-plugin/plugin.json          # ZCode 插件清单
├─ .mcp.json                          # 标准本地 stdio MCP 配置
├─ remote-mcp.example.json            # Streamable HTTP 远程直连配置示例
├─ skills/                            # 内置 Agent Skills（yihetong-contract + yihetong-contract-review）
├─ .agents/skills/                    # Codex / 通用 Agent Skills 入口
├─ runtime/                           # 轻量 stdio-bridge 转发壳、基线校验与后备 CLI（ESM, Node >= 20）
├─ bin/                               # Windows 后备启动脚本
├─ docs/assets/                       # 架构图与功能视觉素材（本地相对路径）
├─ scripts/sync-from-release.mjs      # 单源同步与卫生校验脚本
├─ UPSTREAM_SYNC.json                 # 上游正式发行包版本、SHA-256 与文件清单
├─ SUPPORT_MATRIX.md                  # 真实支持范围矩阵
├─ WORKBUDDY_UAT.md                   # WorkBuddy 导入与人工验收清单
└─ LICENSES.md                        # 插件授权说明与第三方依赖许可证清单
```

本仓库不单独分叉业务逻辑。每次一合通主版本发布新的 `yihetong-contract.zip` 时，维护者只需执行：

```bash
node scripts/sync-from-release.mjs --zip /path/to/yihetong-contract.zip
```

脚本会自动从正式包同步代码与清单、刷新 `runtime/package.json` 固定依赖版本、更新 `UPSTREAM_SYNC.json`，并运行 JSON / 语法 / 脱敏卫生校验。

---

## 关联项目与入口

- **产品官网**：[https://yihetong.yi-types.com/](https://yihetong.yi-types.com/)
- **开放智能平台**：[https://smart.yi-types.com/](https://smart.yi-types.com/)（商业授权、正式签署服务、应用密钥与接口文档）
- **一合通开源私有化主仓**：[GitHub（Echo-Huang0010/yihetong-contract）](https://github.com/Echo-Huang0010/yihetong-contract) · [Gitee（yi-lian-shu-ju/Contract.Pro）](https://gitee.com/yi-lian-shu-ju/Contract.Pro)

## 目录收录与在线检查

- **Official MCP Registry**：[`com.yi-types.esign/yihetong-contract`](https://registry.modelcontextprotocol.io/v0.1/servers/com.yi-types.esign%2Fyihetong-contract/versions/latest)（`v2.2.2`）
- **Glama MCP 目录**：可通过 [Glama MCP Connector](https://glama.ai/mcp/connectors/com.yi-types.esign/yihetong-contract) 或 [Glama MCP Server 页面](https://glama.ai/mcp/servers/Echo-Huang0010/yihetong-contract-mcp) 浏览工具定义与质量评分，也可在安装前通过 [MCP Inspector](https://glama.ai/mcp/inspector) 在线查看协议能力。

[![Yihetong Electronic Contract MCP connector](https://glama.ai/mcp/connectors/com.yi-types.esign/yihetong-contract/badges/score.svg)](https://glama.ai/mcp/connectors/com.yi-types.esign/yihetong-contract)
[![Echo-Huang0010/yihetong-contract-mcp MCP server](https://glama.ai/mcp/servers/Echo-Huang0010/yihetong-contract-mcp/badges/score.svg)](https://glama.ai/mcp/servers/Echo-Huang0010/yihetong-contract-mcp)

## 授权说明

插件自身的使用权限以购买、交付或部署时适用的一合通授权文件为准；第三方开源依赖（`@modelcontextprotocol/server`、`zod`、`yaml` 等）均遵循各自原始 MIT / ISC / BSD-3-Clause 许可证，详见 [`LICENSES.md`](LICENSES.md)。
