#!/usr/bin/env bash
# =============================================================================
# DailyHot 一键启动脚本 (Windows / Git Bash)
#
#   后端 daily-hot-api      : NestJS, :6689, 94 个热榜数据源
#   前端 daily-hot-frontend : Next.js, :3000, 方案 A 代理后端
#
# 用法:
#   ./start.sh                          启动全部（生产模式，产物已存在则直接运行）
#   ./start.sh start --dev             前端改用 next dev（开发模式）
#   ./start.sh start --build           强制重新构建后端 + 前端后再启动
#   ./start.sh start --api-only        只启动后端
#   ./start.sh start --web-only        只启动前端
#   ./start.sh stop [--api-only|--web-only]   停止
#   ./start.sh restart [--dev|--build]        重启
#   ./start.sh status                  查看运行状态
#   ./start.sh logs [api|web]          查看日志（跟随输出，Ctrl+C 退出）
#   ./start.sh check                   环境自检（不启动服务）
#
# 重要：本脚本会清除 HTTP(S)_PROXY / ALL_PROXY 等代理环境变量。
#       后端 axios 若继承本机代理 (127.0.0.1:61905) 会返回 400，
#       表现为所有热榜源都取不到数据 —— 这不是 WAF 拦截，也不是代码缺陷。
#       因此后端必须由本脚本启动，不要直接在带代理的终端里 node dist/main.js。
#
# 说明：本机未启动 Redis / MongoDB 时后端会自动降级（内存缓存、不落库），
#       热榜读取不受影响；mktnews / fastbull 为上游地域封锁，需海外出口。
# =============================================================================

set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$ROOT/daily-hot-api"
WEB_DIR="$ROOT/daily-hot-frontend"
RUN_DIR="$ROOT/.run"
LOG_DIR="$ROOT/logs"
API_PORT=6689
WEB_PORT=3000
API_URL="http://127.0.0.1:$API_PORT"
WEB_URL="http://127.0.0.1:$WEB_PORT"

# pnpm 启动器：双击 start.bat 时继承系统 PATH（本机是 Volta pnpm，没有 corepack），
# IDE 终端里则通常两者都有。优先直接用 pnpm，缺失时再回退到 corepack pnpm。
PNPM=(pnpm)
if ! command -v pnpm >/dev/null 2>&1; then
  if command -v corepack >/dev/null 2>&1; then
    PNPM=(corepack pnpm)
  else
    PNPM=()
  fi
fi
pnpm_available() { [ "${#PNPM[@]}" -gt 0 ]; }

mkdir -p "$RUN_DIR" "$LOG_DIR"
touch "$LOG_DIR/api.log" "$LOG_DIR/web.log"

# 清除代理：必须在任何子进程启动之前完成，子进程会继承干净的环境
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
export NO_PROXY="127.0.0.1,localhost"
export no_proxy="127.0.0.1,localhost"

info() { printf '[INFO] %s\n' "$*"; }
ok()   { printf '[ OK ] %s\n' "$*"; }
warn() { printf '[WARN] %s\n' "$*"; }
die()  { printf '[FAIL] %s\n' "$*" >&2; exit 1; }

usage() {
  sed -n '2,26p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

# 返回监听指定端口的 Windows PID（netstat 最后一列）
port_pid() {
  netstat -ano 2>/dev/null | awk -v port="$1" '
    $4 == "LISTENING" {
      n = split($2, a, ":")
      if (a[n] == port) { print $NF; exit }
    }'
}
port_used() { [ -n "$(port_pid "$1")" ]; }

# 轮询 URL 直到返回 2xx
wait_http() {
  local url=$1 name=$2 tries=${3:-60} i
  for ((i = 1; i <= tries; i++)); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      ok "$name 已就绪 -> $url"
      return 0
    fi
    sleep 1
  done
  warn "$name 在 ${tries}s 内未就绪，请看日志: $LOG_DIR"
  return 1
}

# 后台启动一个服务：spawn <工作目录> <日志文件> <pid文件> <命令...>
spawn() {
  local dir=$1 logfile=$2 pidfile=$3
  shift 3
  printf '\n===== %s | %s =====\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >>"$logfile"
  nohup bash -c '
    unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
    export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost
    cd "$1" && shift && exec "$@"
  ' _ "$dir" "$@" >>"$logfile" 2>&1 &
  echo $! >"$pidfile"
}

build_api() {
  info "构建后端 (npm run build) ..."
  (cd "$API_DIR" && npm run build) || die "后端构建失败"
  ok "后端构建完成"
}

build_web() {
  pnpm_available || die "未找到 pnpm / corepack，无法构建前端"
  info "构建前端 (${PNPM[*]} build) ..."
  (cd "$WEB_DIR" && "${PNPM[@]}" build) || die "前端构建失败"
  ok "前端构建完成"
}

show_one() {
  local name=$1 port=$2 url=$3 pid code
  pid=$(port_pid "$port")
  if [ -n "$pid" ]; then
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 "$url" 2>/dev/null || echo "---")
    ok "$name : 运行中  port=$port  PID=$pid  HTTP=$code  $url"
  else
    info "$name : 未运行  (port=$port)"
  fi
}

do_check() {
  info "==================== 环境自检 ===================="
  printf '  %-14s %s\n' "根目录" "$ROOT"
  printf '  %-14s %s\n' "Node" "$(node -v 2>/dev/null || echo '缺失')"
  if pnpm_available; then
    printf '  %-14s %s\n' "pnpm" "$(cd "$WEB_DIR" 2>/dev/null && "${PNPM[@]}" -v 2>/dev/null || echo '版本读取失败')"
  else
    printf '  %-14s %s\n' "pnpm" "缺失（pnpm 与 corepack 均未找到）"
  fi
  printf '  %-14s %s\n' "curl" "$(curl --version 2>/dev/null | head -1 || echo '缺失')"
  printf '  %-14s %s\n' "后端 dist" "$([ -f "$API_DIR/dist/main.js" ] && echo '存在' || echo '缺失（启动前会自动构建）')"
  printf '  %-14s %s\n' "前端 .next" "$([ -f "$WEB_DIR/.next/BUILD_ID" ] && echo '存在' || echo '缺失（启动前会自动构建）')"
  printf '  %-14s %s\n' "前端 .env.local" "$([ -f "$WEB_DIR/.env.local" ] && grep -o 'AGGREGATOR_BASE_URL=.*' "$WEB_DIR/.env.local" || echo '缺失')"
  printf '  %-14s %s\n' "代理变量" "已清除 HTTP(S)_PROXY / ALL_PROXY"
  printf '  %-14s %s\n' "Redis :6379" "$([ -n "$(port_pid 6379)" ] && echo '运行中' || echo '未运行（后端自动降级，不影响热榜）')"
  printf '  %-14s %s\n' "Mongo :27017" "$([ -n "$(port_pid 27017)" ] && echo '运行中' || echo '未运行（后端自动降级，不落库）')"
  echo
  do_status
}

do_status() {
  echo "----------------------------------------"
  show_one "后端" "$API_PORT" "$API_URL/health"
  show_one "前端" "$WEB_PORT" "$WEB_URL/"
  echo "----------------------------------------"
}

do_start() {
  local force_build=$1 dev=$2 only=$3
  info "==================== DailyHot 启动 ===================="
  info "根目录: $ROOT"
  info "已清除 HTTP(S)_PROXY / ALL_PROXY（避免后端 axios 走本机代理导致全部源取不到数据）"

  if [ "$force_build" = 1 ]; then
    [ "$only" != web ] && build_api
    [ "$only" != api ] && build_web
  fi

  if [ "$only" != web ]; then
    if port_used "$API_PORT"; then
      warn "端口 $API_PORT 已被占用，跳过后端启动（如需重启请用 restart）"
    else
      [ -f "$API_DIR/dist/main.js" ] || build_api
      [ -f "$API_DIR/.env" ] || warn "后端缺少 .env，将使用内置默认配置"
      info "启动后端 -> $API_URL  (node dist/main.js)"
      spawn "$API_DIR" "$LOG_DIR/api.log" "$RUN_DIR/api.pid" node dist/main.js
      wait_http "$API_URL/health" "后端 /health" 90 || true
    fi
  fi

  if [ "$only" != api ]; then
    if port_used "$WEB_PORT"; then
      warn "端口 $WEB_PORT 已被占用，跳过前端启动（如需重启请用 restart）"
    else
      local -a web_cmd
      pnpm_available || die "未找到 pnpm / corepack，无法启动前端"
      if [ "$dev" = 1 ]; then
        web_cmd=("${PNPM[@]}" dev)
      else
        [ -f "$WEB_DIR/.next/BUILD_ID" ] || build_web
        web_cmd=("${PNPM[@]}" start)
      fi
      [ -f "$WEB_DIR/.env.local" ] || warn "前端缺少 .env.local，AGGREGATOR_BASE_URL 可能未配置"
      info "启动前端 ($([ "$dev" = 1 ] && echo dev || echo prod)) -> $WEB_URL  (${web_cmd[*]})"
      spawn "$WEB_DIR" "$LOG_DIR/web.log" "$RUN_DIR/web.pid" "${web_cmd[@]}"
      wait_http "$WEB_URL/" "前端首页" 90 || true
    fi
  fi

  echo
  info "----------------------------------------"
  ok "前端页面 : $WEB_URL"
  ok "后端接口 : $API_URL/hot-lists/all"
  ok "健康检查 : $API_URL/health"
  info "日志文件 : $LOG_DIR/api.log , $LOG_DIR/web.log"
  info "查看状态 : ./start.sh status"
  info "停止服务 : ./start.sh stop"
  info "提示     : mktnews / fastbull 为上游地域封锁，非代码缺陷，需海外出口"
  info "----------------------------------------"
}

stop_one() {
  local port=$1 name=$2 pidfile=$3 win_pid
  win_pid=$(port_pid "$port")
  if [ -n "$win_pid" ]; then
    info "停止 $name (Windows PID $win_pid) ..."
    if MSYS2_ARG_CONV_EXCL='*' taskkill /F /T /PID "$win_pid" >/dev/null 2>&1; then
      ok "$name 已停止"
    else
      warn "$name 停止失败，请手动检查端口 $port"
    fi
  else
    info "$name 未在运行（端口 $port 空闲）"
  fi
  if [ -f "$pidfile" ]; then
    kill "$(cat "$pidfile")" 2>/dev/null || true
    rm -f "$pidfile"
  fi
}

do_stop() {
  local only=${1:-all}
  info "==================== DailyHot 停止 ===================="
  [ "$only" != api ] && stop_one "$WEB_PORT" "前端" "$RUN_DIR/web.pid"
  [ "$only" != web ] && stop_one "$API_PORT" "后端" "$RUN_DIR/api.pid"
}

do_logs() {
  local which=${1:-all}
  case "$which" in
    api) tail -n 80 -f "$LOG_DIR/api.log" ;;
    web) tail -n 80 -f "$LOG_DIR/web.log" ;;
    *)   tail -n 40 -f "$LOG_DIR/api.log" "$LOG_DIR/web.log" ;;
  esac
}

# ------------------------------ 参数解析 ------------------------------
COMMAND=start
if [ $# -gt 0 ]; then
  case "$1" in
    start|stop|restart|status|logs|check) COMMAND=$1; shift ;;
    -h|--help|help) usage; exit 0 ;;
  esac
fi

DEV=0
FORCE_BUILD=0
ONLY=all
LOG_TARGET=all
while [ $# -gt 0 ]; do
  case "$1" in
    --dev)          DEV=1 ;;
    --build|--rebuild) FORCE_BUILD=1 ;;
    --api-only)     ONLY=api ;;
    --web-only)     ONLY=web ;;
    -h|--help)      usage; exit 0 ;;
    api|web)        if [ "$COMMAND" = logs ]; then LOG_TARGET=$1; else warn "忽略未知参数: $1"; fi ;;
    *)              warn "忽略未知参数: $1" ;;
  esac
  shift
done

case "$COMMAND" in
  start)   do_start "$FORCE_BUILD" "$DEV" "$ONLY" ;;
  stop)    do_stop "$ONLY" ;;
  restart) do_stop "$ONLY"; sleep 2; do_start "$FORCE_BUILD" "$DEV" "$ONLY" ;;
  status)  do_status ;;
  logs)    do_logs "$LOG_TARGET" ;;
  check)   do_check ;;
esac
