import re
import unicodedata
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
    specialty: str = ""
    source_excerpt: str = ""


@dataclass
class NoticeDisciplineItem:
    name: str
    weight: float
    question_count: int
    topics: List[str]
    source_page: int


@dataclass
class ScopedSyllabusBlock:
    positions: tuple[str, ...]
    common_all: bool
    discipline: str
    discipline_page: int
    topics: List[tuple[str, int]]
    scope_evidence: str = ""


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
    @staticmethod
    def scope_key(value: str) -> str:
        plain = unicodedata.normalize("NFKD", value.casefold())
        plain = "".join(char for char in plain if not unicodedata.combining(char))
        return " ".join(re.findall(r"\w+", plain))

    @classmethod
    def extract_scoped_syllabus(
        cls, pages: List[tuple[int, str]], position_names: List[str],
    ) -> tuple[List[ScopedSyllabusBlock], set[str]]:
        """Recognize explicit syllabus headings and labelled table rows, preserving page scope."""
        known: Dict[str, List[str]] = {}
        for name in position_names:
            key = cls.scope_key(name)
            known.setdefault(key, []).append(name)
        all_positions = tuple(name for names in known.values() for name in names)
        full_text = "\n".join(content for _, content in pages)
        folded_document = cls.scope_key(full_text)
        block_headers = set(re.findall(
            r"(?i)\bbloco\s+tem[aá]tico\s+(\d+)\b", full_text,
        ))
        block_codes = set(re.findall(r"(?i)\bB(\d{1,2})-\d{2}\b", full_text))
        # A block-level program can be shared only when the document explicitly
        # identifies one block and its position codes all resolve to that block.
        # Candidate names must also be present in the source document.
        verified_block_positions = tuple(
            name for name in all_positions
            if all(cls.scope_key(part) in folded_document for part in re.split(r"\s+[—–-]\s+", name) if part.strip())
        )
        block_scope = (
            verified_block_positions
            if len(block_headers) == 1 and block_codes == block_headers and verified_block_positions
            else ()
        )
        blocks: List[ScopedSyllabusBlock] = []
        scope: tuple[str, ...] = ()
        active = False
        is_common = False
        current: Optional[ScopedSyllabusBlock] = None
        table_header: Optional[List[str]] = None
        completed: set[str] = set()
        explicit_scope_positions: set[str] = set()
        section_specific_topic_positions: set[str] = set()
        full_name = ""
        scope_evidence = ""
        pending_topic_marker: Optional[str] = None

        def selected(value: str) -> tuple[str, ...]:
            # A plain title resolves only if it is unambiguous in this version of the notice.
            names = known.get(cls.scope_key(value), [])
            return tuple(names) if len(names) == 1 else ()

        def add_topic(value: str, page: int, *, split_semicolons: bool = False) -> None:
            nonlocal pending_topic_marker
            if current is not None:
                markers = list(re.finditer(
                    r"(?<![\w/])(?P<punct>\d+(?:\.\d+)*[.)])(?:\s+|$)|(?:^|(?<=[.;])\s+)(?P<bare>\d{1,2}(?:\.\d{1,2})*)(?:\s+(?=[A-ZÁ-Ú])|$)",
                    value,
                ))
                if markers:
                    topics = []
                    prefix = value[:markers[0].start()].strip(" ;.\t")
                    if prefix and pending_topic_marker:
                        topics.append(f"{pending_topic_marker} {prefix}")
                        pending_topic_marker = None
                    elif prefix and current.topics:
                        previous_title, previous_page = current.topics[-1]
                        current.topics[-1] = (f"{previous_title} {prefix}".strip(), previous_page)
                    for index, marker in enumerate(markers):
                        marker_number = marker.group("punct") or marker.group("bare")
                        segment = value[
                            marker.end():markers[index + 1].start() if index + 1 < len(markers) else len(value)
                        ].strip(" ;.\t")
                        if segment:
                            topics.append(f"{pending_topic_marker or marker_number} {segment}")
                            pending_topic_marker = None
                        elif index == len(markers) - 1:
                            pending_topic_marker = marker_number
                elif split_semicolons:
                    topics = [item.strip(" .") for item in value.split(";") if item.strip(" .")]
                else:
                    continuation = value.strip()
                    if continuation and pending_topic_marker:
                        topics = [f"{pending_topic_marker} {continuation}"]
                        pending_topic_marker = None
                    elif continuation and current.topics:
                        previous_title, previous_page = current.topics[-1]
                        current.topics[-1] = (f"{previous_title} {continuation}".strip(), previous_page)
                        topics = []
                    else:
                        topics = [continuation] if continuation else []
                current.topics.extend((item, page) for item in topics)
                if topics and not current.common_all:
                    section_specific_topic_positions.update(current.positions)

        for page, content in sorted(pages):
            for raw in content.splitlines():
                line = raw.strip()
                if not line:
                    continue
                key = cls.scope_key(line)
                if key in {"fim do conteudo programatico", "fim do programa de prova"}:
                    # A common block alone does not prove that each position's
                    # full content was listed. Only explicitly scoped positions
                    # with topics in this program section can be marked complete.
                    if active and not is_common and current is not None and current.topics:
                        completed.update(scope)
                    completed.update(section_specific_topic_positions)
                    section_specific_topic_positions.clear()
                    active, table_header, current = False, None, None
                    continue

                if re.match(r"^(?:\d+\s+)?(?:das inscricoes|dos recursos|da classificacao|das disposicoes finais)$", key):
                    active, scope, current, table_header = False, (), None, None
                    continue
                if key in {"conteudo programatico", "programa de prova", "conteudo programatico do edital"} or key.startswith("conteudo programatico para as provas"):
                    active, scope, is_common, current, table_header = True, (), False, None, None
                    section_specific_topic_positions.clear()
                    if block_scope and key.startswith("conteudo programatico para as provas"):
                        scope, is_common = block_scope, True
                        explicit_scope_positions.update(block_scope)
                        scope_evidence = next((
                            raw.strip() for _, source in sorted(pages) for raw in source.splitlines()
                            if re.search(r"(?i)\bBLOCO\s+TEM[AÁ]TICO\s+\d+\b", raw)
                        ), "Escopo do bloco temático comprovado no documento")
                    continue
                if re.fullmatch(r"(?:conteudo programatico |conteudos |conhecimentos )?comuns? a todos os cargos", key):
                    scope, active, is_common, current, table_header = all_positions, True, True, None, None
                    continue
                scoped_header = re.match(r"^(?:conte[uú]do program[aá]tico|programa de prova)\s*[-–—:]\s*(.+)$", line, re.I)
                if scoped_header:
                    scope = selected(scoped_header.group(1))
                    explicit_scope_positions.update(scope)
                    active, is_common, current, table_header = True, False, None, None
                    continue
                cargo = re.match(r"^(?:cargo|fun[çc][ãa]o)\s*:\s*(.+)$", line, re.I)
                if cargo:
                    full_name = cargo.group(1)
                    scope, is_common, current, table_header = selected(full_name), False, None, None
                    explicit_scope_positions.update(scope)
                    continue
                specialty = re.match(r"^especialidade\s*:\s*(.+)$", line, re.I)
                if specialty:
                    scope = selected(f"{full_name} {specialty.group(1)}")
                    explicit_scope_positions.update(scope)
                    is_common, current, table_header = False, None, None
                    continue

                if "|" in line:
                    cells = [cell.strip() for cell in line.strip("|").split("|")]
                    keys = [cls.scope_key(cell) for cell in cells]
                    if "cargo" in keys and "disciplina" in keys and any(
                        column in keys for column in ("topicos", "conteudo programatico")
                    ):
                        table_header, active, current = keys, True, None
                        continue
                    if table_header is not None and len(cells) == len(table_header):
                        row = dict(zip(table_header, cells))
                        title = " ".join(filter(None, (row["cargo"], row.get("especialidade"))))
                        common = cls.scope_key(title) == "todos os cargos"
                        targets = all_positions if common else selected(title)
                        if targets and row["disciplina"]:
                            scope = targets
                            if not common:
                                explicit_scope_positions.update(targets)
                            current = ScopedSyllabusBlock(targets, common, row["disciplina"], page, [])
                            blocks.append(current)
                            add_topic(row.get("topicos") or row.get("conteudo programatico") or "", page, split_semicolons=True)
                        continue

                if not active or not scope:
                    continue
                if line.isdigit() or key.startswith("anexo ") or key == "nacional unificado 2":
                    continue
                if (
                    line.isupper()
                    and any(char.isalpha() for char in line)
                    and len(line) <= 120
                    and not key.startswith(("anexo ", "bloco tematico ", "conteudo programatico"))
                ):
                    current = ScopedSyllabusBlock(scope, is_common, line.strip(" :—-"), page, [], scope_evidence)
                    blocks.append(current)
                    continue
                label = re.match(r"^disciplina\s*:\s*(.+)$", line, re.I)
                if label:
                    current = ScopedSyllabusBlock(scope, is_common, label.group(1).strip(" ."), page, [], scope_evidence)
                    blocks.append(current)
                    continue
                topic = re.match(r"^(?:t[oó]picos?\s*:\s*|[-•]\s+)(.+)$", line, re.I)
                if topic:
                    add_topic(topic.group(1), page, split_semicolons=True)
                elif current is not None:
                    add_topic(line, page)
        if active and block_scope and current is not None and current.topics:
            # The verified source ends while the block-level program section is
            # active. Its final page is the documentary boundary for this section.
            completed.update(scope if is_common else section_specific_topic_positions)
        return blocks, completed.intersection(set(position_names))

    @classmethod
    def parse_notice_text(cls, pages: List[tuple[int, str]]) -> ParsedNoticeData:
        """
        Extrai de forma estruturada as regras de um edital ou retificação de concurso.
        Sempre associa a página de origem e preenche com 'não informado' dados ausentes.
        """
        full_text = "\n".join([text for _, text in pages])

        # 1. Identificação do Órgão e Concurso
        cover_text = "\n".join(text for page, text in pages if page <= 3)
        issuing_org_match = re.search(
            r"(?im)^\s*EDITAL\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9 .&/\-]{0,60}?)\s+N[º°o.]?\s*\d",
            cover_text,
        )
        org_match = re.search(
            r"(?i)(TRIBUNAL DE CONTAS DA UNI[ÃA]O|TRIBUNAL DE CONTAS DO ESTADO [^\n,]+|TRIBUNAL DE JUSTI[ÇC]A|RECEITA FEDERAL|POL[ÍI]CIA FEDERAL|POL[ÍI]CIA CIVIL|MINIST[ÉE]RIO P[ÚU]BLICO|PREFEITURA MUNICIPAL DE [^\n,]+|SECRETARIA DE [^\n,]+|CONSELHO NACIONAL [^\n,]+|UNIVERSIDADE [^\n,]+)",
            cover_text,
        )
        organization = (
            issuing_org_match.group(1).strip() if issuing_org_match
            else org_match.group(1).strip() if org_match
            else "não informado"
        )

        # 2. Número e Ano do Edital
        notice_num_match = re.search(
            r"(?im)^\s*EDITAL\b[^\n]{0,180}?\bN[º°o.]?\s*(\d+(?:[/\-]\d{2,4})?)",
            cover_text,
        ) or re.search(
            r"(?i)EDITAL\s*(?:DE ABERTURA)?\s*(?:N[º°o.]?\s*)?(\d+(?:[\d/\-A-Z]*\d+)?)",
            full_text,
        )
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
            r"(?im)^\s*(?:cargo|fun[çc][ãa]o):\s*([^\n;]+)",
        )
        formal_cargo_regex = re.compile(r"(?im)^\s*\d+(?:\.\d+)?\.?\s+DO CARGO DE\s+([^\n;]+)")

        def add_position(title: str, specialty: str, page_num: int) -> None:
            title = title.strip()
            specialty = specialty.strip()
            if not title or cls.scope_key(title) == "todos os cargos":
                return
            label = f"{title} — {specialty}" if specialty else title
            if any(cls.scope_key(p.title) == cls.scope_key(label) for p in positions):
                return
            page_text = next((text for number, text in pages if number == page_num), "")
            lines = page_text.splitlines()
            title_key = cls.scope_key(title)
            evidence_lines: List[str] = []
            for index, line in enumerate(lines):
                line_key = cls.scope_key(line)
                cargo_heading = bool(re.match(r"^\s*(?:cargo|fun[çc][ãa]o)\s*:", line, re.I)) or bool(
                    re.match(r"^\s*\d+(?:\.\d+)?\.?\s+DO CARGO DE\s+", line, re.I)
                )
                table_row = "|" in line and title_key in line_key
                context_lines = [line.strip(), *(
                    following.strip() for following in lines[index + 1:index + 3]
                    if following.strip()
                )]
                context_key = cls.scope_key(" ".join(context_lines))
                specialty_parts = [
                    cls.scope_key(part) for part in re.split(r"\s+[—–-]\s+", specialty) if part.strip()
                ]
                specialty_supported = not specialty_parts or all(part in context_key for part in specialty_parts)
                if title_key and title_key in line_key and (cargo_heading or table_row) and specialty_supported:
                    evidence_lines = context_lines
                    break
            if not evidence_lines:
                return
            positions.append(NoticePositionItem(
                title=label,
                education_level="não informado",
                requirements="não informado",
                salary="não informado",
                vacancies_direct=0,
                vacancies_cr=False,
                stages=[],
                source_page=page_num,
                specialty=specialty,
                source_excerpt="\n".join(evidence_lines)[:1200],
            ))

        table_columns = None
        for page_num, text in pages:
            for match in formal_cargo_regex.finditer(text):
                header = match.group(1).strip()
                text_lines = text.splitlines()
                line_index = next((idx for idx, line in enumerate(text_lines) if line.strip() == match.group(0).strip()), -1)
                following_line = text_lines[line_index + 1].strip() if line_index >= 0 and line_index + 1 < len(text_lines) else ""
                if re.match(r"ORIENTA[ÇC][ÃA]O\s*:", following_line, re.I):
                    header = f"{header} {following_line}"
                title = re.split(r"\s*[–—-]\s*(?:[ÁA]REA(?:\s+DE)?\s*:?|ESPECIALIDADE\s*:)", header, maxsplit=1, flags=re.I)[0].strip()
                specialty_match = re.search(r"ESPECIALIDADE\s*:\s*([^–—;]+)", header, re.I)
                orientation_match = re.search(r"ORIENTA[ÇC][ÃA]O\s*:\s*([^;]+)", header, re.I)
                area_match = re.search(r"[ÁA]REA(?:\s+DE)?\s*:?\s*([^/–—;]+)", header, re.I)
                specialty = " — ".join(part.strip(" .") for part in (
                    specialty_match.group(1) if specialty_match else area_match.group(1) if area_match else "",
                    orientation_match.group(1) if orientation_match else "",
                ) if part.strip())
                add_position(title, specialty, page_num)
            for match in pos_regex.finditer(text):
                title = match.group(1).strip()
                inline = re.split(r"\s*[-–—]\s*especialidade\s*:\s*", title, maxsplit=1, flags=re.I)
                following = re.match(r"\s*\n\s*especialidade\s*:\s*([^\n;]+)", text[match.end():], re.I)
                add_position(inline[0], inline[1] if len(inline) == 2 else following.group(1) if following else "", page_num)
            for raw in text.splitlines():
                if "|" not in raw:
                    continue
                cells = [cell.strip() for cell in raw.strip().strip("|").split("|")]
                keys = [cls.scope_key(cell) for cell in cells]
                if "cargo" in keys and ("disciplina" in keys or "especialidade" in keys):
                    table_columns = keys
                    continue
                if table_columns is not None and len(cells) == len(table_columns):
                    row = dict(zip(table_columns, cells))
                    if any(char.isalnum() for char in row["cargo"]):
                        add_position(row["cargo"], row.get("especialidade", ""), page_num)

        # REGRA ZERO FABRICATION: nunca inventar "Cargo Geral" quando nenhum cargo for extraído com evidência.

        # 6. Extração de Disciplinas e Conteúdo Programático
        # REGRA ZERO FABRICATION (SSOT): jamais preencher disciplinas ou tópicos genéricos
        # sem evidência textual explícita no edital. A extração semântica profunda ocorre via IA + Validação SSOT.
        disciplines: List[NoticeDisciplineItem] = []

        # 7. Critérios de Aprovação e Eliminação (nunca fabricar regras padrão)
        approval_criteria = "não informado"
        elimination_criteria = "não informado"
        discursive_rules = "não informado"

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
