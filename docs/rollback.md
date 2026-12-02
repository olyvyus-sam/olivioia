# Plano de Backup, Recuperação e Rollback

## 1. Rotinas de Backup

Todos os volumes de dados persistentes do projeto `concurso-*` possuem rotinas de backup isoladas:
1. **PostgreSQL**:
   - Backup lógico diário via `pg_dump` compactado (`pg_dump -U concurso_user -Fc concurso_db > backup_YYYYMMDD.dump`).
   - Retenção local de 7 dias e envio para storage secundário seguro.
2. **Qdrant Vector DB**:
   - Criação periódica de snapshots nativos das coleções via API (`POST /collections/{collection_name}/snapshots`).
3. **Storage de Documentos**:
   - Sincronização incremental da pasta `data/storage` preservando hashes imutáveis.

## 2. Procedimento de Rollback Imediato

Caso qualquer anormalidade de performance ou conflito com o Ollama da loja seja detectado:
1. **Desativação Limpa do Projeto de Concursos**:
   ```bash
   docker compose -p concurso down
   ```
   *Nota: O comando desativa apenas containers do projeto `concurso`, sem tocar em outros containers do servidor.*
2. **Preservação de Dados**:
   - Os volumes `concurso_postgres_data`, `concurso_qdrant_data` e `concurso_ollama_models` permanecem intactos.
3. **Verificação de Saúde do Ollama da Loja**:
   - Checagem imediata da integridade da aplicação da loja para confirmação de restabelecimento pleno.
