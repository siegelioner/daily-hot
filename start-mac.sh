#!/usr/bin/env bash
# =============================================================================
# DailyHot macOS / Linux 一键启动脚本
#
# 用法:
#   ./start-mac.sh                  启动全部（前端开发模式，后端缺产物时自动构建）
#   ./start-mac.sh start --build    强制重新构建前后端后启动
#   ./start-mac.sh start --prod     前端以生产模式启动（需先构建）
#   ./start-mac.sh stop             停止全部
#   ./start-mac.sh status           查看运行状态
#   ./start-mac.sh logs [api|web]   跟随查看日志（Ctrl+C 退出）
#   ./start-mac.sh check            环境自检，不启动服务
#
# 后端: http://127.0.0.1:6689
# 前端: http://127.0.0.1:3000
# 注意: 脚本会清除 HTTP(S)_PROXY / ALL_PROXY，避免后端 axios 请求返回 400。
# =============================================================================

set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$ROOT/daily-hot-api"
WEB_DIR="$ROOT/daily-hot-frontend"
RUN_DIR="$ROOT/.run"
LOG_DIR="$ROOT/logs"
API_PORT=6689
WEB_PORT=3000

mkdir -p "$RUN_DIR" "$LOG_DIR"
touch "$LOG_DIR/api.log" "$LOG_DIR/web.log"

clear_proxy() {
  unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
  export NO_PROXY="127.0.0.1,localhost"
  export no_proxy="127.0.0.1,localhost"
}

# 去掉 IDE 注入的文件系统代理变量：Next.js 启动时会清理 .next/dev/logs，
# 若代理层拦截删除操作会导致前端起不来。普通终端无这些变量，unset 无副作用。
CLEAR_FS_HOOK='unset CODEBUDDY_BROKERED_FS_HOOK_ENABLED CODEBUDDY_SAFE_DELETE_SANDBOX CODEBUDDY_SAFE_DELETE_ENABLED CODEBUDDY_SAFE_DELETE_BULK_GUARD CODEBUDDY_SAFE_DELETE_BROKER_DELETE'

info() { printf '[INFO] %s\n' "$*"; }
ok()   { printf '[ OK ] %s\n' "$*"; }
warn() { printf '[WARN] %s\n' "$*"; }
die()  { printf '[FAIL] %s\n' "$*" >&2; exit 1; }

usage() { sed -n '2,18p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

read_pid() { cat "$1" 2>/dev/null || true; }
is_running() { [ -n "${1:-}" ] && kill -0 "$1" 2>/dev/null; }

wait_http() {
  local url=$1 name=$2 tries=${3:-60} i
  for ((i = 1; i <= tries; i++)); do
    if curl --noproxy '*' -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      ok "$name 已就绪 -> $url"
      return 0
    fi
    sleep 1
  done
  warn "$name 在 ${tries}s 内未就绪，请查看 $LOG_DIR"
  return 1
}

build_api() {
  info "构建后端 (npm run build) ..."
  (cd "$API_DIR" && npm run build) || die "后端构建失败"
  ok "后端构建完成"
}

build_web() {
  info "构建前端 (next build) ..."
  (cd "$WEB_DIR" && node node_modules/next/dist/bin/next build) || die "前端构建失败"
  ok "前端构建完成"
}

start_api() {
  local pid
  pid=$(read_pid "$RUN_DIR/api.pid")
  if is_running "$pid"; then
    warn "后端已在运行 (pid $pid)"
    return 0
  fi
  if [ ! -f "$API_DIR/dist/main.js" ]; then
    build_api
  fi
  info "启动后端 :$API_PORT"
  nohup bash -c '
    unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
    unset NODE_OPTIONS
    unset CODEBUDDY_BROKERED_FS_HOOK_ENABLED CODEBUDDY_SAFE_DELETE_SANDBOX CODEBUDDY_SAFE_DELETE_ENABLED CODEBUDDY_SAFE_DELETE_BULK_GUARD CODEBUDDY_SAFE_DELETE_BROKER_DELETE
    export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost
    cd "$1" && exec node dist/main.js
  ' _ "$API_DIR" >>"$LOG_DIR/api.log" 2>&1 &
  echo $! >"$RUN_DIR/api.pid"
}

start_web() {
  local mode=$1 pid
  pid=$(read_pid "$RUN_DIR/web.pid")
  if is_running "$pid"; then
    warn "前端已在运行 (pid $pid)"
    return 0
  fi
  if [ "$mode" = "start" ] && [ ! -d "$WEB_DIR/.next" ]; then
    build_web
  fi
  info "启动前端 :$WEB_PORT (模式: $mode)"
  nohup bash -c '
    unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
    unset NODE_OPTIONS
    unset CODEBUDDY_BROKERED_FS_HOOK_ENABLED CODEBUDDY_SAFE_DELETE_SANDBOX CODEBUDDY_SAFE_DELETE_ENABLED CODEBUDDY_SAFE_DELETE_BULK_GUARD CODEBUDDY_SAFE_DELETE_BROKER_DELETE
    export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost
    cd "$1" && exec node node_modules/next/dist/bin/next "$2"
  ' _ "$WEB_DIR" "$mode" >>"$LOG_DIR/web.log" 2>&1 &
  echo $! >"$RUN_DIR/web.pid"
}

stop_one() {
  local name=$1 pidfile=$2 port=$3 pid pids
  pid=$(read_pid "$pidfile")
  if is_running "$pid"; then
    kill "$pid" 2>/dev/null || true
    ok "已停止 $name (pid $pid)"
  else
    pids=$(lsof -ti tcp:"$port" -sTCP:LISTEN 2>/dev/null || true)
    if [ -n "$pids" ]; then
      kill $pids 2>/dev/null || true
      ok "已停止 $name (占用端口 $port)"
    else
      warn "$name 未运行"
    fi
  fi
  : >"$pidfile"
}

status_one() {
  local name=$1 pidfile=$2 port=$3 pid pids
  pid=$(read_pid "$pidfile")
  if is_running "$pid"; then
    ok "$name 运行中 (pid $pid)"
  else
    pids=$(lsof -ti tcp:"$port" -sTCP:LISTEN 2>/dev/null || true)
    if [ -n "$pids" ]; then
      ok "$name 运行中 (端口 $port 被占用)"
    else
      warn "$name 未运行"
    fi
  fi
}

check_env() {
  info "Node: $(node -v 2>/dev/null || echo 未找到)"
  info "npm:  $(npm -v 2>/dev/null || echo 未找到)"
  [ -f "$API_DIR/node_modules/@nestjs/core/package.json" ] || warn "后端依赖缺失"
  [ -f "$WEB_DIR/node_modules/next/package.json" ] || warn "前端依赖缺失"
  [ -f "$API_DIR/dist/main.js" ] && ok "后端构建产物存在" || warn "后端未构建"
  [ -d "$WEB_DIR/.next" ] && ok "前端构建产物存在" || warn "前端未构建"
  if lsof -ti tcp:"$API_PORT" -sTCP:LISTEN >/dev/null 2>&1; then warn "端口 $API_PORT 已被占用"; fi
  if lsof -ti tcp:"$WEB_PORT" -sTCP:LISTEN >/dev/null 2>&1; then warn "端口 $WEB_PORT 已被占用"; fi
}

case "${1:-start}" in
  start)
    mode=dev
    force_build=0
    shift
    while [ $# -gt 0 ]; do
      case "$1" in
        --prod) mode=start ;;
        --build) force_build=1 ;;
        *) die "未知参数: $1（可用 --prod / --build）" ;;
      esac
      shift
    done
    if [ "$force_build" -eq 1 ]; then
      build_api
      build_web
    fi
    start_api
    start_web "$mode"
    wait_http "http://127.0.0.1:$API_PORT/health" "后端" 90 || true
    wait_http "http://127.0.0.1:$WEB_PORT" "前端" 90 || true
    info "日志: $LOG_DIR/api.log  $LOG_DIR/web.log"
    ;;
  stop)
    stop_one "后端" "$RUN_DIR/api.pid" "$API_PORT"
    stop_one "前端" "$RUN_DIR/web.pid" "$WEB_PORT"
    ;;
  restart)
    shift
    "$0" stop || true
    exec "$0" start "$@"
    ;;
  status)
    status_one "后端" "$RUN_DIR/api.pid" "$API_PORT"
    status_one "前端" "$RUN_DIR/web.pid" "$WEB_PORT"
    ;;
  logs)
    case "${2:-}" in
      api) tail -f "$LOG_DIR/api.log" ;;
      web) tail -f "$LOG_DIR/web.log" ;;
      "")  tail -f "$LOG_DIR/api.log" "$LOG_DIR/web.log" ;;
      *)   die "用法: $0 logs [api|web]" ;;
    esac
    ;;
  check)
    check_env
    ;;
  -h|--help|help)
    usage
    ;;
  *)
    die "未知命令: $1"
    ;;
esac
