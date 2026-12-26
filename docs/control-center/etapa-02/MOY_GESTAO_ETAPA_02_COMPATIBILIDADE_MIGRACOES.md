# MOY_GESTAO_ETAPA_02_COMPATIBILIDADE_MIGRACOES.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 02 — Auditoria de Compatibilidade entre Migrações Alembic (Seção 5)  
**Data:** 2026-12-25 (America/Recife)

---

## 1. Achado Comprovado no Ambiente (`misscat`)

Inspeção direta de `backend/alembic/versions/` em todos os 10 worktrees de `/home/olyvyus/moy/staging/src-*`:

| Worktree / Frente | Arquivo | `revision` | `down_revision` | Tabelas Criadas |
|---|---|---|---|---|
| `src-etapa5-rc` (Etapa 5-A) | `015_system_ingested_document_ownership.py` | `"015"` | `"014"` | Altera `documents.user_id` nullable |
| `src-control-center` (Etapa 01/01-A) | `016_moy_control_center_foundation.py` | **`"016"`** | `"015"` | `admin_sessions`, `admin_role_assignments`, `maintenance_scopes`, `maintenance_history` |
| `src-intelligence-engine` (IE-01-A) | `016_moy_intelligence_engine.py` | **`"016"`** | `"015"` | Tabelas do Intelligence Engine (distintas das do Control Center) |

### Diagnóstico Técnico
- **EXISTE CONFLITO REAL DE IDENTIFICADOR ALEMBIC (`revision = "016"`):** ambas as branches (`feat/moy-control-center-etapa01-fundacao` e `feat/moy-intelligence-engine-hack-de-banca`) ramificaram de `015` e declararam o mesmo literal `revision = "016"`.
- **Não há conflito de nomes de tabelas nem de chaves estrangeiras** entre as duas migrações (apenas colisão de `revision_id` e divergência de heads).
- Se ambas forem mergeadas na `main` sem consolidação, `alembic upgrade head` falhará com erro de `revision` duplicada (`"016"`).

## 2. Estratégia Segura de Consolidação (Sem Downgrade e Sem Alterar Histórico Já Aplicado)

1. **Na Etapa 02 (branch `feat/moy-control-center-etapa02-gestao-essencial`):**
   - **NÃO alterar** `016_moy_control_center_foundation.py` (já commitada na Etapa 01-A e PR #5).
   - Criar a migração da Etapa 02 com **revision ID semanticamente único e à prova de colisão entre frentes**:
     - Arquivo: `017_moy_control_center_etapa02_essential.py`
     - `revision = "017_cc_etapa02"`
     - `down_revision = "016"`
2. **No momento do Merge Consolidado na `main` (quando autorizado pelo proprietário):**
   - Renomear o `revision` de uma das duas `016` (ex.: `016_ie_engine` na branch de Intelligence Engine ou `016_cc_foundation` na branch de Control Center, ajustando o `down_revision` de `017_cc_etapa02`) e gerar uma migração de merge `alembic merge heads -m "merge control_center and intelligence_engine heads"`.
   - Em ambientes onde `"016"` já estiver gravada em `alembic_version`, atualizar com `alembic stamp` controlado após conferência de schema.
   - **Nunca executar `downgrade` em produção.**
