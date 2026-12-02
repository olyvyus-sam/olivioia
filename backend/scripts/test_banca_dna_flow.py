import asyncio
import uuid
import asyncpg
from app.core.database import AsyncSessionLocal
from app.services.banca_dna_engine import banca_dna_engine

async def main():
    async with AsyncSessionLocal() as session:
        conn = await asyncpg.connect(
            database="concurso_db",
            user="concurso_user",
            password="concurso_dev_password_secret",
            host="concurso-postgres",
            port=5432
        )
        row = await conn.fetchrow("SELECT id FROM exam_boards WHERE name = 'LEGALLE CONCURSOS';")
        board_id = row["id"]
        await conn.close()

        print(f"Testing Question Generation for Legalle ID: {board_id}")
        q = await banca_dna_engine.generate_and_validate_question(
            session=session,
            board_id=board_id,
            discipline="Direito Administrativo",
            topic="Princípios da Administração Pública e Atos Administrativos",
            difficulty_level=3,
            role_context="Contador / Assistente Legislativo",
        )

        print("\n--- QUESTÃO INÉDITA GERADA ---")
        print("ID:", q.id)
        print("Enunciado:", q.statement[:120], "...")
        print("Alternativas:")
        for opt in q.options:
            print(f"  ({opt.get('key')}) {opt.get('text')}")
        print("Gabarito Oficial:", q.correct_option)
        print("Fidelidade Geral (BancaFidelityScore):", q.fidelity_score, "%")
        print("Dimensões de Fidelidade:", q.fidelity_dimensions)
        print("Validação Pipeline:", q.validation_pipeline_result)

if __name__ == "__main__":
    asyncio.run(main())
