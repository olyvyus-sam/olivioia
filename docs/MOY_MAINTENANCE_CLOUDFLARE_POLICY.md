# MOY — Política de Cache e Integração Cloudflare (`MOY-MAINTENANCE-01`)

**Zona:** `moy.ia.br`  
**Túnel Ativo:** `olivio_tunnel` (`cloudflare/cloudflared:latest` — preservado integralmente sem reinicialização)

---

## 1. Diferenciação Arquitetural

| Camada | Papel | Estado Validado |
|---|---|---|
| **Cloudflare Tunnel / `cloudflared`** | Transporte seguro edge ↔ `misscat` (`olivio_tunnel`) | **Operacional** (ativo desde `2026-12-06`, intacto) |
| **Cloudflare CDN / Cache Externo** | Entrega de conteúdo estático vs. bypass dinâmico | **Validado** (`CF-Cache-Status: DYNAMIC` em `/`) |
| **Cabeçalhos de Origem (Next.js + Nginx)** | `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`, `CDN-Cache-Control: no-store`, `Cloudflare-CDN-Cache-Control: no-store` | **Ativos** em `/`, `/manutencao`, `/gestao*` e `/api/*` |
| **Cloudflare Purge API (Opcional)** | Invalidação seletiva por URL via API v4 | **Opcional (não configurado)** — **não exigido** para funcionamento do modo de manutenção |

---

## 2. Política de Cache Aplicada

1. **Páginas dinâmicas controladas por manutenção (`/` e `/manutencao`):**
   - `export const dynamic = "force-dynamic"` no Next.js (elimina `x-nextjs-cache: HIT` e `s-maxage=31536000`).
   - Middleware aplica `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`, `CDN-Cache-Control: no-store`, `Cloudflare-CDN-Cache-Control: no-store`, `Pragma: no-cache`.
   - Em manutenção ativa: `HTTP 503` + `Retry-After` coerente com `estimated_return_at`.
2. **Assets estáticos (`/_next/static/*`, fontes, imagens, ícones):**
   - **Cache preservado integralmente** (o matcher do middleware ignora `_next/static`, `_next/image`, `favicon.ico` e arquivos estáticos).
3. **Painel administrativo (`/gestao*`) e APIs (`/api/*`):**
   - `Cache-Control: private, no-store, max-age=0, must-revalidate` + `X-Robots-Tag: noindex, nofollow`.

---

## 3. Integração Opcional de Purge Seletivo (Caso Desejada no Futuro)

O sistema **já funciona 100% sem a API da Cloudflare**, pois `https://moy.ia.br/` é entregue com `CF-Cache-Status: DYNAMIC` e `Cache-Control: no-store`.

Caso o proprietário deseje habilitar adicionalmente o purge seletivo por URL no futuro:
- **Variáveis exatas reconhecidas por `backend/app/services/maintenance_service.py`:**
  - `CLOUDFLARE_API_TOKEN` — Token com privilégio mínimo (`Zone.Cache Purge` restrito exclusivamente à zona `moy.ia.br`; **nunca** usar Global API Key).
  - `CLOUDFLARE_ZONE_ID` — ID da zona `moy.ia.br`.
- **Arquivo de configuração em produção:** `/home/olyvyus/moy/prod/moy_prod.env` (permissão `600`, nunca versionado no Git).
- **Nenhuma regra adicional no painel Cloudflare é obrigatória** enquanto `CF-Cache-Status` permanecer `DYNAMIC`. Caso alguma Cache Rule futura passe a fazer cache de HTML em `moy.ia.br/*`, adicione uma regra de **Bypass Cache** para `URI Path equals "/"` e `URI Path starts with "/manutencao"` mantendo o cache de `/_next/static/*`.
