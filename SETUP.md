# Mebular 接入配置

本插件通过 `mcp.json` 把 **本机 Mebular 守护进程的 MCP 端点**声明为 AGH 连接。
它是本地优先的自托管服务：记忆、任务图与共享 Console 都跑在你自己启动的守护
进程上，**不需要托管账号，也没有需要申请的 API Key**。MCP 端点固定为
`<守护进程地址>/mcp`，默认是 `http://127.0.0.1:7331/mcp`。

## 1. 要填的是什么

`mcp.json` 已经写好默认端点：

```json
{
  "mcpServers": {
    "mebular": {
      "type": "http",
      "url": "http://127.0.0.1:7331/mcp"
    }
  }
}
```

- **默认部署**：Mebular App 或 `mebular serve` 默认监听 `127.0.0.1:7331`，
  上面的声明可以直接用。
- **非默认端口 / profile**：运行 `mebular runtime resolve --json` 读取实际
  守护进程地址，把 `<host>:<port>` 换成解析结果，路径仍是 `/mcp`。
- **远程或自建**：把 `127.0.0.1` 换成该守护进程可被本机访问的地址。上游文档
  没有提供托管端点，连接目标必须是你自己运行或可访问的 Mebular 实例。
- **不需要令牌**：守护进程的 MCP 端点在回环地址上服务，凭据由本机部署决定；
  若你的部署另有访问控制，请在该连接里补上对应请求头。不要把任何真实令牌写进
  本包的 `mcp.json`。

## 2. 在哪里改

1. 本包内的 `mcp.json`：安装前的声明来源。
2. 安装后：在 AGH 的 **Connections（MCP）** 里编辑 `mebular` 连接；改完需要
   重新做连接测试并手动启用。
3. 容器或 CI 场景：不改文件，直接导出环境变量，插件自带的状态工具会识别：

```bash
# 覆盖完整端点（最高优先级）
export MEBULAR_MCP_URL='http://127.0.0.1:7331/mcp'
# 或只改端口，插件会按回环地址补齐 /mcp 路径
export MEBULAR_HTTP_PORT='7331'
```

## 3. 守护进程从哪里来

不需要向任何第三方申请凭据，只需在本机拿到 Mebular 运行时：

1. 安装 Mebular App，打开即会启动本机守护进程；或
2. 使用已安装的 Mebular CLI 运行 `mebular serve`；
3. 用 `mebular runtime status`（或 `mebular runtime resolve --json`）确认地址
   与健康状态。

运行时是否安装、如何升级，由 Mebular App/CLI 自己管理。本插件**不会**下载、
启动或升级运行时，也不会读取 Mebular 配置与凭据。

## 4. 启用后能用到什么

连接启用后，守护进程会注册 `mcp__mebular__*` 工具，覆盖：

- 记忆写入与召回：`memory_write`、`memory_write_batch`、`memory_query`、
  `memory_search`、`memory_graph`；
- 画像与历史：`memory_profile`、`memory_skills`、`memory_history`；
- 记忆维护：`memory_import`、`memory_status`、`memory_sync`、`memory_delete`、
  `memory_archive`；
- 任务派发与查询：`task_submit`、`task_cancel`、`task_retry`、`task_status`、
  `task_list`、`task_history`、`task_children`、`task_summarize`；
- 协作协商：`task_subscribe`、`task_negotiate`、`chatter_send`、
  `chatter_inbox`、`task_quota`、`task_targets`、`board_create`。

这些工具由服务端提供，本插件不复制也不伪造。**Console 面板不包含在本插件
中**：它依赖宿主 Web 插槽，请在 Mebular App 里使用完整 Console。

## 5. 排错

- 先调用只读工具 `mebular_runtime_status`：它会报告当前生效端点、来源与回环
  判断，并给出修复步骤；该工具不发起网络请求。
- 连接测试失败通常是守护进程没启动或端口不对：启动 App 或 `mebular serve`，
  确认 `mebular runtime resolve --json` 的地址与 `mcp.json` 一致。
- 本地沙箱默认阻断网络；首次连通需要在允许访问本机回环端口的档位下进行。
- AGH 默认只对本机回环之外的 MCP 端点按普通网络处理；远程部署请自行确认
  网络与访问控制。
