"""Read-only PostgreSQL 16 comparison of mapped tables and physical objects."""
import asyncio
from collections import Counter
from sqlalchemy import CheckConstraint, inspect, text
from alembic.migration import MigrationContext
from alembic.autogenerate import compare_metadata
from app.core.database import Base, engine
import app.models


def check(c):
    meta = Base.metadata
    inspector = inspect(c)
    physical = set(inspector.get_table_names())
    print("physical", len(physical), "orm", len(meta.tables), "unmapped", sorted(physical-set(meta.tables)))
    differences = compare_metadata(MigrationContext.configure(c, opts={"compare_type": True}), meta)
    print("diffs", Counter("column" if isinstance(d,list) else d[0] for d in differences))
    expected_sql = {
        "admin_mfa_credentials", "alembic_version", "commercial_offer_snapshots",
        "contract_acceptances", "contract_documents", "contract_events", "contract_templates",
        "contract_versions", "customer_contracts", "exam_conflicts", "exam_document_dependencies",
        "exam_provenance_records", "exam_research_runs", "exam_ssot_snapshots", "pix_discount_usages",
    }
    assert physical - set(meta.tables) == expected_sql
    indexes = c.exec_driver_sql("""
        SELECT t.relname, idx.relname, a.attname, i.indisunique, i.indnkeyatts
        FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid
        JOIN pg_class idx ON idx.oid=i.indexrelid
        JOIN pg_am am ON am.oid=idx.relam
        JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=i.indkey[0]
        JOIN pg_opclass oc ON oc.oid=i.indclass[0]
        WHERE t.relnamespace='public'::regnamespace AND am.amname='btree'
          AND i.indisvalid AND i.indisready AND i.indislive AND i.indpred IS NULL
          AND oc.opcdefault AND i.indcollation[0]=a.attcollation
    """).all()
    unresolved = []
    for diff in differences:
        if isinstance(diff, list):
            unresolved.extend(map(str, diff))
            continue
        kind, obj = diff[0], diff[-1]
        table = getattr(getattr(obj, "table", None), "name", None)
        if kind == "add_index":
            keys = list(obj.columns.keys())
            match = [idx for t, idx, col, unique, size in indexes if t == table and keys == [col]
                     and (not obj.unique or (unique and size == 1))]
            if not match:
                unresolved.append(obj.name)
            print("coverage", obj.name, sorted(match))
        elif kind == "remove_column":
            assert table == "admin_sessions" and obj.name in {"csrf_token_hash", "mfa_verified_at"}
        elif kind in {"remove_table", "remove_constraint", "remove_index", "remove_fk"}:
            print("SQL extension", kind, table, obj.name)
        else:
            unresolved.append(str(diff))
    print("unresolved", unresolved)
    totals=Counter()
    for name, table in meta.tables.items():
        if name not in physical:
            continue
        assert list(table.primary_key.columns.keys()) == inspector.get_pk_constraint(name)["constrained_columns"], name
        checks = {d['name']: d['sqltext'] for d in inspector.get_check_constraints(name)}
        for ck in table.constraints:
            if isinstance(ck, CheckConstraint):
                assert ck.name in checks
                expected = str(ck.sqltext).replace(
                    "fetched_at + interval '30 days'", "(fetched_at + '30 days'::interval)"
                )
                assert expected == checks[ck.name], ck.name
                print("check", ck.name, str(ck.sqltext), "=>", checks[ck.name])
        totals.update(dict(columns=len(inspector.get_columns(name)), indexes=len(inspector.get_indexes(name)),
                           unique=len(inspector.get_unique_constraints(name)), checks=len(inspector.get_check_constraints(name)),
                           fks=len(inspector.get_foreign_keys(name)),pk=1))
    print(totals)
    for sql in [
        "select count(*) from pg_constraint where connamespace='public'::regnamespace and not convalidated",
        "select count(*) from pg_index where not indisvalid or not indisready",
    ]:
        assert c.scalar(text(sql)) == 0
    assert c.scalar(text("select version_num from alembic_version")) == "027_contract_schema"
    assert not unresolved, unresolved
    print("PASS effective ORM parity; SQL extensions retained")


async def main():
    if not __debug__:
        raise RuntimeError("Assertions must be enabled")
    assert engine.url.database == 'olivio_ci' and engine.url.host == '127.0.0.1'
    async with engine.begin() as db:
        await db.execute(text("SET TRANSACTION READ ONLY"))
        await db.run_sync(check)
    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(main())
