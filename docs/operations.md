# Manual de Operações, Hardening e Observabilidade

Este guia reúne as boas práticas operacionais, controles de segurança e rotinas de monitoramento para a **Plataforma Concurso IA**, garantindo que o servidor hospedeiro permaneça estável e que a aplicação existente da loja nunca sofra degradação de performance.

---

## 1. Diretriz Inviolável de Coexistência de Recursos

No diagnóstico inicial de infraestrutura, identificamos:
* **vCPUs:** 16 núcleos.
* **Memória RAM:** ~11.6 GiB total, com ~1.6 GiB livre e ~1.7 GiB de swap em uso.
* **GPU:** Sem GPU dedicada NVIDIA detectada (inferência em CPU).
* **Armazenamento:** ~80 GB livres no ponto de montagem `/media/olyvyus/BKP/OLIVIO IA`.

### Política de Prioridade da Loja:
O container da loja em produção tem prioridade irrestrita. Para assegurar que o concurso não dispute recursos essenciais com o modelo Qwen da loja:
1. **Descarga Automática de Memória:** O container `concurso-ollama` foi configurado com `OLLAMA_KEEP_ALIVE=5m`. Após 5 minutos sem receber requisições de estudantes, o modelo local é descarregado da memória RAM, liberando os 4 GB para o sistema operacional.
2. **Concorrência Limitada:** `OLLAMA_NUM_PARALLEL=2` e `OLLAMA_MAX_LOADED_MODELS=1`.
3. **Limite Rígido de Memória (Hard Limit):** Todos os containers do concurso possuem tetos definidos no `docker-compose.concurso.yml`. Se qualquer container exceder seu teto, apenas ele sofrerá throttle ou restart, sem impactar containers de terceiros.

---

## 2. Tabela de Limites de Recursos

| Serviço | Container | CPU Limit | RAM Limit | Justificativa |
|---|---|---|---|---|
| PostgreSQL | `concurso-postgres` | 1.0 vCPU | 1024 MB | Transações ACID, índices e conexões assíncronas |
| Redis Cache | `concurso-redis` | 0.5 vCPU | 512 MB | Filas Celery/Redis e rate limiting |
| Qdrant Vector DB | `concurso-qdrant` | 1.5 vCPU | 1536 MB | Busca híbrida e cosine distance vetorial |
| Ollama Concurso | `concurso-ollama` | 6.0 vCPUs | 4096 MB | Inferência local CPU com modelo Qwen 2.5 7B Q4 |
| MCP Server | `concurso-mcp` | 1.0 vCPU | 512 MB | Invocação de ferramentas tipadas JSON-RPC 2.0 |
| Backend API | `concurso-backend` | 2.0 vCPUs | 1536 MB | FastAPI assíncrono e orquestração de agentes |
| Frontend Web | `concurso-frontend` | 1.5 vCPU | 1024 MB | Next.js 14 App Router SSR |
| **Total Máximo** | -- | **Max 13.5 / 16 vCPUs** | **Max 10.2 GB (pico)** | **Protege o host contra OOM Killer** |

---

## 3. Comandos Úteis de Monitoramento Somente-Leitura

### Monitorar o consumo de recursos em tempo real (apenas do concurso):
```bash
docker stats --no-stream $(docker ps --filter "name=concurso-" --format "{{.Names}}")
```

### Inspecionar os logs de auditoria do servidor MCP:
```bash
docker logs -f --tail 100 concurso-mcp
```

### Inspecionar logs da API Backend:
```bash
docker logs -f --tail 100 concurso-backend
```

### Executar a rotina rápida de verificação de saúde:
```bash
./scripts/health_check_all.sh
```

---

## 4. Hardening de Segurança

1. **Nenhuma Porta de Banco Exposta:** Os containers `concurso-postgres`, `concurso-redis`, `concurso-qdrant`, `concurso-ollama` e `concurso-mcp` **NÃO possuem mapeamento de portas para o host (`ports:`)**. Toda a comunicação ocorre estritamente dentro da bridge virtual privada `concurso-network`.
2. **Defesa Contra Prompt Injection:** O motor RAG encapsula todos os materiais recuperados sob tags delimitadoras estruturadas `<contexto_documento>`, orientando o modelo a ignorar instruções maliciosas embutidas em PDFs enviados por usuários.
3. **Criptografia e Senhas:** Senhas criptografadas com `bcrypt`, tokens JWT assinados com chave simétrica HMAC-SHA256 de 256 bits (`SECRET_KEY`).
4. **Isolamento de Volumes:** Todos os dados persistentes residem em volumes nomeados exclusivos (`concurso_postgres_data`, `concurso_redis_data`, `concurso_qdrant_data`, `concurso_ollama_data`).
