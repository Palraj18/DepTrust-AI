#!/usr/bin/env bash
set -euo pipefail
umask 077

secret_dir="${DEPTRUST_PROD_SECRET_DIR:-./deployment/secrets}"
mkdir -p "$secret_dir"
chmod 700 "$secret_dir"

read -r -s -p 'Supabase sb_secret_ key: ' supabase_secret
printf '\n'
read -r -s -p 'Supabase sb_publishable_ key: ' supabase_publishable
printf '\n'
[[ "$supabase_secret" == sb_secret_* ]] || { echo 'Invalid Supabase secret key prefix.' >&2; exit 1; }
[[ "$supabase_publishable" == sb_publishable_* ]] || { echo 'Invalid Supabase publishable key prefix.' >&2; exit 1; }
printf '%s' "$supabase_secret" > "$secret_dir/supabase_secret_key"
printf '%s' "$supabase_publishable" > "$secret_dir/supabase_publishable_key"
unset supabase_secret supabase_publishable

redis_password="$(openssl rand -hex 32)"
printf '%s' "$redis_password" > "$secret_dir/redis_password"
printf 'redis://:%s@redis-broker:6379/0' "$redis_password" > "$secret_dir/redis_broker_url"
printf 'redis://:%s@redis-cache:6379/0' "$redis_password" > "$secret_dir/redis_cache_url"
unset redis_password
openssl rand -hex 32 | tr -d '\n' > "$secret_dir/metrics_token"
openssl rand -base64 36 | tr -d '\n' > "$secret_dir/grafana_password"
# Compose file-backed secrets are bind-mounted; readable file mode is needed by
# the non-root app/Redis UIDs. The 0700 parent directory protects them on the host.
chmod 444 "$secret_dir"/*
printf 'Production secret files created in %s. Values were not displayed.\n' "$secret_dir"
