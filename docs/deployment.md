# Plano de Publicação, Domínios e Configuração do Traefik (FASE 9)

Este documento apresenta a análise de impacto, arquitetura de publicação e o procedimento operacional para disponibilizar a **Plataforma Concurso IA** em produção, em conformidade com as restrições estritas de isolamento da loja existente.

---

## 1. Análise de Domínios e Impacto Operacional

### Estrutura de Domínios Proposta:
* **Aplicação Frontend:** `https://olivio.com.br`
* **API Backend:** `https://api.olivio.com.br`

### Análise de Colisão Prévia:
Se o domínio raiz `olivio.com.br` já estiver alocado para hospedar o e-commerce ou vitrine da loja:
* **Alternativa de Contingência (Sem Impacto):**
  * Frontend: `https://estudos.olivio.com.br`
  * Backend API: `https://api-estudos.olivio.com.br`
* O arquivo `docker-compose.traefik.yml` já foi preparado com suporte a **ambos os pares de domínios** simultaneamente via `Host(...) || Host(...)`.

---

## 2. Isolamento de Serviços Internos

Em nenhuma hipótese os seguintes componentes serão expostos ao tráfego público ou à internet:
1. `concurso-postgres` (Porta 5432 interna) -> `traefik.enable=false`
2. `concurso-redis` (Porta 6379 interna) -> `traefik.enable=false`
3. `concurso-qdrant` (Porta 6333 interna) -> `traefik.enable=false`
4. `concurso-ollama` (Porta 11434 interna) -> `traefik.enable=false`
5. `concurso-mcp` (Porta 8080 interna) -> `traefik.enable=false`

Toda a troca de dados entre os agentes, LLM, banco vetorial e backend ocorre exclusivamente na rede privada em ponte `concurso-network`.

---

## 3. Roteamento Não-Invasivo via Labels do Traefik

O Traefik utiliza o *Docker Provider* dinâmico. Isso significa que:
* **Nenhum arquivo de configuração estática do Traefik precisa ser alterado.**
* **O Traefik da loja NÃO precisa ser reiniciado.**
* O Traefik escuta eventos do Docker (`docker.sock`) e detecta automaticamente os novos containers `concurso-frontend` e `concurso-backend` assim que eles sobem com as labels declarativas.

---

## 4. Passo a Passo de Implantação em Produção

### Etapa 1: Definir as variáveis de ambiente em `.env`
Copiar `.env.example` para `.env` e ajustar as credenciais de produção:
```bash
cp .env.example .env
# Configurar senhas fortes para CONCURSO_DB_PASSWORD e SECRET_KEY
```

### Etapa 2: Validar se a rede pública do Traefik existe
```bash
docker network ls | grep -E "traefik|public|web"
```
Se a rede existente tiver outro nome (ex: `web_gateway`), basta exportar:
```bash
export TRAEFIK_NETWORK=web_gateway
```

### Etapa 3: Subir a aplicação com o overlay do Traefik
```bash
cd "/media/olyvyus/BKP/OLIVIO IA"
docker compose -f docker-compose.concurso.yml -f docker-compose.traefik.yml up -d --build
```

### Etapa 4: Aplicar as migrações do banco de dados (Alembic)
```bash
docker exec -it concurso-backend alembic upgrade head
```

### Etapa 5: Download dos Modelos Locais no Ollama Dedicado
Executar no container exclusivo do concurso (sem afetar o Ollama da loja):
```bash
docker exec -it concurso-ollama ollama pull qwen2.5:7b-instruct-q4_K_M
docker exec -it concurso-ollama ollama pull bge-m3
```

---

## 5. Checklist de Verificação Pós-Implantação

1. Executar o script de diagnóstico de saúde:
   ```bash
   ./scripts/health_check_all.sh
   ```
2. Verificar se o Ollama da loja continua respondendo normalmente em sua porta original.
3. Testar a rota de health check da API:
   ```bash
   curl -I https://api.olivio.com.br/api/v1/health
   # Resposta esperada: HTTP/2 200 OK
   ```
4. Testar o acesso web do Frontend no navegador:
   `https://olivio.com.br` com certificado SSL/TLS válido e cadeado verde.

---

## 6. Procedimento de Rollback Imediato (< 30 segundos)

Se por qualquer motivo for detectada anomalia ou conflito de rota com a loja:

```bash
cd "/media/olyvyus/BKP/OLIVIO IA"
docker compose -f docker-compose.concurso.yml -f docker-compose.traefik.yml down
```

O comando acima remove imediatamente os roteadores e serviços do concurso do Traefik, sem afetar nenhum container, volume ou rede pertencente à aplicação da loja.
