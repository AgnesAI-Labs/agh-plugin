# Mebular 记忆协议

Mebular 是一张本地优先、点对点的记忆与任务图。记忆和任务留在你自己的设备上，
设备之间直接同步；没有托管账号，也没有中心协调者。连接启用后，你通过
`mcp__mebular__*` 工具读写同一张图。

## 何时用记忆

- **先召回，再写入**：回答涉及用户偏好、既往决定、历史情节时，先
  `memory_query`（语义召回）或 `memory_search`（关键词）确认已有事实，
  避免重复记忆与自相矛盾。
- **写入要具体、可复用**：`memory_write` 适合一条稳定事实或偏好；
  `memory_write_batch` 适合一次会话里成组的事实、技能与情节。写入即签名并
  参与设备间同步，因此只写你愿意长期保留的内容。
- **画像与历史**：`memory_profile` 读偏好，`memory_skills` 读技能清单，
  `memory_history` 读会话情节；图关系用 `memory_graph` 遍历。
- **维护**：`memory_delete` 是墓碑删除，`memory_archive` 归档/解除归档，
  `memory_sync` 触发同步，`memory_status` 看节点与同步状态。
  维护类操作影响共享图，先确认清楚再执行。

## 任务图

- 派发：`task_submit`（单任务）、`task_submit_batch`（批量）、`task_cancel`、
  `task_retry`。
- 查询：`task_status`、`task_list`、`task_history`、`task_children`、
  `task_summarize`。
- 协作：`task_subscribe` 改变订阅、`task_negotiate` 协商、
  `chatter_send` / `chatter_inbox` 收发协商消息、`task_quota` 查配额、
  `task_targets` 列目标、`board_create` 建任务板。
- 边界：这些工具用于**派发与查询**任务图，不等于在目标机器上执行任务。
  真正执行要由目标设备上的执行方完成；本机只是 Web/记忆桥。
- 任务进入共享图后其他订阅设备可见。派发前想清楚目标、配额与取消方式，
  避免把调试任务派到别人的设备上。

## 失败与修复

- 工具报连接错误时，先调用只读工具 `mebular_runtime_status` 看生效端点与
  来源；守护进程没启动就启动 Mebular App，或运行 `mebular serve`。
- 非默认端口或 profile：用 `mebular runtime resolve --json` 读取实际地址，
  更新 `mebular` 连接后重试。
- 本插件不提供 Console 面板；需要可视化设备网络与任务航道时，在 Mebular
  App 里打开完整 Console。

## 隐私

记忆与任务图属于用户自己的设备网络。不要把它当成公共留言板，也不要在写入
内容里放入本应保密的凭据；共享前确认订阅者范围。
