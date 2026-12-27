# MOY_MCP_19 — Generalização (CPNU 2 + 5 Cidades + Concurso Vigente)

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

## 1. CPNU 2 (Edital ENAP nº 114/2025 — FGV — Bloco 9 Regulação)
- `pesquisar_concursos(termo="CPNU")`: `0` abertos (`LACUNA_COBERTURA_PROVEDOR`).
- `pesquisar_provas(termo="FGV")`: **`50` provas retornadas de `4.505` encontradas** (ex.: provas FGV 2022/2023), registradas com ressalva explícita de que o acervo geral FGV não pertence automaticamente ao Bloco 9.
- API das Questões (Question Gateway) preservada para consumo de questões estruturadas FGV.

## 2. Homologação Geográfica das 5 Cidades de Referência (`2026-12-27`)
- João Pessoa/PB: `0` (`LACUNA_COBERTURA_PROVEDOR`, `365.57 ms`)
- Campina Grande/PB: `5` (`383.85 ms`)
- Garanhuns/PE: `1` (`363.65 ms`)
- Recife/PE: `2` (`366.66 ms`)
- Natal/RN: `2` (`362.91 ms`)

## 3. Homologação de Concurso Vigente
- Concurso real retornado por `listar_concursos(regiao="nordeste", professores=True)`: **UFCA - Universidade Federal do Cariri** (`external_id: 298553`, *Professor do Magistério Superior*, inscrições `2027-01-04` a `2027-01-22`).
- Persistido em `moy_mcp_contest_opportunities` no PostgreSQL 16 com proveniência `INFORMACAO_DESCOBERTA`, hash SHA-256 e lacunas documentais explícitas, pronto para `start-journey` → validação de edital → SSOT → Raio-X → plano de estudos.
