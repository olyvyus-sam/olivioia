# MOY-RIP-002-C.R — revisão de 31/12/2026

**NO-GO para D.** A revisão independente em contexto separado e uma prova
adicional do executor identificaram falha crítica de isolamento pedagógico em
bde3b39d4af0c14af2742ed8f276c6cd10a0944b. O caso envolve exclusivamente
contas e conteúdo sintéticos. Não há inferência de incidente produtivo.
A descrição técnica e o cenário reproduzível foram reservados ao misscat.
A fase D não começou. Nenhuma liberação comercial.

## Referência e reprodução

Conferidos HEAD local e remoto de qa/moy-rip-002-c, manifesto SHA256SUMS,
bundles completos de entrada e saída, atualização local pós-push e ascendência
dos 15 commits entre 5f53ecb e 1802dae. Checkout preservado. A revisão
estática do segundo agente foi complementada por execução do Codex que
participou da etapa C. Não houve alterações de produto nesta rodada.

No misscat, scripts/qa/rip002c.sh executado via bash nos modos suite, parity e
history, cada um com código zero. PostgreSQL 16 descartável sem acesso externo.
358 testes do núcleo, 56 SSOT e 53 comerciais passaram, sem erros, falhas ou
ignorados. **O cenário de isolamento adicional falhou**, fora desses 467.
As 56 ocorrências de avisos consistem em 18 avisos de configuração Pydantic
repetidos em três processos, um ciclo SQLAlchemy disciplines/documents e uma
depreciação httpx de cookies por requisição. Tratar na migração de dependências.
O ciclo não impediu as verificações físicas.

Comparação AST de 6a0e565 com C encontrou 327 funções de teste nomeadas em
ambas, nenhuma removida. As expectativas 422 passaram a exigir causas e escopos
específicos. A asserção antiga de 015 após upgrade head passou a verificar a
única versão 027. A fixture D2.1 passou para PostgreSQL. Não foi identificado
afrouxamento intencional. O teste de pool existente não cobre todos os leitores.
Vitest passou em 59 casos de dez arquivos, TypeScript --noEmit passou. O arquivo
d21-legal-commercial.test.ts com quatro testes no snapshot não integrava a base
de 3b0d7bd, explicando 58 versus 54. Em C tem cinco casos.

## Estrutura e retorno

31 revisões, única cabeça 027_contract_schema. Foram confirmados 104 objetos
de tabela, 89 tabelas ORM e 1.346 colunas nelas. As 78 propostas de índices
já possuem cobertura física. Não aplicar o diff bruto de autogeração.
As 15 tabelas adicionais atendem ao controle Alembic (1), credenciais MFA (1),
uso de desconto PIX (1), conflitos, dependências, proveniência, pesquisas e
snapshots SSOT (5), templates, versões, ofertas, contratos, aceites, eventos e
documentos contratuais (7).

A 026 renomeia a coluna de modo durante o downgrade, preservando dados. A 027
mantém as tabelas no retorno porque versões anteriores já as utilizam. O ensaio
021 até 027, retorno para 025 e reaplicação preservou o modo adaptativo,
rascunho, tentativa, vínculo com titular e template inativo. A comparação
adicional das sete tabelas encontrou definições idênticas para 80 colunas,
22 constraints e 14 índices em criação limpa, provisionamento pelo serviço na
026 e atualização desse banco para 027. Não cobre deriva arbitrária de terceiros.

## Revisão histórica comercial

- 0c7ee74, 87d41d9 e 4bf8b76 registram evidências, decisões e minutas.
  a007ec8 acrescenta governança, solicitação de cancelamento, reembolso manual
  e regras comerciais. 4fb6082 registra o marco de transferência.
- ae29fb0 vincula aceite e contrato ao texto aprovado. 9213a78 valida o
  identificador antes do arquivamento e serializa a seleção do template.
  e3012a3 exige origens explícitas na MOY. 583b121 persiste PDFs em volume.
  b95dae5 e a8805d0 consolidam evidências de recuperação e revisão.
- 0906849 altera canais institucionais. be01b8c consolida documentação.
  62c69df ajusta regressões e ferramentas MCP. 1802dae registra o saneamento.
- Verificados controles de sessão, MFA, CSRF, escopos administrativos, vínculo
  documental, serialização e idempotência de cancelamentos e validação de valor.
  O webhook exige segredo e verifica HMAC quando recebido. Não se afirma
  obrigatoriedade de assinatura em toda requisição. Não houve operação financeira.
- Inspeção de caminhos, mensagens e diffs de cada commit com triagem de padrões
  de segredos, dados pessoais e artefatos. Encontrados exemplos, contatos
  institucionais e identificador público de anúncios. Nenhuma credencial exposta
  identificada no recorte. A varredura não prova ausência absoluta de segredos.

## Critério de retomada

Centralizar o controle de titularidade e de vigência antes do consumo, provar
isolamento positivo e negativo por aluno e contexto, repetir regressões e obter
nova revisão independente. Não avançar para D ou E antes da liberação.
Evidências restritas no misscat, staging/rip002cr-bde3b39.
