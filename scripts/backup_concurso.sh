#!/usr/bin/env bash
# ==============================================================================
# SCRIPT DE BACKUP DEDICADO - PLATAFORMA CONCURSO IA
# 
# REGRA DE ISOLAMENTO INVIOLÁVEL:
# Este script opera EXCLUSIVAMENTE nos containers e volumes com prefixo 'concurso-'.
# É terminantemente proibido acessar, listar ou interagir com containers ou
# volumes da aplicação existente da loja ou de outros serviços do host.
# ==============================================================================

set -euo pipefail

BACKUP_ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DEST_DIR="${BACKUP_ROOT_DIR}/backups/concurso"
TIMESTAMP="$(date +'%Y%m%d_%H%M%S')"
BACKUP_SUBDIR="${BACKUP_DEST_DIR}/${TIMESTAMP}"

echo "=================================================================="
echo " [CONCURSO IA] Iniciando rotina de backup isolada: ${TIMESTAMP}"
echo "=================================================================="

mkdir -p "${BACKUP_SUBDIR}"

# 1. Backup do Banco de Dados Relacional (PostgreSQL - concurso-postgres)
echo "[1/3] Executando pg_dump no container concurso-postgres..."
if docker ps --format '{{.Names}}' | grep -q "^concurso-postgres$"; then
    docker exec -t concurso-postgres pg_dump -U concurso_user -d concurso_db --format=custom --compress=9 > "${BACKUP_SUBDIR}/postgres_concurso_${TIMESTAMP}.dump"
    echo "  ✓ Dump do PostgreSQL gerado com sucesso: postgres_concurso_${TIMESTAMP}.dump"
else
    echo "  ⚠️ Container concurso-postgres não está em execução. Pulando pg_dump (modo offline/estático)."
fi

# 2. Snapshot do Banco Vetorial Qdrant (concurso-qdrant)
echo "[2/3] Solicitando snapshot da collection no concurso-qdrant..."
if docker ps --format '{{.Names}}' | grep -q "^concurso-qdrant$"; then
    docker exec -t concurso-qdrant curl -s -X POST "http://localhost:6333/collections/concurso_knowledge_v1/snapshots" > "${BACKUP_SUBDIR}/qdrant_snapshot_result_${TIMESTAMP}.json" || true
    echo "  ✓ Snapshot do Qdrant solicitado com sucesso."
else
    echo "  ⚠️ Container concurso-qdrant não está em execução. Pulando snapshot vetorial."
fi

# 3. Backup dos Arquivos Físicos e Documentos Ingeridos (./data/storage)
echo "[3/3] Compactando diretório local de armazenamento de documentos..."
STORAGE_PATH="${BACKUP_ROOT_DIR}/data/storage"
if [ -d "${STORAGE_PATH}" ]; then
    tar -czf "${BACKUP_SUBDIR}/storage_concurso_${TIMESTAMP}.tar.gz" -C "${BACKUP_ROOT_DIR}/data" storage
    echo "  ✓ Arquivos de storage compactados em: storage_concurso_${TIMESTAMP}.tar.gz"
else
    mkdir -p "${STORAGE_PATH}"
    echo "  ✓ Diretório de storage inicializado."
fi

# 4. Geração de Manifesto e Checksums SHA-256
echo "Gerando manifesto SHA-256 para integridade dos artefatos..."
cd "${BACKUP_SUBDIR}"
sha256sum * > SHA256SUMS 2>/dev/null || true

# 5. Política de Retenção (Manter últimos 7 dias de backups apenas da pasta concurso)
echo "Aplicando política de retenção (expurgando backups com mais de 7 dias)..."
find "${BACKUP_DEST_DIR}" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} + 2>/dev/null || true

echo "=================================================================="
echo " [CONCURSO IA] Backup concluído com êxito em: ${BACKUP_SUBDIR}"
echo "=================================================================="
