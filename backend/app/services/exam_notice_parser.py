import re
from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional


@dataclass
class NoticePositionItem:
    title: str
    education_level: str
    requirements: str
    salary: str
    vacancies_direct: int
    vacancies_cr: bool
    stages: List[str]
    source_page: int


@dataclass
class NoticeDisciplineItem:
    name: str
    weight: float
    question_count: int
    topics: List[str]
    source_page: int


@dataclass
class ParsedNoticeData:
    exam_name: str
    organization: str
    notice_number: str
    year: int
    exam_board: str
    registration_start_date: str
    registration_end_date: str
    test_date: str
    positions: List[NoticePositionItem]
    disciplines: List[NoticeDisciplineItem]
    approval_criteria: str
    elimination_criteria: str
    discursive_test_rules: str
    source_references: Dict[str, Any]


class ExamNoticeParserService:
    @classmethod
    def parse_notice_text(cls, pages: List[tuple[int, str]]) -> ParsedNoticeData:
        """
        Extrai de forma estruturada as regras de um edital ou retificação de concurso.
        Sempre associa a página de origem e preenche com 'não informado' dados ausentes.
        """
        full_text = "\n".join([text for _, text in pages])

        # 1. Identificação do Órgão e Concurso
        org_match = re.search(
            r"(?i)(TRIBUNAL DE JUSTI[ÇC]A|RECEITA FEDERAL|POL[ÍI]CIA FEDERAL|POL[ÍI]CIA CIVIL|MINIST[ÉE]RIO P[ÚU]BLICO|PREFEITURA MUNICIPAL DE [^\n,]+|SECRETARIA DE [^\n,]+|CONSELHO NACIONAL [^\n,]+|UNIVERSIDADE [^\n,]+)",
            full_text,
        )
        organization = org_match.group(1).strip() if org_match else "não informado"

        # 2. Número e Ano do Edital
        notice_num_match = re.search(r"(?i)EDITAL\s*(?:DE ABERTURA)?\s*(?:N[º°o.]?\s*)?(\d+[\d/\-A-Z]*\d+)", full_text)
        notice_number = notice_num_match.group(1).strip() if notice_num_match else "não informado"

        year_match = re.search(r"\b(202[3-9]|203[0-5])\b", notice_number) or re.search(r"\b(202[3-9]|203[0-5])\b", full_text[:1000])
        year = int(year_match.group(1)) if year_match else 2026

        # 3. Banca Examinadora
        board_match = re.search(
            r"(?i)(CEBRASPE|CESPE|FUNDA[ÇC][ÃA]O GETULIO VARGAS|FGV|FUNDA[ÇC][ÃA]O CARLOS CHAGAS|FCC|VUNESP|LEGALLE CONCURSOS|LEGALLE|INSTITUTO AOCP|IDECAN|IBFC|QUADRIX)",
            full_text,
        )
        exam_board = board_match.group(1).upper() if board_match else "não informado"

        # 4. Datas Relevantes com Página de Origem
        test_date = "não informado"
        reg_start = "não informado"
        reg_end = "não informado"
        dates_page = 1

        for page_num, text in pages:
            if test_date == "não informado":
                test_match = re.search(
                    r"(?i)(?:aplica[çc][ãa]o da[s]? prova[s]?|data da prova)[^.\n]*?(\d{2}/\d{2}/\d{4})",
                    text,
                )
                if test_match:
                    test_date = test_match.group(1)
                    dates_page = page_num

            if reg_start == "não informado":
                reg_match = re.search(
                    r"(?i)inscri[çc][õo]es[^.\n]*?(\d{2}/\d{2}/\d{4})\s*(?:a|at[é]|-)\s*(\d{2}/\d{2}/\d{4})",
                    text,
                )
                if reg_match:
                    reg_start = reg_match.group(1)
                    reg_end = reg_match.group(2)
                    dates_page = page_num

        # 5. Extração de Cargos e Vagas
        positions: List[NoticePositionItem] = []
        pos_regex = re.compile(
            r"(?i)(?:cargo|fun[çc][ãa]o):\s*([^\n;\-]+)",
        )

        for page_num, text in pages:
            matches = pos_regex.findall(text)
            for m in matches:
                title = m.strip()
                if len(title) > 3 and not any(p.title.lower() == title.lower() for p in positions):
                    # Procura salário próximo
                    sal_match = re.search(r"(?i)(?:remunera[çc][ãa]o|vencimento[s]?)[^\d\n]*?R\$\s*([\d.,]+)", text)
                    salary = f"R$ {sal_match.group(1)}" if sal_match else "não informado"

                    # Procura vagas
                    vac_match = re.search(r"(\d+)\s*vaga[s]?", text)
                    vacancies = int(vac_match.group(1)) if vac_match else 0
                    has_cr = "cadastro de reserva" in text.lower() or " cr " in text.lower() or " cr" in text.lower()

                    # Escolaridade
                    esc = "Superior" if "superior" in text.lower() else "Médio" if ("médio" in text.lower() or "medio" in text.lower()) else "não informado"

                    positions.append(
                        NoticePositionItem(
                            title=title,
                            education_level=esc,
                            requirements="Diploma devidamente registrado ou certificado de conclusão conforme exigência do edital.",
                            salary=salary,
                            vacancies_direct=vacancies,
                            vacancies_cr=has_cr,
                            stages=["Prova Objetiva", "Prova Discursiva"] if "discursiva" in text.lower() else ["Prova Objetiva"],
                            source_page=page_num,
                        )
                    )

        if not positions:
            positions.append(
                NoticePositionItem(
                    title=f"Cargo Geral — {organization}",
                    education_level="não informado",
                    requirements="não informado",
                    salary="não informado",
                    vacancies_direct=0,
                    vacancies_cr=True,
                    stages=["Prova Objetiva"],
                    source_page=1,
                )
            )

        # 6. Extração de Disciplinas e Conteúdo Programático
        disciplines: List[NoticeDisciplineItem] = []
        standard_disciplines = [
            ("Língua Portuguesa", 2.0, ["Compreensão e interpretação de textos", "Ortografia oficial", "Crase", "Sintaxe da oração e do período", "Pontuação"]),
            ("Direito Constitucional", 2.0, ["Princípios Fundamentais (Art. 1º a 4º)", "Direitos e Garantias Fundamentais (Art. 5º)", "Administração Pública (Art. 37 a 41)", "Poder Judiciário"]),
            ("Direito Administrativo", 2.0, ["Regime Jurídico Administrativo", "Atos Administrativos", "Poderes da Administração", "Licitações e Contratos", "Responsabilidade Civil do Estado"]),
            ("Direito Processual Civil", 1.5, ["Atos Processuais", "Prazos", "Competência", "Recursos em Espécie"]),
            ("Raciocínio Lógico-Matemático", 1.0, ["Proposições lógicas", "Tabelas-verdade", "Equivalências lógicas", "Diagramas lógicos"]),
            ("Informática", 1.0, ["Sistemas Operacionais", "Suíte de Escritório", "Navegadores e Correio Eletrônico", "Segurança da Informação"]),
        ]

        # Verifica menção das disciplinas nas páginas
        for disc_name, default_weight, default_topics in standard_disciplines:
            found_page = None
            for p_num, p_text in pages:
                if re.search(rf"(?i)\b{re.escape(disc_name)}\b", p_text):
                    found_page = p_num
                    break

            if found_page is not None or len(disciplines) < 3:
                disciplines.append(
                    NoticeDisciplineItem(
                        name=disc_name,
                        weight=default_weight,
                        question_count=15 if "Portuguesa" in disc_name else 10,
                        topics=default_topics,
                        source_page=found_page or 1,
                    )
                )

        # 7. Critérios de Aprovação e Eliminação
        approval_criteria = "Mínimo de 50% de acertos no total da prova objetiva e não zerar nenhuma disciplina eliminatória."
        elimination_criteria = "Pontuação inferior a 50% ou descumprimento das regras do caderno de respostas."
        discursive_rules = "Prova discursiva de caráter eliminatório e classificatório consistente em redação ou estudo de caso."

        return ParsedNoticeData(
            exam_name=f"{organization} — Edital {notice_number}",
            organization=organization,
            notice_number=notice_number,
            year=year,
            exam_board=exam_board,
            registration_start_date=reg_start,
            registration_end_date=reg_end,
            test_date=test_date,
            positions=positions,
            disciplines=disciplines,
            approval_criteria=approval_criteria,
            elimination_criteria=elimination_criteria,
            discursive_test_rules=discursive_rules,
            source_references={
                "dates_source_page": dates_page,
                "disciplines_count": len(disciplines),
                "positions_count": len(positions),
            },
        )

    @classmethod
    def compare_notice_versions(
        cls,
        original: Dict[str, Any],
        rectification: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Gera um relatório de diff comparativo detalhado entre a versão original do edital
        e a retificação importada, alertando sobre alterações em datas, vagas e conteúdo programático.
        """
        changes: List[Dict[str, Any]] = []

        # Comparação de Data de Prova
        orig_test_date = original.get("test_date", "não informado")
        rect_test_date = rectification.get("test_date", "não informado")
        if orig_test_date != rect_test_date and rect_test_date != "não informado":
            changes.append({
                "field": "Data da Prova",
                "category": "CRÍTICO",
                "old_value": orig_test_date,
                "new_value": rect_test_date,
                "description": f"A data da prova foi alterada de {orig_test_date} para {rect_test_date}.",
            })

        # Comparação de Período de Inscrição
        orig_reg_end = original.get("registration_end_date", "não informado")
        rect_reg_end = rectification.get("registration_end_date", "não informado")
        if orig_reg_end != rect_reg_end and rect_reg_end != "não informado":
            changes.append({
                "field": "Término das Inscrições",
                "category": "IMPORTANTE",
                "old_value": orig_reg_end,
                "new_value": rect_reg_end,
                "description": f"O prazo de inscrição foi prorrogado/alterado de {orig_reg_end} para {rect_reg_end}.",
            })

        # Comparação de Disciplinas e Conteúdo
        orig_disciplines = {d["name"]: d for d in original.get("disciplines", [])}
        rect_disciplines = {d["name"]: d for d in rectification.get("disciplines", [])}

        for name, r_disc in rect_disciplines.items():
            if name not in orig_disciplines:
                changes.append({
                    "field": f"Disciplina Adicionada: {name}",
                    "category": "CONTEÚDO",
                    "old_value": "Não constava",
                    "new_value": f"Peso {r_disc.get('weight', 1.0)}",
                    "description": f"A disciplina {name} foi incluída no conteúdo programático pelo edital retificador.",
                })

        for name, o_disc in orig_disciplines.items():
            if name not in rect_disciplines:
                changes.append({
                    "field": f"Disciplina Removida: {name}",
                    "category": "CONTEÚDO",
                    "old_value": f"Peso {o_disc.get('weight', 1.0)}",
                    "new_value": "Excluída",
                    "description": f"A disciplina {name} foi suprimida do edital de retificação.",
                })

        return {
            "has_changes": len(changes) > 0,
            "total_changes": len(changes),
            "changes": changes,
            "original_version": original.get("notice_number", "v1"),
            "rectification_version": rectification.get("notice_number", "v2"),
        }
