import asyncio
import json
import os
import asyncpg

async def populate_local_documents():
    conn = await asyncpg.connect(
        database="concurso_db",
        user="concurso_user",
        password="concurso_dev_password_secret",
        host="concurso-postgres",
        port=5432
    )

    row = await conn.fetchrow("SELECT id FROM exam_boards WHERE name = 'LEGALLE CONCURSOS';")
    if not row:
        print("Board LEGALLE not found")
        await conn.close()
        return
    board_id = row["id"]

    inventory_path = "/app/scripts/local_inventory.json"
    if not os.path.exists(inventory_path):
        print("Inventory not found at", inventory_path)
        await conn.close()
        return

    with open(inventory_path, "r", encoding="utf-8-sig") as f:
        data = json.load(f)

    samples = data.get("SampleSelected", [])
    print(f"Loaded {len(samples)} samples from inventory. Ingesting into official_documents...")

    inserted = 0
    for s in samples:
        file_hash = s.get("HashSHA256")
        file_name = s.get("FileName")
        file_path = s.get("FullName")
        file_size = s.get("Size", 0)
        subtype = s.get("DocumentSubtype", "Caderno de Prova")

        doc_type = "prova"
        if "Gabarito" in subtype:
            doc_type = "gabarito_preliminar"
        elif "Convocacao" in subtype:
            doc_type = "anexo"
        elif "Notas" in subtype:
            doc_type = "retificacao"

        res = await conn.execute("""
            INSERT INTO official_documents (
                id, board_id, origin_mode, title, document_type, file_path, file_hash_sha256,
                file_size_bytes, version, processing_status, metadata_json, created_at, updated_at
            ) VALUES (
                gen_random_uuid(), $1, 'local_historical', $2, $3, $4, $5, $6, 1, 'processed', $7::jsonb, now(), now()
            ) ON CONFLICT (file_hash_sha256) DO NOTHING;
        """, board_id, file_name, doc_type, file_path, file_hash, file_size, json.dumps({"subtipo_inventario": subtype, "diretorio": s.get("Directory")}))

        if "INSERT 0 1" in res:
            inserted += 1

    print(f"Successfully inserted {inserted} official documents into database.")

    total = await conn.fetchval("SELECT count(*) FROM official_documents;")
    print("Total documents in official_documents:", total)
    await conn.close()

if __name__ == "__main__":
    asyncio.run(populate_local_documents())
