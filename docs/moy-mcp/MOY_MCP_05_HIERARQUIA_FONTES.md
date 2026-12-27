# MOY_MCP_05 — Hierarquia Permanente de Fontes de Informação

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

1. **Descoberta de concursos, cargos, cidades, regiões, professores e referências de provas anteriores:** **PCI Concursos** (`priority=10`, `PROVEDOR PRIMÁRIO DE DESCOBERTA`).
2. **Validação oficial de editais, retificações, anexos, conteúdo programático e bibliografia:** **Órgão responsável, banca examinadora e Diários Oficiais (DOU / INLABS / portais institucionais)** (`priority=20`, `PROVEDORES DE VALIDAÇÃO DOCUMENTAL`).
3. **Questões estruturadas e gabaritos licenciados:** **API das Questões (Plano Pro)** centralizada exclusivamente no **MOY Question Gateway** (`priority=30`, `PROVEDOR CANÔNICO DE QUESTÕES ESTRUTURADAS`).
4. **Questões inéditas e validação adversarial:** **Universal Question Engine**.
5. **Inteligência estratégica de banca:** **MOY Intelligence Engine** (`MOY_PROTOCOLO_HACK_DE_BANCA.md`).

Em caso de divergência documental, o edital oficial e suas retificações prevalecem sempre.
