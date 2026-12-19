# Mebular 记忆与任务图接入

本插件通过 `mcp.json` 把 **本机 Mebular 守护进程的 MCP 端点**声明为 AGH 连接。
记忆（`memory_*`）与任务图（`task_*`）工具由守护进程在连接启用后自己注册，
在模型侧显示为 `mcp__mebular__*`；本插件不复制、不伪造这些工具。

上游包是一个宿主插件，自带嵌入式 Console 面板、系统提示状态段，以及共享
运行时的安装/升级路由。其中只有「MCP 端点」这一部分能由社区插件表达：

- **保留**：MCP 端点声明、接入状态自检、记忆与任务工具的使用约定。
- **不提供**：嵌入式 Console 面板（依赖宿主 Web 插槽）、系统提示状态段、
  运行时安装/升级路由。这些请直接在 Mebular App 或 CLI 里操作。

## 快速接入

1. 启动 Mebular App，或在已安装 CLI 的机器上运行 `mebular serve`
   （默认监听 `127.0.0.1:7331`，MCP 端点为 `http://127.0.0.1:7331/mcp`）。
2. 在 AGH 的 **Connections（MCP）** 里启用 `mebular` 连接；首次连通需要允许
   访问本机回环端口。
3. 调用任意 `mcp__mebular__*` 工具验证，或先调用只读工具
   `mebular_runtime_status` 检查配置。

详见 [SETUP.md](SETUP.md)。
