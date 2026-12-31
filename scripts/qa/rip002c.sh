#!/usr/bin/env bash
# Run from the repository. No host ports, external network, persisted DB or production env.
set -euo pipefail
umask 077
case "${1:-}" in history|suite|parity) task=$1;; *) echo "usage: $0 history|suite|parity"; exit 2;; esac
src=$(cd "$(dirname "$0")/../.." && pwd)
out=$(mktemp -d "$src/../rip002c-$task-XXXXXXXX")
echo "$out"
cd "$out"
git -C "$src" rev-parse HEAD > commit
mkdir prev
git -C "$src" archive 1802daeefa57029d3a6da3790db6714cb41ed8a4 backend | tar -x -C prev
git init -q gitlab
b=77e13b5a4ff07536f8e057b5fb1e21e3acc5d21b
{ echo "$b"; git -C "$src" rev-list --objects --no-object-names "$b^{tree}"; } |
    git -C "$src" pack-objects --stdout | git -C gitlab unpack-objects
echo '127.0.0.1 localhost moy-test' > hosts
unset MOY_TEST_DATABASE_URL MOY_TEST_API_BASE_URL
id=ripc-$(openssl rand -hex 5)
POSTGRES_PASSWORD=$(openssl rand -hex 26)
SECRET_KEY=$(openssl rand -hex 36)
export POSTGRES_USER=olivio_ci POSTGRES_DB=olivio_ci POSTGRES_PASSWORD SECRET_KEY
export DATABASE_URL="postgresql+asyncpg://olivio_ci:$POSTGRES_PASSWORD@127.0.0.1:5432/olivio_ci"
export SSOT_TEST_DATABASE_URL=$DATABASE_URL
docker run --network none --hostname moy-test --cpus 1 --memory 1300m -e POSTGRES_USER -e POSTGRES_DB -e POSTGRES_PASSWORD --tmpfs /var/lib/postgresql/data:rw,size=900m --name "$id" --rm -d postgres:16-alpine >/dev/null
trap 'docker stop -t 4 "$id" >/dev/null' EXIT
for n in {1..28};do if docker exec "$id" pg_isready -h 127.0.0.1 -U olivio_ci -d olivio_ci >/dev/null;then break;fi;sleep 1;done
api(){
    docker run --rm --read-only --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,size=350m --network container:"$id" --cpus 1.5 --memory 2200m \
      -e DATABASE_URL -e SECRET_KEY -e SSOT_TEST_DATABASE_URL -e ENVIRONMENT=test -e ALLOWED_ORIGINS='["http://moy-test:8000","http://test"]' -e BRAND_NAME=MOY -e PAYMENTS_ENABLED=false -e CHECKOUT_ENABLED=false -e STORAGE_DIR=/tmp/storage -e PYTHONDONTWRITEBYTECODE=1 -e MOY_TEST_DATABASE_URL -e MOY_TEST_API_BASE_URL \
      -v "$PWD/hosts:/etc/hosts:ro" -v "$src:/lab:ro" -v "$PWD/gitlab/.git:/archivegit:ro" -e GIT_DIR=/archivegit \
      -v /usr/bin/git:/usr/bin/git:ro -w /lab/backend -e PYTHONPATH=/lab/backend -e GIT_CONFIG_NOSYSTEM=1 moy-qa-backend:1802daeefa57029d3a6da3790db6714cb41ed8a4 "$@"
}
sql(){ docker exec "$id" psql -U olivio_ci -d olivio_ci -v ON_ERROR_STOP=1 -Atc "$1"; }
testgroup(){
 local name=$1 rc=0; shift
 api timeout 540 python -m pytest -p no:cacheprovider -q --tb=short -o asyncio_mode=auto "$@" >"$out/$name.private" 2>&1 || rc=$?
 echo "$name rc=$rc" >>"$out/result"
 grep -E '^([0-9]+ (failed|passed|error|skipped)|FAILED |ERROR tests)' "$out/$name.private" |sed 's/ - .*//' > "$out/$name.txt" || :
 tail -1 "$out/$name.txt" >> "$out/result"
}
if [[ $task == history ]]; then
current=$src
src=$PWD/prev
api alembic upgrade 021_b5_contracts_parity > "$out/migrate" 2>&1
for rev in 022_moy_mcp_gateway 023_banca_question_user 024_commercial_schema 025_cancellation_requests; do
api alembic upgrade "$rev" >>"$out/migrate" 2>&1
test "$(sql 'select version_num from alembic_version')" = "$rev"
done
api python -c '
import asyncio
from app.core.database import AsyncSessionLocal
from app.models.user import User
from app.models.question import SimulatedExam,SimulatedExamAttempt
async def seed():
    async with AsyncSessionLocal() as d:
        u=User(email="rip-c@example.invalid",full_name="QA",hashed_password="invalid")
        d.add(u)
        await d.flush()
        s=SimulatedExam(user_id=u.id,title="QA",question_ids=[],answers_draft={"qa":"B"},elapsed_seconds=324)
        d.add(s)
        await d.flush()
        d.add(SimulatedExamAttempt(user_id=u.id,simulated_exam_id=s.id,total_score=50,correct_count=1,incorrect_count=1,time_spent_seconds=52))
        await d.commit()
asyncio.run(seed())' >"$out/seed" 2>&1
src=$current
fingerprint(){ sql "select ((to_jsonb(s)-'mode'-'rip026_preserved_mode')::text || to_jsonb(a)::text || u.id::text) from simulated_exams s join simulated_exam_attempts a on a.simulated_exam_id=s.id join users u on s.user_id=u.id" |sha256sum; }
initial=$(fingerprint)
test "$(sql 'select count(*) from simulated_exams')" = 1
api alembic upgrade 026_simulated_exam_mode >> "$out/migrate" 2>&1
test "$(sql 'select mode from simulated_exams')" = standard
sql "update simulated_exams set mode='adaptive'"
api alembic upgrade head >> "$out/migrate" 2>&1
test "$(sql 'select count(*) from customer_contracts')" = 0
sql "insert into contract_templates(id,slug,name,is_active) values (gen_random_uuid(),'qa','QA',false)"
api alembic downgrade 025_cancellation_requests >> "$out/migrate" 2>&1
test "$(sql 'select rip026_preserved_mode from simulated_exams')" = adaptive
test "$(fingerprint)" = "$initial"
api alembic upgrade head >> "$out/migrate" 2>&1
test "$(sql 'select mode from simulated_exams')" = adaptive
test "$(sql "select count(*) from contract_templates where slug='qa' and not is_active")" = 1
test "$(fingerprint)" = "$initial"
echo "PASS 021..025 -> 026 standard -> adaptive -> 027 -> 025 -> 027. draft, attempt, owner and inactive template preserved. fingerprint $initial" > "$out/result"
api python ../scripts/qa/ripc_parity.py > "$out/diffs" 2>"$out/err"
elif [[ $task == parity ]]; then
api alembic history > "$out/graph" 2>&1
api alembic upgrade head > "$out/migrate" 2>&1
api python ../scripts/qa/ripc_parity.py > "$out/diffs" 2>"$out/err"
else
api alembic upgrade head >"$out/migrate" 2>&1
main=()
for f in "$src"/backend/tests/test_*.py;do
 case "$(basename "$f")" in test_board_intelligence.py|test_p0_and_essays.py|test_ssot_phase01_integration.py|test_commercial_access.py|test_plan_entitlements.py|test_etapa02_essential_management.py) continue;;esac
 main+=("tests/$(basename "$f")")
done
testgroup core "${main[@]}"
testgroup ssot tests/test_ssot_phase01_integration.py
sql 'create database moy_commercial_test'
export DATABASE_URL="postgresql+asyncpg://olivio_ci:$POSTGRES_PASSWORD@moy-test:5432/moy_commercial_test"
export MOY_TEST_DATABASE_URL=$DATABASE_URL MOY_TEST_API_BASE_URL=http://moy-test:8000
api alembic upgrade head >"$out/commercial-migrate" 2>&1
api timeout 480 bash -ec '
export MOY_LEGAL_APPROVALS=$(python -c "import runpy,json,hashlib; docs=runpy.run_path(\"tests/conftest.py\")[\"TEST_LEGAL_DOCUMENTS\"];print(json.dumps({k:{v[1]:hashlib.sha256(v[3].encode()).hexdigest()} for k,v in docs.items()}))")
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log >/tmp/api 2>&1 &
for x in {1..30};do if python -c "import socket;socket.create_connection((\"moy-test\",8000),1)" 2>/dev/null; then break;fi; sleep 1;done
python -m pytest -q -p no:cacheprovider --tb=short -o asyncio_mode=auto tests/test_board_intelligence.py tests/test_p0_and_essays.py tests/test_commercial_access.py tests/test_plan_entitlements.py tests/test_etapa02_essential_management.py
' > "$out/commercial.private" 2>&1 || rc=$?
echo "commercial rc=${rc:-0}" >>"$out/result"
grep -E '^([0-9]+ (failed|passed|error|skipped)|FAILED |ERROR tests)' "$out/commercial.private" |sed 's/ - .*//' > "$out/commercial.txt" || :
tail -1 "$out/commercial.txt" >> "$out/result"
cat "$out/result"
if grep -Eq 'rc=[1-9]|skipped|xfailed|xpassed' "$out/result"; then exit 1; fi
fi
