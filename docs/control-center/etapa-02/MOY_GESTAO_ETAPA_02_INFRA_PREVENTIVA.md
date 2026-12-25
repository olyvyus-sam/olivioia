# MOY_GESTAO_ETAPA_02_INFRA_PREVENTIVA.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 02 — Auditoria Preventiva da Infraestrutura (`misscat`) (Seção 6)  
**Data:** 2026-12-25 (America/Recife)

---

## 1. Diagnóstico Real de Memória, Swap e Disco (Somente-Leitura)

- **PSI de Memória (`/proc/pressure/memory`):** `some avg10=0.00 avg60=0.00 avg300=0.00` | `full avg10=0.00` — **zero contenção ativa de memória**.
- **Atividade de Swap (`vmstat 1 2`):** `si=0`, `so=0` — **zero thrashing**. Os `4.0 GiB` de swap correspondem a páginas frias/inativas antigas enquanto o kernel mantém `10.3 GiB` de page cache e `1.1 GiB` livres. **Nenhuma execução de `swapoff` necessária nem recomendada.**
- **Ocupação de Disco (`/` = 85%, 34 GiB livres) via `docker system df`:**
  - **Build Cache Docker:** `34.39 GB` (`29.28 GB` reclaimable — 596 entradas).
  - **Imagens Docker:** `66.13 GB` (`19.87 GB` reclaimable — 133 imagens inativas de 172 totais).
  - **Volumes Locais:** `16.7 GB` (`2.75 GB` reclaimable — 55 volumes inativos).
  - **Containers:** `8.07 GB` (`459.4 MB` reclaimable).
  - **Total seguramente recuperável mediante autorização futura:** **~51.9 GB** (sem tocar em volumes ativos ou backups).

## 2. Teste de Restauração de Backup (Drill em Banco Descartável)
- **Alvo:** banco descartável `moy_restore_drill` dentro de `olivio-test-pg` (produção `concurso-postgres` 100% intocada).
- **Resultado:** `pg_dump --schema-only` + restauração completa em `moy_restore_drill` → **`RESTORE_DRILL_OK tables_restored=81`**, seguido de `DROP DATABASE moy_restore_drill`.

## 3. Plano Seguro de Backups Automáticos (Aguardando Autorização para Produção)
- Agendar `pg_dump --format=custom --compress=6` diário às 03:15 (`America/Recife`) em `/home/olyvyus/moy/backups/pg/` com retenção de 14 dias diários + 4 semanais e verificação semanal automática de restauração em `olivio-test-pg`.
- **Nenhuma alteração foi feita no `crontab` ou em `concurso-postgres` nesta etapa.**
