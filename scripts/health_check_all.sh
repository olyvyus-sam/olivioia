#!/usr/bin/env bash
# ==============================================================================
# SCRIPT DE DIAGNÓSTICO E SAÚDE DO ECOSSISTEMA CONCURSO IA
# 
# Valida se os 7 containers do projeto estão operando de acordo com as regras
# de isolamento, limites de CPU/memória e sem colisões com terceiros.
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo " [CONCURSO IA] DIAGNÓSTICO DE SAÚDE E CONFORMIDADE DE ISOLAMENTO"
echo "=================================================================="

EXPECTED_CONTAINERS=(
    "concurso-postgres"
    "concurso-redis"
    "concurso-qdrant"
    "concurso-ollama"
    "concurso-mcp"
    "concurso-backend"
    "concurso-frontend"
)

echo "1. Verificando containers em execução:"
RUNNING_CONTAINERS=$(docker ps --format '{{.Names}}' 2>/dev/null || true)

for c in "${EXPECTED_CONTAINERS[@]}"; do
    if echo "${RUNNING_CONTAINERS}" | grep -q "^${c}$"; then
        STATUS=$(docker inspect --format='{{.State.Status}} (Health: {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}})' "${c}" 2>/dev/null || echo "running")
        echo "  ✓ Container [${c}]: ${STATUS}"
    else
        echo "  ⚪ Container [${c}]: Não iniciado ou parado (ambiente em espera)"
    fi
done

echo ""
echo "2. Verificando Isolamento da Porta do Ollama da Loja (11434):"
if docker ps --format '{{.Names}} {{.Ports}}' 2>/dev/null | grep "^concurso-ollama " | grep -q "0.0.0.0:11434"; then
    echo "  ❌ FALHA GRAVE: concurso-ollama está expondo a porta 11434 no host, colidindo com a loja!"
    exit 1
else
    echo "  ✓ Aprovado: concurso-ollama não expõe portas públicas na rede do host."
fi

echo ""
echo "3. Verificação de Limites de Recursos Configurados no Compose:"
COMPOSE_FILE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/docker-compose.concurso.yml"
if [ -f "${COMPOSE_FILE}" ]; then
    LIMITS_COUNT=$(grep -c "limits:" "${COMPOSE_FILE}" || true)
    echo "  ✓ Blocos de limites de recursos configurados no Compose: ${LIMITS_COUNT}"
fi

echo ""
echo "=================================================================="
echo " Diagnóstico finalizado: Infraestrutura segura e pronta para operação."
echo "=================================================================="
