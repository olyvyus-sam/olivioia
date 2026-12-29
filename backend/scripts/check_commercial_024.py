"""Run only through scripts/test_commercial_024.sh on ephemeral PostgreSQL."""
import asyncio
import os
import runpy
from pathlib import Path

import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

ROOT = Path(__file__).resolve().parents[1]
M = runpy.run_path(str(ROOT / "alembic/versions/024_commercial_schema.py"))
OLD, NEW = M["down_revision"], M["revision"]
CFG = Config("alembic.ini")
URL = sa.engine.make_url(os.environ["DATABASE_URL"])
assert URL.host == "127.0.0.1" and URL.database == "postgres" and not URL.query
assert os.environ["MOY_EPHEMERAL_024"] == "yes"
assert ScriptDirectory.from_config(CFG).get_heads() == [NEW]
print("PASS single head", NEW)


async def create(db):
    admin = create_async_engine(URL, isolation_level="AUTOCOMMIT", poolclass=NullPool)
    async with admin.connect() as c:
        await c.exec_driver_sql(f"CREATE DATABASE {db}")
    await admin.dispose()


def sql(statement):
    async def run():
        engine = create_async_engine(os.environ["DATABASE_URL"], poolclass=NullPool)
        async with engine.begin() as c:
            result = await c.exec_driver_sql(statement)
            value = result.scalar() if result.returns_rows else None
        await engine.dispose()
        return value
    return asyncio.run(run())


CATALOG = """
    SELECT conrelid::regclass::text, pg_get_constraintdef(oid) FROM pg_constraint
    WHERE connamespace='public'::regnamespace AND convalidated AND conrelid<>0
"""


async def reference():
    from app.core.database import Base
    import app.models  # noqa: F401

    await create("moy_test_024_ref")
    engine = create_async_engine(URL.set(database="moy_test_024_ref"), poolclass=NullPool)
    async with engine.begin() as c:
        await c.run_sync(Base.metadata.create_all)
        constraints = set((await c.exec_driver_sql(CATALOG)).all())
    await engine.dispose()
    return constraints


def parity():
    from app.core.database import Base
    import app.models  # noqa: F401
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext

    def check(c):
        md = Base.metadata
        missing = expected - set(c.exec_driver_sql(CATALOG))
        assert not missing, missing
        assert sum(map(len, M["INDEXES"].values())) == 106
        assert sum(map(len, M["LEGACY"].values())) == 20
        diffs = compare_metadata(MigrationContext.configure(c, opts={"compare_type": True}), md)
        for group in diffs:
            for diff in group if isinstance(group, list) else [group]:
                assert diff[0] not in ("add_table", "add_column", "modify_type",
                                       "modify_nullable", "add_fk", "add_constraint"), diff[0]
        for table, cols in M["INDEXES"].items():
            for col in cols:
                assert any([key.name for key in i.columns] == [col] for i in md.tables[table].indexes)
                assert c.scalar(sa.text("""
                    SELECT EXISTS (SELECT FROM pg_indexes v JOIN pg_index i
                        ON i.indexrelid=to_regclass(v.indexname)
                        WHERE schemaname='public' AND tablename=:t AND indisvalid
                        AND indisready AND indpred IS NULL
                        AND pg_get_indexdef(indexrelid,1,true)=:col
                        AND indexdef LIKE '% USING btree %')
                """), dict(t=table, col=col)), (table, col)
        print("PASS ORM tables", len(md.tables), "106 leading keys; raw differences", len(diffs))

    async def run():
        engine = create_async_engine(os.environ["DATABASE_URL"], poolclass=NullPool)
        async with engine.connect() as c:
            await c.run_sync(check)
        await engine.dispose()
    asyncio.run(run())


def verify():
    assert sql("SELECT version_num FROM alembic_version") == NEW
    assert sql("""SELECT count(*) FROM pg_constraint WHERE
        conrelid='generated_banca_questions'::regclass AND
        pg_get_constraintdef(oid) LIKE 'FOREIGN KEY (generated_by_user_id)%'""") == 1
    for name in (M["USER_FK"], M["PAPER_FK"]):
        assert sql(f"SELECT convalidated AND confdeltype='n' FROM pg_constraint WHERE conname='{name}'")
    assert sql("SELECT count(*) FROM pg_constraint WHERE NOT convalidated") == 0
    assert sql("""SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
        AND table_name IN ('topics','study_plans','study_plan_items') AND column_name='title'
        AND data_type='text' AND is_nullable='NO'""") == 3
    parity()


def fixture():
    sql("""DO $$ DECLARE e uuid:=gen_random_uuid(); n uuid:=gen_random_uuid();
        d uuid:=gen_random_uuid(); BEGIN
        INSERT INTO exams(id,title,organization,year) VALUES(e,'fixture','fixture',2000);
        INSERT INTO exam_notices(id,exam_id,notice_number,original_file_path)
            VALUES(n,e,'fixture','fixture');
        INSERT INTO disciplines(id,name,notice_id) VALUES(d,'fixture',n);
        INSERT INTO topics(id,title,discipline_id) VALUES(gen_random_uuid(),'history',d);
        INSERT INTO questions(id,statement,correct_option,justification,source_reference,is_ai_generated)
            VALUES(gen_random_uuid(),'fixture','A','fixture','fixture',true);
    END $$""")


def preapply():
    for table in ("topics", "study_plans", "study_plan_items"):
        sql(f"ALTER TABLE {table} ALTER COLUMN title TYPE text")
    sql("""ALTER TABLE questions ADD CONSTRAINT questions_paper_id_fkey
        FOREIGN KEY (paper_id) REFERENCES exam_papers(id) ON DELETE SET NULL""")
    for table, columns in M["INDEXES"].items():
        for col in columns:
            sql(f"CREATE INDEX IF NOT EXISTS ix_{table}_{col} ON {table} ({col})")
    sql(f"ALTER TABLE generated_banca_questions DROP CONSTRAINT {M['OLD_FK']}")


def scenario(case):
    db = "moy_test_024_" + case
    asyncio.run(create(db))
    os.environ["DATABASE_URL"] = URL.set(database=db).render_as_string(hide_password=False)
    from app.core.config import settings
    settings.DATABASE_URL = os.environ["DATABASE_URL"]
    if case == "clean":
        command.upgrade(CFG, "head")
        verify()
        print("PASS clean -> head")
        return
    if case == "violation":
        command.upgrade(CFG, "012")
        fixture()
        sql("""INSERT INTO disciplines(id,name,notice_id)
               SELECT gen_random_uuid(),'other',id FROM exam_notices""")
        sql("""UPDATE questions SET topic_id=(SELECT id FROM topics),
               discipline_id=(SELECT id FROM disciplines WHERE name='other')""")
        command.upgrade(CFG, OLD)
        prior = sql("SELECT to_jsonb(q) FROM questions q")
        try:
            command.upgrade(CFG, NEW)
        except sa.exc.DBAPIError as exc:
            assert "Historical integrity violation: fk_questions_topic_discipline" in str(exc)
        else:
            raise AssertionError("cross-discipline history accepted")
        assert sql("SELECT version_num FROM alembic_version") == OLD
        assert sql("SELECT to_jsonb(q) FROM questions q") == prior
        assert sql("SELECT count(*) FROM pg_constraint WHERE NOT convalidated") == 20
        print("PASS invalid pre-013 history blocked without data change")
        return
    command.upgrade(CFG, OLD)
    fixture()
    if case == "prior":
        preapply()
    else:
        sql(f"ALTER TABLE generated_banca_questions DROP CONSTRAINT {M['USER_FK']}")
        sql("UPDATE questions SET paper_id=gen_random_uuid()")
        try:
            command.upgrade(CFG, NEW)
        except RuntimeError as exc:
            assert "Orphan questions.paper_id" in str(exc)
        else:
            raise AssertionError("orphan accepted")
        assert sql("SELECT version_num FROM alembic_version") == OLD
        assert sql("SELECT count(*) FROM pg_constraint WHERE NOT convalidated") == 20
        orphan = sql("SELECT paper_id::text FROM questions")
        sql("""ALTER TABLE questions ADD CONSTRAINT questions_paper_id_fkey
               FOREIGN KEY (paper_id) REFERENCES exam_papers(id) ON DELETE SET NULL NOT VALID""")
        try:
            command.upgrade(CFG, NEW)
        except sa.exc.DBAPIError as exc:
            assert "Historical integrity violation: questions_paper_id_fkey" in str(exc)
            assert orphan not in str(exc)
        else:
            raise AssertionError("unvalidated orphan accepted")
        assert sql("SELECT version_num FROM alembic_version") == OLD
        sql("ALTER TABLE questions DROP CONSTRAINT questions_paper_id_fkey")
        sql("UPDATE questions SET paper_id=NULL")
        print("PASS FK violation sanitized")
        print("PASS orphan prevented, atomic rollback")
    indexes = "SELECT array_agg(indexrelid ORDER BY indexrelid) FROM pg_index WHERE indrelid IN (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace)"
    before = sql(indexes)
    history = sql("SELECT to_jsonb(q) FROM questions q")
    command.upgrade(CFG, NEW)
    verify()
    assert sql("SELECT title FROM topics") == "history"
    after = sql(indexes)
    print(case, "created indexes", len(after) - len(before))
    if case == "prior":
        assert before == after
    else:
        assert len(after) - len(before) == 81
    sql("UPDATE topics SET title=repeat('x',350)")
    command.downgrade(CFG, OLD)
    assert sql("SELECT version_num FROM alembic_version") == OLD
    assert sql(indexes) == before
    assert sql("SELECT title FROM topics") == "x" * 350
    assert sql("SELECT to_jsonb(q) FROM questions q") == history
    assert sql("SELECT count(*) FROM pg_constraint WHERE conname='questions_paper_id_fkey'") == int(case == "prior")
    command.upgrade(CFG, NEW)
    verify()
    assert sql("SELECT title FROM topics") == "x" * 350
    assert sql("SELECT to_jsonb(q) FROM questions q") == history
    print("PASS", case, "023 -> 024 -> 023 -> 024, history and ownership")


expected = asyncio.run(reference())
print("Reference constraints", len(expected))
for case in ("clean", "legacy", "prior", "violation"):
    scenario(case)
