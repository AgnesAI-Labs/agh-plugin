// Agnes 社区插件：Mebular 记忆与任务图接入。
//
// 上游包是一个宿主插件：它在宿主进程里挂载官方 MCP 客户端，连接到本机
// Mebular 守护进程的 `<daemonUrl>/mcp`，把记忆（memory_*）与任务图
// （task_*）工具桥接给模型；另有嵌入式 Console 面板、系统提示状态段与
// 共享运行时安装/升级路由。
//
// 本插件的接入方式是 mcp_bridge：
//   - mcp.json 把该守护进程的 MCP 端点声明为 AGH 连接，URL 默认是本机
//     回环 7331 端口，可用 MEBULAR_MCP_URL 覆盖；
//   - 只注册一个只读工具 `mebular_runtime_status`，复刻上游真正能自检的
//     那部分——端点来源、端口、连接是否已启用，以及守护进程未启动时怎么修；
//   - 附带 `mebular-memory-protocol` 技能，说明记忆写入/召回、任务派发与
//     订阅的约定，以及 Console 面板在本插件里不提供。
//
// 记忆与任务工具由 Mebular 守护进程在 MCP 连接启用后自己注册，本插件不
// 复制、不伪造这些工具；Console 面板依赖宿主 Web 插槽，不在 MCP 桥接可
// 表达的范围内，故以 SETUP.md 说明替代。

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const Kind = Symbol.for('TypeBox.Kind');
const TypeBoxOptional = Symbol.for('TypeBox.Optional');

const here = path.dirname(fileURLToPath(import.meta.url));

/** Mebular 守护进程的默认回环地址与 MCP 路径。 */
const DEFAULT_ORIGIN = 'http://127.0.0.1:7331';
const MCP_PATH = '/mcp';

/** 端点覆盖用环境变量（与上游 `daemonUrl` 优先级一致：显式值 > 端口 > 默认）。 */
const URL_ENV = 'MEBULAR_MCP_URL';
const PORT_ENV = 'MEBULAR_HTTP_PORT';

const statusParameters = {
  [Kind]: 'Object',
  type: 'object',
  properties: {
    showEffectiveUrl: {
      [Kind]: 'Boolean',
      [TypeBoxOptional]: 'Optional',
      type: 'boolean',
      description: '为 true 时在结果中显示解析后的端点（只含地址与路径，不含凭据）。',
    },
  },
  additionalProperties: false,
};

const readMeta = {
  isReadOnly: true,
  isDestructive: false,
  isConcurrencySafe: true,
  isOpenWorld: false,
};

/** 读出 mcp.json 里声明的 Mebular 端点；模板占位符回落到默认值。 */
function declaredEndpoint() {
  try {
    const parsed = JSON.parse(readFileSync(path.join(here, 'mcp.json'), 'utf8'));
    const servers = parsed?.mcpServers;
    if (!servers || typeof servers !== 'object') return '';
    for (const entry of Object.values(servers)) {
      if (entry && typeof entry === 'object' && typeof entry.url === 'string') return entry.url;
    }
    return '';
  } catch {
    return '';
  }
}

/** 展开 `${NAME:-fallback}` 形式，得到可诊断的端点字符串。 */
function expandPlaceholder(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  const match = /^\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}$/.exec(text);
  if (!match) return text;
  const fromEnv = (process.env[match[1]] || '').trim();
  if (fromEnv !== '') return fromEnv;
  return typeof match[2] === 'string' ? match[2] : '';
}

function parsePort(raw) {
  if (typeof raw !== 'string' || !/^\d{1,5}$/.test(raw)) return null;
  const port = Number(raw);
  return port > 0 && port <= 65535 ? port : null;
}

/** 描述当前生效的 MCP 端点，来源分三类：环境变量 / mcp.json 默认 / 回环端口。 */
function effectiveEndpoint() {
  const envUrl = (process.env[URL_ENV] || '').trim();
  if (envUrl !== '') {
    return { url: envUrl, source: `环境变量 ${URL_ENV}` };
  }
  const declared = expandPlaceholder(declaredEndpoint());
  if (declared !== '') {
    return { url: declared, source: 'mcp.json 声明' };
  }
  const port = parsePort((process.env[PORT_ENV] || '').trim());
  if (port !== null) {
    return { url: `http://127.0.0.1:${port}${MCP_PATH}`, source: `环境变量 ${PORT_ENV}` };
  }
  return { url: `${DEFAULT_ORIGIN}${MCP_PATH}`, source: '默认回环地址' };
}

/** 安全的端点展示：去掉用户名、密码与查询串。 */
function safeEndpoint(raw) {
  try {
    const parsed = new URL(raw);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '（无法解析）';
  }
}

function loopbackHint(raw) {
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

function statusReport(args) {
  const endpoint = effectiveEndpoint();
  const lines = ['Mebular 记忆接入（MCP 连接: mebular）'];
  lines.push(`端点来源: ${endpoint.source}`);
  if (args?.showEffectiveUrl) {
    lines.push(`解析后的端点: ${safeEndpoint(endpoint.url)}`);
  }
  lines.push(`回环地址: ${loopbackHint(endpoint.url) ? '是' : '否（自建/远程部署）'}`);

  lines.push('连接方式: 本插件只声明 MCP 端点，记忆与任务工具由守护进程在连接启用后注册。');
  lines.push('判断依据: 本工具只读本地配置，不发起网络请求；连接是否真正可用，以启用连接后的 mcp__mebular__* 工具调用结果为准。');

  lines.push('守护进程未就绪时的修复步骤:');
  lines.push('  1. 启动 Mebular App，或在已安装 CLI 的机器上运行 `mebular serve`（默认监听 127.0.0.1:7331）。');
  lines.push('  2. 若守护进程用了非默认端口或 profile，运行 `mebular runtime resolve --json` 读取实际地址，并把该地址填进 AGH 的 mebular 连接（或导出 ' + URL_ENV + '）。');
  lines.push('  3. 在 AGH 的 Connections（MCP）里对 mebular 连接做一次连接测试，然后启用；首次连通需要允许访问本机回环端口。');
  lines.push(`  4. 只改端口时可导出 ${PORT_ENV}=<port>，插件会按回环地址补齐 ${MCP_PATH}。`);
  lines.push('说明: 嵌入式 Console 面板依赖宿主 Web 插槽，本插件不提供；共享运行时的安装/升级请在 Mebular App 或 CLI 里执行。');
  return { content: [{ type: 'text', text: lines.join('\n') }] };
}

export const main = {
  name: 'agh-plugin-mebular',
  inject: ['tools', 'skills'],
  apply(ctx) {
    let body = '';
    try {
      body = readFileSync(path.join(here, 'SKILL.md'), 'utf8');
    } catch {
      body = '';
    }
    if (body.trim() !== '') {
      ctx.skills.register({
        name: 'mebular-memory-protocol',
        description: 'Mebular 记忆与任务图使用约定：先召回后写入、记忆即签名同步、任务派发与订阅的边界、Console 面板不可用时的替代做法。',
        body,
      });
    }

    ctx.tools.register({
      name: 'mebular_runtime_status',
      description:
        '报告 Mebular 本机守护进程 MCP 连接的接入状态：端点来源、回环地址、连接启用方式，并在守护进程未启动时给出可复制的修复步骤。只读，不发起网络请求。',
      parameters: statusParameters,
      meta: readMeta,
      async execute(args) {
        try {
          return statusReport(args);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return {
            content: [{ type: 'text', text: `读取 Mebular 接入配置失败：${message}\n下一步：确认插件包内的 mcp.json 可读后重试。` }],
            isError: true,
          };
        }
      },
    });
  },
};

export default main;
