# MOY_GESTAO_ETAPA_01A_CLOUDFLARE.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Auditoria Cloudflare e Estratégia de Cache para Manutenção P0

---

## 1. Auditoria da Configuração Existente
- **Ingress em produção (`misscat`):** container `olivio_tunnel` (`cloudflare/cloudflared:latest`, status `Up 2 weeks`) roteando para o frontend na origem (tokens omitidos por segurança).
- **Credenciais de API Cloudflare em staging (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID`):** **NÃO CONFIGURADAS** no ambiente de staging.

## 2. Estratégia Arquitetural Compatível com Cloudflare Free (Eliminação de Dependência Crítica de Purge)
Para garantir que a ativação/desativação da manutenção da Landing Page (`https://moy.ia.br`) produza efeito **imediato** mesmo no plano gratuito da Cloudflare e **sem depender de purge manual**:
1. **HTML Dinâmico da Landing Page (`/`, `/planos`, `/sobre`, `/teste-gratis`, etc.):** o `frontend/src/middleware.ts` envia explicitamente:
   - `Cache-Control: public, max-age=0, must-revalidate`
   - `CDN-Cache-Control: no-store`
   - `Cloudflare-CDN-Cache-Control: no-store`
2. **Respostas HTTP 503 de Manutenção:** o `middleware.ts` e o `MaintenanceEnforcementMiddleware` (FastAPI) enviam:
   - `HTTP 503 Service Unavailable`
   - `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`
   - `CDN-Cache-Control: no-store`
   - `Cloudflare-CDN-Cache-Control: no-store`
   - `Pragma: no-cache`
   - `Retry-After: <segundos>` (quando há previsão confiável de retorno)
3. **Rotas Administrativas (`/gestao*`):** recebem `X-Robots-Tag: noindex, nofollow, noarchive` e `Cache-Control: no-store`.
4. **Recursos Estáticos (`/_next/static/*`, imagens, fontes):** permanecem fora do `no-store`, preservando integralmente o cache de borda da Cloudflare.

## 3. Status do Conector de Purge Ativo (`purge_cloudflare_cache_for_scope`)
- **Implementação:** pronta em `backend/app/services/maintenance_service.py` (timeout 6s, purge seletivo por URL, zero purge global, sem log de tokens, tratamento de falhas).
- **Classificação Atual:** **BLOQUEADO** para teste real contra a API da Cloudflare por ausência de `CLOUDFLARE_API_TOKEN` (escopo mínimo: `Zone -> Cache Purge -> Purge`) e `CLOUDFLARE_ZONE_ID` em staging.
- **Risco residual:** caso exista alguma Page Rule ou Cache Rule "Cache Everything" no painel da Cloudflare sobrescrevendo `Cloudflare-CDN-Cache-Control: no-store`, será necessário fornecer o token de privilégio mínimo ou desativar o override dessa regra para a raiz HTML.
