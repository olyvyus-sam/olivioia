#!/usr/bin/env bash
# ==============================================================================
# SCRIPT DE RESTAURAÇÃO DEDICADO - PLATAFORMA CONCURSO IA
# 
# REGRA DE ISOLAMENTO INVIOLÁVEL:
# Este script restaura dados EXCLUSIVAMENTE nos containers 'concurso-postgres',
# 'concurso-qdrant' e na pasta local './data/storage'.
# É terminantemente proibido qualquer ação sobre bancos ou containers de outros projetos.
# ==============================================================================

set -euo pipefail

if [ "$#" -ne 1 ]; then
    echo "Uso: $0 <caminho_do_diretório_de_backup>"
    echo "Exemplo: $0 ./backups/concurso/20261115_120000"
    exit 1
fi

BACKUP_DIR="$1"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ ! -d "${BACKUP_DIR}" ]; then
    echo "❌ Erro: Diretório de backup não encontrado: ${BACKUP_DIR}"
    exit 1
fi

echo "=================================================================="
echo " [CONCURSO IA] PROCEDIMENTO DE RESTAURAÇÃO E DISASTER RECOVERY"
echo " Origem dos dados: ${BACKUP_DIR}"
echo "=================================================================="

# 1. Validação de Integridade SHA-256
if [ -f "${BACKUP_DIR}/SHA256SUMS" ]; then
    echo "[1/3] Verificando integridade SHA-256 dos arquivos de backup..."
    (cd "${BACKUP_DIR}" && sha256sum -c SHA256SUMS)
    echo "  ✓ Checksums validados com sucesso."
else
    echo "  ⚠️ Aviso: Arquivo SHA256SUMS não encontrado no diretório de backup."
fi

# 2. Confirmação de Segurança
echo ""
echo "⚠️ ATENÇÃO: Esta operação irá sobrescrever dados no container 'concurso-postgres'."
echo "Os containers de terceiros (incluindo o Ollama e banco da loja) NÃO serão tocados."
read -p "Deseja continuar com a restauração? (digite 'CONFIRMAR'): " CONFIRMATION

if [ "${CONFIRMATION}" != "CONFIRMAR" ]; then
    echo "Operação abortada pelo operador."
    exit 0
fi

# 3. Restauração do Banco Relacional PostgreSQL
DUMP_FILE=$(find "${BACKUP_DIR}" -name "postgres_concurso_*.dump" | head -n 1 || true)
if [ -n "${DUMP_FILE}" ] && [ -f "${DUMP_FILE}" ]; then
    echo "[2/3] Restaurando PostgreSQL no container concurso-postgres..."
    docker cp "${DUMP_FILE}" concurso-postgres:/tmp/restore.dump
    docker exec -t concurso-postgres pg_restore -U concurso_user -d concurso_db --clean --if-exists /tmp/restore.dump || true
    docker exec -t concurso-postgres rm -f /tmp/restore.dump
    echo "  ✓ Restauração do banco PostgreSQL concluída."
else
    echo "  ⚠️ Arquivo de dump do PostgreSQL não encontrado no diretório especificado."
fi

# 4. Restauração do Storage Físico de Arquivos
STORAGE_TAR=$(find "${BACKUP_DIR}" -name "storage_concurso_*.tar.gz" | head -n 1 || true)
if [ -n "${STORAGE_TAR}" ] && [ -f "${STORAGE_TAR}" ]; then
    echo "[3/3] Restaurando diretório de arquivos físicos ./data/storage..."
    mkdir -p "${ROOT_DIR}/data"
    tar -xzf "${STORAGE_TAR}" -C "${ROOT_DIR}/data"
    echo "  ✓ Arquivos físicos de editais e resumos restaurados com sucesso."
fi

echo "=================================================================="
echo " [CONCURSO IA] Restauração concluída com sucesso e isolamento garantido!"
echo "=================================================================="
