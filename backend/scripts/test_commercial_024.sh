#!/usr/bin/env bash
# Run from this checkout. No host ports, external network or persistent data.
set -euo pipefail
cd "$(dirname "$0")/../.."
pw=$(head -c32 /dev/urandom | od -An -tx1 | tr -d ' \n')
export POSTGRES_PASSWORD="$pw"
P=$(docker run -e POSTGRES_PASSWORD --rm -d --network none --cpus 1 --memory 512m --tmpfs /var/lib/postgresql/data:rw,size=256m postgres:16-alpine postgres)
trap 'docker stop -t 4 "$P" >/dev/null' EXIT
for n in $(seq 1 20); do
 if docker exec "$P" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
 sleep 1
done

printf '%s\n' "$pw" | docker run -i --rm --network "container:$P" \
    -v "$PWD/backend:/app:ro" --cpus 1 --memory 1g --entrypoint sh \
    moy-backend-commercial-p0:62d6468 -ec '
        read -r pw
        export DATABASE_URL="postgresql+asyncpg://postgres:$pw@127.0.0.1/postgres"
        export MOY_EPHEMERAL_024=yes PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/app
        exec python -u scripts/check_commercial_024.py'
