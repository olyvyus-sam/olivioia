#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/../.."
id=moy-rip-b-$(date +%s)
export POSTGRES_USER=olivio_ci POSTGRES_DB=olivio_ci POSTGRES_PASSWORD=$(openssl rand -hex 26) SECRET_KEY=$(openssl rand -hex 36)
export DATABASE_URL="postgresql+asyncpg://olivio_ci:$POSTGRES_PASSWORD@127.0.0.1:5432/olivio_ci"
docker run --network none --cpus 1 --memory 900m -e POSTGRES_USER -e POSTGRES_DB -e POSTGRES_PASSWORD --tmpfs /var/lib/postgresql/data:rw,size=640m --name "$id" --rm -d postgres:16-alpine >/dev/null
trap 'docker stop -t 5 "$id" >/dev/null' EXIT
for n in {1..20};do
 if docker exec "$id" pg_isready -h 127.0.0.1 -U olivio_ci -d olivio_ci >/dev/null;then break;fi
 sleep 1
done
api(){ docker run --rm --read-only --tmpfs /tmp:rw,size=200m --network container:"$id" --cpus 1 --memory 1500m -e DATABASE_URL -e SECRET_KEY -e ENVIRONMENT=test -e BRAND_NAME=MOY -e PAYMENTS_ENABLED=false -e CHECKOUT_ENABLED=false -e MOY_MCP_ENABLED=false -e PYTHONDONTWRITEBYTECODE=1 -v "$PWD/backend:/lab/backend:ro" -w /lab/backend -e PYTHONPATH=/lab/backend moy-qa-backend:1802daeefa57029d3a6da3790db6714cb41ed8a4 "$@"; }
sql(){ docker exec "$id" psql -U olivio_ci -d olivio_ci -v ON_ERROR_STOP=1 -Atc "$1"; }
api alembic heads
api alembic upgrade 025_cancellation_requests
sql "select version_num from alembic_version;select column_name from information_schema.columns where table_name='simulated_exams' and column_name='mode'"
api alembic upgrade head
sql "select version_num from alembic_version; select column_name,is_nullable,column_default from information_schema.columns where table_name='simulated_exams' and column_name='mode'"
api python -m pytest -q --tb=short -p no:cacheprovider -o asyncio_mode=auto tests/test_moy_rip_001.py tests/test_question_gateway.py tests/test_etapa5a1_homologation.py::test_simulated_exams_wires_universal_question_engine
