# MOY-RIP-002-C — integração PostgreSQL controlada

31/12/2026 · misscat · qa/moy-rip-002-c · código 07db883 · verificador 9dbb187

**Parecer técnico favorável à preparação da etapa D em staging.** A execução de
D não foi iniciada. A homologação formal das correções próprias requer revisão
independente conforme AGENTS.md 20. NO-GO comercial.

## Origem e custódia

- Repositório oficial https://github.com/olyvyus-sam/olivioia.git.
  Raiz persistente /home/olyvyus/moy/staging/rip002c-6a0e565, checkout work.
- Entrada qa/moy-rip-002-b em 6a0e56515c37e092fb4f4542d29559941bd2360e,
  árvore limpa, pai direto 1802daeefa57029d3a6da3790db6714cb41ed8a4. Sem outro
  processo identificado com diretório corrente no checkout de origem no início.
  Conferidos os manifestos A e B, o bundle incremental B e o Git. O objeto árvore
  solto da simulação de integração foi preservado. Criado input.bundle completo.
  O relatório B está no checkout irmão repo da operação anterior.
- 15 commits de 5f53ecb a 1802dae, 92 arquivos. Registro em start. A linha
  pública reconciliada 3b0d7bd não contém 022–025. Não aplicar 026 diretamente
  nela. O delta de 1802dae para 6a0e565 introduz RIP em simulados, resumos e
  flashcards, sem alterar pagamentos, autenticação ou rotas administrativas.
- A revisão comercial encontrou vinculação do aceite ao hash antes do cadastro,
  papel fixo de aluno, exigência de origens explícitas na MOY, validação de sessão
  e MFA em require_admin_permission e escopos distintos de escrita e reembolso.
  Cancelamento bloqueia a linha do usuário e reutiliza chave por titular.
  Os testes exercitaram planos, cotas, autenticação, MFA, CSRF, perfis, rejeição
  de webhook não autenticado, cancelamento idempotente e reembolso sintético.
  Nenhuma liquidação real foi tentada. Busca por padrões de segredos no delta
  comercial sem ocorrência conclusiva. Não é autorização de divulgação.
  Sem push, merge, deploy, dados reais, serviço pago ou alterações em /gestao.

## Migrações e contrato físico

31 revisões em linha, uma raiz, sem duplicidade ou dependência faltante. Head
única 027_contract_schema. Ver chain.txt e graph nas evidências. A sequência
021_b5_contracts_parity → 022_moy_mcp_gateway → 023_banca_question_user →
024_commercial_schema → 025_cancellation_requests → 026_simulated_exam_mode →
027_contract_schema foi executada em PostgreSQL 16. Revisões até 025 intactas.

A 021 usa create_all e não provisiona as sete tabelas SQL de contratos. Em
instalação fria cinco perfis recebiam HTTP 500 ao consultar o resumo executivo.
A nova 027 congela a DDL necessária, inclusive índices, sem inserir ou ativar
contratos. Downgrade preserva as tabelas já consumidas pela aplicação anterior.
O serviço continua responsável pela sequência anual sob demanda.

A 026 ainda candidata descartava o modo adaptativo ao voltar para 025. O commit
a85461a preserva os identificadores de revisão, valida o tipo e default e renomeia
mode para rip026_preserved_mode durante o retorno. A coluna continua NOT NULL
com default standard. No upgrade volta ao nome original. Não usar o script antigo
de downgrade nem remover a coluna reservada. Uma combinação ambígua interrompe
a operação. É rollback compatível com a aplicação, sem restauração byte a byte
do catálogo antigo.

O ensaio utilizou código 1802dae até 025, usuário e simulado sintéticos com
rascunho, tempo e tentativa. Confirmado standard em 026, gravado adaptive, criado
template inativo em 027, efetuado downgrade até 025 e reaplicação até 027.
Comparados SHA-256 dos dados de sessão, tentativa e titular, além de verificações
do modo e do template. Também passaram o percurso histórico desde 010 com
registros acadêmicos e comerciais e os testes intermediários de migração SSOT.
Não extrapolar estes resultados para volume ou tempo de bloqueio produtivos.

Comparação somente leitura por SQLAlchemy, Alembic e catálogos PostgreSQL após
construção limpa e após retorno. 104 tabelas públicas, 89 mapeadas, 1.346 colunas
físicas nessas tabelas, 89 PKs, 360 índices, 164 FKs, 29 constraints únicas e
14 CHECKs nesse subconjunto. Sem constraints não validadas ou índices inválidos.
As 15 tabelas adicionais incluem alembic_version e objetos SQL de contratos,
SSOT, MFA e PIX. Os dois campos adicionais de admin_sessions são MFA e CSRF.

**Paridade efetiva, com extensões SQL.** O diff bruto não é vazio. Foram
verificadas as 78 sugestões de índices por chave inicial btree, validade, classe
de operador, collation, ausência de predicado e unicidade quando exigida. Todas
cobertas. As sugestões de remoção incluem 14 tabelas, 31 índices, 15 FKs, oito
constraints únicas e duas colunas. Nenhuma remoção aplicada. Preservadas as
proteções adicionais de escopo e proveniência. Não executar autogenerate
automaticamente. O verificador compara tipos e nulabilidade dos campos mapeados,
PKs, FKs e índices e os CHECKs declarados. Não compara genericamente todos os
defaults, triggers ou permissões PostgreSQL. O default de mode é validado pela
migração e pelo ensaio.

## Regressão comparável

40 arquivos test_*.py em backend/tests divididos em três processos para respeitar
os bancos exigidos por cada fixture. PostgreSQL efêmero, sem rede externa, sem
portas no host. Núcleo e SSOT em olivio_ci. API local e comercial em
moy_commercial_test. Mesma adaptação D2.1 para PostgreSQL nas três cópias, com
savepoint e rollback. Nenhum caso excluído. Cada célula indica aprovados/falhas.

| Base | Núcleo | SSOT | HTTP/comercial | Total |
|---|---:|---:|---:|---:|
| 1802dae | 329/6 | 51/5 | 42/11 | 422/22 |
| 6a0e565 | 350/8 | 51/5 | 42/11 | 443/24 |
| 07db883 | 358/0 | 56/0 | 53/0 | 467/0 |

Códigos pytest por grupo 1/1/1, 1/1/1 e 0/0/0. Zero erros e ignorados na
execução final. 20, 18 e 18 avisos, incluindo versões de bibliotecas, cookies
httpx e ciclo de ordenação de metadata disciplines/documents. O ciclo não
impediu a aplicação do grafo ou a comparação das FKs.

Os 124 erros de loop do snapshot Acer não reapareceram com fixtures assíncronas
do candidato, pytest-asyncio auto e bancos isolados. Não se atribui causalidade
a uma única alteração. Os 32 erros comerciais de configuração desapareceram com
URLs explícitas do mesmo banco e servidor interno. Nas primeiras tentativas do
laboratório houve montagem Git inválida, DNS, armazenamento somente leitura e
arquivo histórico incompleto. Corrigidos no executor descartável. Os resultados
da tabela usam as mesmas condições e incluem as falhas funcionais encontradas.

- Reaproveitados cinco ajustes de testes não commitados da operação anterior sem
  alterar seu worktree. Administradores sintéticos recebem papel explícito.
  Cadastro usa os documentos apresentados pela API. Corrigidas fixtures de
  escolaridade e etapas. O ensaio de 010 agora exige a única head real.
- A fixture do simulado contava questões privadas de terceiros. Agora conta o
  pool elegível. O teste de escopo valida a consulta SQL e os parâmetros de RIP
  no limite do provedor. A suíte cobre criação adaptativa, retomada, revisão,
  nova tentativa, isolamento, deduplicação e licenças.
- Duas respostas 422 por dependência crítica e uma por posição inválida tinham
  expectativas genéricas obsoletas. As novas asserções exigem os códigos
  específicos e IDs exatos. A base rejeitou associação oficial de documento
  pendente, revelando divergência da aplicação com a proteção SQL. A SSOT agora
  exige evidência compartilhada verificada. Material particular deixa de receber
  official_notice_id. O teste multipágina confirma a rejeição sem sessão e usa
  gestor acadêmico separado, login, CSRF e MFA antes da verificação documental.
- Frontend e contratos HTTP públicos inalterados nesta etapa. Reutilizados os
  59 testes Vitest e TypeScript de B, com SHA de entrada e diff frontend vazio.
  Não houve nova homologação visual, chamada real de IA nem teste de produção.

## Reprodução e passagem

No checkout work do misscat, com as imagens locais e histórico Git disponíveis

    bash scripts/qa/rip002c.sh parity
    bash scripts/qa/rip002c.sh history
    bash scripts/qa/rip002c.sh suite

O executor usa PostgreSQL 16 e a imagem de dependências 1802dae com o código
do checkout montado somente leitura. Resultados matched0, matchedB, matched1
na raiz persistente, cada qual com resumos por grupo. A matriz foi executada
pelos scripts de laboratório consolidados no executor versionado. Os modos
history e parity também foram executados a partir do executor. Consultar os
resumos e SHA256SUMS, não divulgar logs privados. Revisar o delta 6a0e565..HEAD
antes da homologação formal. Manter a linha comercial no misscat até autorização
específica de publicação. Nenhuma execução da etapa D.
