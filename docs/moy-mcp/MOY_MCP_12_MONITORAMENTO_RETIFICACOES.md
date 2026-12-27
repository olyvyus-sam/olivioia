# MOY_MCP_12 — Monitoramento Inteligente de Retificações

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider`  
**Data da Homologação:** 2026-12-27 (America/Recife)  

---

## 1. Diferenciação Estrita de Alterações por Hash (`provenance.py`)

O detector `detect_opportunity_diff` diferencia rigorosamente:
- **`ALTERACAO_RESUMO_PCI`:** mudança exclusiva no resumo de cargos/texto da PCI — **não** é declarada retificação oficial.
- **`ALTERACAO_METADADOS`:** alteração de título, vagas ou remuneração na PCI.
- **`NOVA_PUBLICACAO_REFERENCIA`:** nova URL de notícia ou referência publicada.
- **`INDICACAO_PRORROGACAO_NAO_VALIDADA` / `INDICACAO_MUDANCA_DATA_NAO_VALIDADA`:** indício de mudança de cronograma na PCI — aguarda comprovação documental oficial.
- **`RETIFICACAO_OFICIAL_COMPROVADA`:** reservada exclusivamente à comprovação documental oficial com hash SHA-256.

## 2. Trava Pedagógica Obrigatória (Homologada em PG16)

- Todo evento detectado automaticamente pela PCI grava `official_rectification_proven=False`, `validation_status="UNVALIDATED_DISCOVERY"` e `auto_applied_to_schedule=False`.
- Comprovado em teste unitário (`test_rectification_diff_never_auto_applies_to_schedule`) e em execução E2E real no concurso **UFCA (`298553`)** no PostgreSQL 16 (`moy_mcp_homolog_isolated`).
