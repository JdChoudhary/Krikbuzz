#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created .env. Fill in the database and auth settings, then rerun setup."
fi

# Never source the file. Preserve quotes, spaces and literal shell characters.
tmp=''
trap 'if [[ -n "$tmp" ]]; then rm -f -- "$tmp"; fi' EXIT
for dir in apps/* packages/*; do
  [[ -d "$dir" && ! -L "$dir" ]] || continue
  keys='NEXT_PUBLIC_|NODE_ENV$'
  ai='AI_DEBUG$|GOOGLE_GENERATIVE_AI_API_KEY$|GEMINI_API_KEY$|MATCH_LLM_|COMMENTARY_LLM_|COMMENTARY_MIN_INTERVAL_MS$|ASK_LLM_|CHAT_LLM_|LANGFUSE_|SPORTMONKS_|CRICLIVE_|CRICSHEET_'
  auth='BETTER_AUTH_|AUTH_TRUSTED_ORIGINS$|GOOGLE_OAUTH_'
  case "$dir" in
    apps/web) keys+="|API_URL$" ;;
    apps/api) keys+="|VAPID_PUBLIC_KEY$|$auth|$ai|DATABASE_URL$|REDIS_|REALTIME_|PORT$|BASE_URL$|LOGGER_LEVEL$" ;;
    apps/worker) keys+="|VAPID_|$ai|WORKER_|DATABASE_URL$|REDIS_|LOGGER_LEVEL$" ;;
    apps/realtime) keys+="|DATABASE_URL$|REALTIME_|REDIS_|LOGGER_LEVEL$" ;;
    packages/auth) keys+="|$auth|DATABASE_URL$" ;;
    packages/database|packages/queue) keys+="|DATABASE_URL$" ;;
    packages/services) keys+="|$ai|DATABASE_URL$" ;;
    packages/redis) keys+="|REDIS_" ;;
    packages/logger) keys+="|LOGGER_LEVEL$" ;;
  esac

  target="$dir/.env"
  tmp=$(mktemp "$dir/.env.XXXXXXXX")
  awk -v keys="^($keys)" '
    /^[[:space:]]*(#|$)/ { next }
    {
      line = $0
      sub(/^[[:space:]]*(export[[:space:]]+)?/, "", line)
      if (line !~ /^[A-Za-z_][A-Za-z0-9_]*[[:space:]]*=/) {
        print "Invalid .env assignment on line " NR > "/dev/stderr"
        exit 1
      }
      key = line
      sub(/[[:space:]]*=.*/, "", key)
      if (key ~ keys) print line
    }
  ' .env > "$tmp"
  # Replace even old hard links without writing through them to the root.
  mv -f -- "$tmp" "$target"
  tmp=''
  echo "Synced $target"
done
