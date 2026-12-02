# Manual de Backup, Restauração e Recuperação de Desastres (DR)

Este documento descreve os procedimentos operacionais padrão (POP) para o backup e restauração da **Plataforma Concurso IA**, em estrita conformidade com a **Regra de Ouro de Isolamento**.

---

## 1. Princípios de Isolamento e Segurança

1. **Escopo Estrito:** Os scripts de backup e restauração atuam **única e exclusivamente** sobre containers com o prefixo `concurso-` (`concurso-postgres`, `concurso-qdrant`, `concurso-ollama`, `concurso-mcp`, `concurso-backend`, `concurso-frontend`) e sobre o diretório de dados local `./data/storage`.
2. **Intocabilidade da Loja:** É proibido executar comandos em containers ou volumes da aplicação em produção da loja ou de outros serviços presentes no host.
3. **Imutabilidade e Verificação:** Todos os backups geram um arquivo de manifesto com hashes `SHA256SUMS` para garantir que os dados não foram corrompidos antes de qualquer tentativa de restauração.

---

## 2. Estrutura dos Arquivos de Backup

Os backups são armazenados localmente em:
```
backups/concurso/
└── YYYYMMDD_HHMMSS/
    ├── postgres_concurso_YYYYMMDD_HHMMSS.dump   # Dump relacional comprimido
    ├── qdrant_snapshot_result_YYYYMMDD_HHMMSS.json # Metadados do snapshot vetorial
    ├── storage_concurso_YYYYMMDD_HHMMSS.tar.gz   # Arquivos de editais e resumos
    └── SHA256SUMS                               # Checksums criptográficos
```

---

## 3. Execução do Backup Manual

Para disparar uma rotina de backup pontual:

```bash
cd "/media/olyvyus/BKP/OLIVIO IA"
./scripts/backup_concurso.sh
```

### O que o script executa:
1. `pg_dump` no container `concurso-postgres` em formato customizado de alta compressão (`--compress=9`).
2. Requisição de snapshot point-in-time para a collection `concurso_knowledge_v1` no container `concurso-qdrant`.
3. Compactação do diretório de arquivos físicos `./data/storage`.
4. Geração de checksums SHA-256.
5. Limpeza de backups com mais de 7 dias exclusivamente dentro de `backups/concurso/`.

---

## 4. Agendamento Automático via Cron

Recomenda-se agendar o backup para as 03h00 da madrugada:

```bash
crontab -e
```

Adicionar a seguinte linha:
```cron
0 3 * * * /media/olyvyus/BKP/OLIVIO\ IA/scripts/backup_concurso.sh >> /media/olyvyus/BKP/OLIVIO\ IA/backups/concurso/backup.log 2>&1
```

---

## 5. Procedimento de Restauração (Disaster Recovery)

Para restaurar um backup existente em caso de falha de hardware ou corrupção lógica:

```bash
cd "/media/olyvyus/BKP/OLIVIO IA"
./scripts/restore_concurso.sh ./backups/concurso/20261115_120000
```

### Etapas executadas pelo script:
1. Validação automática dos checksums `SHA256SUMS`.
2. Confirmação explícita do operador no terminal (digitação da palavra `CONFIRMAR`).
3. Cópia e execução do `pg_restore` com limpeza idempotente de tabelas (`--clean --if-exists`) no `concurso-postgres`.
4. Descompactação do storage físico em `./data/storage`.

---

## 6. Teste de Recuperação Periódico

A cada 30 dias, deve-se realizar um teste de restore em ambiente de homologação para validar a integridade dos backups e o tempo médio de recuperação (RTO - Recovery Time Objective < 10 minutos).
