# Infraestrutura, Coexistência e Isolamento Docker

## 1. Diretriz Mandatória de Não-Interferência

Existe um serviço de produção em execução no servidor (aplicação da loja utilizando Ollama com modelo Qwen). Este serviço possui prioridade operacional absoluta.

### Regras Estritas de Operação:
1. **Zero Impacto**: Nenhum comando global (`docker system prune`, `docker volume prune`, `killall`) poderá ser executado sob hipótese alguma.
2. **Nomes e Prefixos**: Todos os containers, volumes, redes e serviços da plataforma de concursos devem obrigatoriamente utilizar o prefixo `concurso-`.
3. **Rede Bridge Privada Dedicada**: Criação da rede `concurso-network` com `driver: bridge`. Os containers do projeto de concursos comunicar-se-ão apenas entre si nesta rede.
4. **Sem Exposição Desnecessária de Portas**: Portas como 5432 (Postgres), 6379 (Redis), 6333/6334 (Qdrant), 11434 (Ollama) e 8005 (MCP) NÃO serão publicadas na interface de rede pública do host (`0.0.0.0`), apenas acessíveis internamente na rede Docker `concurso-network`.
5. **Proxy Reverso Traefik**: Apenas as portas HTTP do frontend e da API do backend serão roteadas pelo Traefik via labels de container bem definidas e isoladas.

## 2. Diagnóstico de Recursos do Host e Riscos de Concorrência

Conforme diagnóstico preliminar dos recursos locais:
- **CPU**: 16 vCPUs (x86_64).
- **RAM**: ~11.0 GiB total, com ~1.6 GiB livre/disponível no momento da inspeção (swap 4.0 GiB com 1.7 GiB em uso).
- **GPU**: Nenhuma GPU NVIDIA dedicada detectada via `nvidia-smi` no ambiente de sandbox/host.
- **Armazenamento**: ~80 GB disponíveis na partição `/media/olyvyus/BKP/OLIVIO IA`.

### Análise de Riscos de Coexistência de LLMs:
1. **Saturação de Memória RAM (OOM Killer)**:
   - Dois modelos LLM rodando simultaneamente em CPU sem swap rápido podem acionar o Linux Out-Of-Memory Killer (`oom-killer`), o que colocaria em risco o container da loja.
   - **Mitigação**: O container `concurso-ollama` deve possuir limites estritos no Docker Compose (`deploy.resources.limits.memory: 4G` e `OLLAMA_MAX_LOADED_MODELS=1`, `OLLAMA_KEEP_ALIVE=5m`).
2. **Concorrência de CPU / Starvation**:
   - Inferência em CPU (llama.cpp / Ollama) consome 100% de threads alocadas se não limitada.
   - **Mitigação**: Limitar `concurso-ollama` a `cpus: '6.0'` e `OLLAMA_NUM_PARALLEL=2`, garantindo 10 threads livres prioritárias para o sistema operacional e a aplicação da loja.
3. **Conflito de Porta 11434**:
   - O Ollama existente provavelmente escuta na porta 11434 do host ou em sua rede interna.
   - O `concurso-ollama` não irá mapear `11434:11434` no host. Internamente na rede `concurso-network`, ele responderá no DNS `concurso-ollama:11434`.

## 3. Topologia de Containers do Projeto

| Serviço | Nome do Container | Imagem Base | Limite de RAM | Limite de CPU |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | `concurso-frontend` | `node:20-alpine` | 1.0 GB | 1.5 |
| **Backend API** | `concurso-backend` | `python:3.11-slim` | 1.5 GB | 2.0 |
| **Worker Celery/ARQ** | `concurso-worker` | `python:3.11-slim` | 2.0 GB | 3.0 |
| **PostgreSQL** | `concurso-postgres` | `postgres:16-alpine` | 1.0 GB | 1.0 |
| **Redis** | `concurso-redis` | `redis:7-alpine` | 512 MB | 0.5 |
| **Qdrant** | `concurso-qdrant` | `qdrant/qdrant:v1.9` | 1.5 GB | 1.5 |
| **Ollama Dedicado** | `concurso-ollama` | `ollama/ollama:latest` | 4.0 GB | 6.0 |
| **MCP Server** | `concurso-mcp` | `python:3.11-slim` | 512 MB | 1.0 |
