/**
 * daily-hot-api CLI 发现与调用。
 *
 * 策略（对应 references/ 里的“版本策略”）：
 *   1. DAILY_HOT_API_CLI 指定的命令优先（测试/特殊安装路径用）；
 *   2. 否则用 `npx --yes --prefer-offline @qiangdx/daily-hot-api@<CLI_PIN>`，禁用 @latest。
 *
 * 不再优先使用 PATH 中的全局 daily-hot-api：本项目与上游包共用同一个 bin 名，
 * 若使用者的机器上装过官方 @ttkit/daily-hot-api，会被误命中而拿不到新增的热榜源。
 * 需要指定别的实例时用 DAILY_HOT_API_CLI 或 DAILY_HOT_API_BASE_URL。
 *
 * 不引入第三方依赖，Node 22.20+ 可直接运行。
 */

import { spawn } from 'node:child_process';
import os from 'node:os';

import {
  EXIT_CODES,
  SkillError,
  prerequisiteError,
} from './errors.mjs';

export const CLI_PKG = '@qiangdx/daily-hot-api';
export const CLI_PIN = '1.0.0';
export const MIN_NODE_VERSION = '22.20.0';

const IS_WINDOWS = process.platform === 'win32';
const DEFAULT_TIMEOUT_MS = 120_000;

/**
 * 执行 CLI 时使用的中立工作目录。
 *
 * 不能继承当前 cwd：npx 看到 cwd 所在项目能提供同名 bin 时（package.json
 * 声明了 `daily-hot-api`，或存在 node_modules/.bin/daily-hot-api），会直接
 * 跑那个命令而无视 `@<version>`，CLI_PIN 就被静默绕过——实测在
 * daily-hot-api 仓库里 `npx --yes @qiangdx/daily-hot-api@1.0.0 --version`
 * 会输出全局的旧版本。中立目录同时避免 CLI 读到用户 cwd 的 .env。
 */
function neutralCwd() {
  return os.tmpdir();
}

/**
 * detectCli() 的结果在单次进程内缓存。
 *
 * 每次 runCli 都重新探测会多 spawn 一个 `daily-hot-api --version`，
 * 一条 skill 命令可能调用 CLI 多次，白等好几百毫秒。
 */
let cachedCli = null;

export function parseVersion(text) {
  if (typeof text !== 'string') return null;
  const match = text.match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    raw: match[0],
  };
}

export function compareVersions(left, right) {
  const a = typeof left === 'string' ? parseVersion(left) : left;
  const b = typeof right === 'string' ? parseVersion(right) : right;
  if (!a || !b) return 0;
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

export function nodeVersionInfo() {
  const current = process.versions.node;
  const supported = compareVersions(current, MIN_NODE_VERSION) >= 0;
  const recommended = compareVersions(current, '24.0.0') >= 0;
  return {
    version: current,
    minimum: MIN_NODE_VERSION,
    supported,
    recommended,
    // daily-hot-api 包的 engines 仍声明 >=24，这里只做提示，不阻断。
    note: recommended
      ? undefined
      : 'daily-hot-api 包 engines 声明 >=24；当前 Node 版本非官方声明范围，但本 skill 已在 22.23.2 实测通过。',
  };
}

function assertNodeVersion() {
  const info = nodeVersionInfo();
  if (info.supported) return info;
  throw prerequisiteError(
    `需要 Node.js >= ${MIN_NODE_VERSION}（当前 ${info.version}）。请升级 Node 后重试，例如安装 Node 24 LTS。`,
    { node: info },
  );
}

/** Windows 下用 shell 才方便解析 npx.cmd / 全局命令。 */
function quoteWindowsArg(value) {
  const text = String(value);
  if (!/[\s"]/u.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

const PROXY_KEYS = [
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'http_proxy',
  'https_proxy',
  'ALL_PROXY',
  'all_proxy',
];

/**
 * 构造子进程环境变量。
 *
 * stripProxy 只用于“启动后端服务”这一步：后端用 axios 抓取热榜，如果继承本机
 * HTTP 代理，请求会被代理拦截，表现为所有热榜源都取不到数据（start.sh 里同样
 * 做了 unset）。不要给 npx 首次下载开这个开关，否则拉包会失去代理而失败。
 */
function buildChildEnv(extra, stripProxy) {
  const env = { ...process.env };
  if (stripProxy) {
    for (const key of PROXY_KEYS) delete env[key];
    env.NO_PROXY = '127.0.0.1,localhost';
    env.no_proxy = '127.0.0.1,localhost';
  }
  return { ...env, ...extra };
}

/**
 * 执行一个命令并收集输出。
 * @param {string} command
 * @param {string[]} args
 * @param {{timeoutMs?: number, env?: Record<string,string>, cwd?: string, stripProxy?: boolean}} [options]
 * @returns {Promise<{code: number, stdout: string, stderr: string}>}
 */
export function runCommand(command, args = [], options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const spawnArgs = IS_WINDOWS ? args.map(quoteWindowsArg) : args;

  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(command, spawnArgs, {
        cwd: options.cwd ?? neutralCwd(),
        env: buildChildEnv(options.env, options.stripProxy),
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: IS_WINDOWS,
        // POSIX 下用独立进程组，超时才能整组杀掉（Windows 走 taskkill /T）。
        detached: !IS_WINDOWS,
        windowsHide: true,
      });
    } catch (error) {
      reject(
        prerequisiteError(
          `无法执行命令 ${command}: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );
      return;
    }

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    const timers = [];

    const clearTimers = () => {
      for (const timer of timers) clearTimeout(timer);
    };

    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimers();
      fn(value);
    };

    const timeoutError = () =>
      new SkillError(
        `命令超时（${Math.round(timeoutMs / 1000)} 秒）：${command} ${args.join(' ')}`,
        {
          exitCode: EXIT_CODES.SERVICE,
          code: 'timeout',
          details: { command, args },
        },
      );

    /**
     * 杀掉整棵进程树。
     *
     * 只在 Windows 上 kill 直接子进程是不够的：`shell: true` 让直接子进程是
     * cmd.exe，真正干活的 node 孙进程仍然活着并占着 stdout/stderr 管道，
     * `close` 事件就永远不会触发，Promise 一直挂着——表现为工具调用「已运行
     * 十几分钟」不结束。这里必须用 taskkill /T 把整棵树带走。
     */
    const killTree = () => {
      const pid = child.pid;
      if (!pid) {
        try {
          child.kill('SIGKILL');
        } catch {
          // 进程可能已经退出。
        }
        return;
      }
      if (IS_WINDOWS) {
        try {
          const killer = spawn('taskkill', ['/PID', String(pid), '/T', '/F'], {
            stdio: 'ignore',
            windowsHide: true,
            detached: true,
          });
          killer.on('error', () => {});
          killer.unref();
        } catch {
          try {
            child.kill('SIGKILL');
          } catch {
            // 进程可能已经退出。
          }
        }
        return;
      }
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {
        try {
          child.kill('SIGKILL');
        } catch {
          // 进程可能已经退出。
        }
      }
    };

    timers.push(
      setTimeout(() => {
        timedOut = true;
        killTree();
        // 兜底：即使管道被残留孙进程占着、`exit`/`close` 都没来，
        // 也要在超时后把结果交回调用方，不能让工具调用无限挂起。
        timers.push(
          setTimeout(() => settle(reject, timeoutError()), 3_000),
        );
      }, timeoutMs),
    );

    child.stdout?.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr?.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      settle(
        reject,
        prerequisiteError(`无法执行命令 ${command}: ${error.message}`, {
          cause: error.message,
        }),
      );
    });

    // 用 exit 而不是 close：close 要等所有 stdio 关闭，孙进程占着管道时不会来。
    child.on('exit', (code) => {
      if (timedOut) {
        settle(reject, timeoutError());
        return;
      }
      // 留一点时间冲刷管道里剩余的输出。
      timers.push(
        setTimeout(() => settle(resolve, { code: code ?? 1, stdout, stderr }), 50),
      );
    });
  });
}

/**
 * 只探测，不触发 npx 下载。doctor / status 用。
 * @returns {Promise<{kind: 'env'|'npx', command: string, prefixArgs: string[], version: string|null, note: string}>}
 */
/** 仅测试用：清掉 detectCli 的进程内缓存。 */
export function clearCliCache() {
  cachedCli = null;
}

export async function detectCli() {
  if (cachedCli) return cachedCli;
  cachedCli = await probeCli();
  return cachedCli;
}

async function probeCli() {
  assertNodeVersion();

  const override = process.env.DAILY_HOT_API_CLI?.trim();
  if (override) {
    return {
      kind: 'env',
      command: override,
      prefixArgs: [],
      version: null,
      note: '使用 DAILY_HOT_API_CLI 指定的命令。',
    };
  }

  return {
    kind: 'npx',
    command: 'npx',
    prefixArgs: ['--yes', '--prefer-offline', `${CLI_PKG}@${CLI_PIN}`],
    version: CLI_PIN,
    note: `未指定 DAILY_HOT_API_CLI，使用固定版本的 npx：首次运行会下载 ${CLI_PKG}@${CLI_PIN}（约 1 MB）；已缓存时优先用本地缓存，避免每次联网校验。`,
  };
}

/** ensure 等需要真实执行 CLI 的场景用这个：会解析到可执行的命令。 */
export async function resolveCli() {
  return detectCli();
}

/**
 * 运行 CLI 并把非 0 退出码转换成 SkillError。
 * @param {string[]} args
 * @param {{timeoutMs?: number, env?: Record<string,string>, cwd?: string, tolerateFailure?: boolean}} [options]
 */
export async function runCli(args, options = {}) {
  const cli = await resolveCli();
  const result = await runCommand(
    cli.command,
    [...cli.prefixArgs, ...args],
    options,
  );

  if (result.code !== 0 && !options.tolerateFailure) {
    const output = `${result.stdout}\n${result.stderr}`.trim();
    throw new SkillError(
      `daily-hot-api CLI 执行失败（退出码 ${result.code}）：${args.join(' ')}\n${tailLines(output, 20)}`,
      {
        exitCode: EXIT_CODES.PREREQUISITE,
        code: 'cli_failed',
        details: {
          args,
          exitCode: result.code,
          cli: cli.kind,
          output: tailLines(output, 40),
        },
      },
    );
  }

  return { ...result, cli };
}

function tailLines(text, count) {
  const lines = String(text).trimEnd().split(/\r?\n/u);
  return lines.slice(Math.max(0, lines.length - count)).join('\n');
}

export { assertNodeVersion, neutralCwd, IS_WINDOWS };
