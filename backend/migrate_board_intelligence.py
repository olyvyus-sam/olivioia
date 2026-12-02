import asyncio
import sys
from sqlalchemy import text
from app.core.database import engine, Base
import app.models

async def migrate():
    print("Iniciando migração segura do Motor de Inteligência de Bancas...")
    async with engine.begin() as conn:
        # 1. Cria novas tabelas se não existirem
        await conn.run_sync(Base.metadata.create_all)
        print("Tabelas base verificadas/criadas.")

        # 2. Adiciona colunas na tabela questions se não existirem
        col_checks = [
            ("paper_id", "UUID REFERENCES exam_papers(id) ON DELETE SET NULL"),
            ("question_number_in_paper", "INTEGER"),
            ("is_annulled", "BOOLEAN NOT NULL DEFAULT FALSE"),
            ("answer_changed", "BOOLEAN NOT NULL DEFAULT FALSE"),
            ("content_hash", "VARCHAR(64)"),
            ("taxonomic_metadata", "JSONB NOT NULL DEFAULT '{}'::jsonb"),
            ("review_status", "VARCHAR(50) NOT NULL DEFAULT 'approved'"),
        ]

        for col_name, col_type in col_checks:
            sql = f"""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'questions' AND column_name = '{col_name}'
                ) THEN
                    ALTER TABLE questions ADD COLUMN {col_name} {col_type};
                END IF;
            END $$;
            """
            await conn.execute(text(sql))
            print(f"Coluna questions.{col_name} verificada/adicionada com sucesso.")

        # 3. Cria índices adicionais
        indices = [
            "CREATE INDEX IF NOT EXISTS ix_questions_paper_id ON questions (paper_id);",
            "CREATE INDEX IF NOT EXISTS ix_questions_content_hash ON questions (content_hash);",
            "CREATE INDEX IF NOT EXISTS ix_questions_review_status ON questions (review_status);",
        ]
        for idx in indices:
            await conn.execute(text(idx))
            print("Índice verificado:", idx.split()[4])

    print("Migração concluída com sucesso e dados preservados!")

if __name__ == "__main__":
    asyncio.run(migrate())
