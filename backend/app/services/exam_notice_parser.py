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
    _POSITION_COMPONENT_LABELS = frozenset({
        "area", "subarea", "especialidade", "orientacao", "enfase",
        "habilitacao", "formacao", "cargo", "funcao",
    })
    _POSITION_LABEL_CONNECTORS = frozenset({"de", "da", "do", "das", "dos", "em", "na", "no"})
    _POSITION_GAP_TOKENS = frozenset({
        "de", "da", "do", "das", "dos", "em", "na", "no", "nas", "nos",
        "e", "ou", "para", "a", "o", "as", "os",
        "area", "subarea", "especialidade", "orientacao", "enfase",
        "habilitacao", "formacao",
    })
    _POSITION_LEADING_CONTEXT = frozenset({
        "cargo", "funcao", "do", "da", "de", "dos", "das", "em",
        "concurso", "processo", "seletivo",
    })
    _POSITION_TRAILING_CONTEXT = frozenset({
        "requisito", "requisitos", "descricao", "sumaria", "atividades",
        "atribuicoes", "vagas", "vaga", "salario", "vencimento", "vencimentos",
        "lotacao", "carga", "horaria", "remuneracao", "retificado", "retificacao",
        "edital", "anexo", "disposicoes", "inscricoes", "prova", "provas",
        "data", "taxa", "formacao", "habilitacao", "escolaridade", "experiencia",
        "localidade", "local", "numero", "conteudo", "programatico",
        "observacao", "observacoes", "nota", "notas", "total", "cr",
        "cadastro", "reserva", "regime", "jornada", "horario",
        "superior", "medio", "fundamental", "completo", "incompleto",
        "graduacao", "pos", "magisterio", "licenciatura", "bacharelado",
        "cargo", "funcao",
    })
    _POSITION_TRAILING_CONNECTORS = frozenset({
        "de", "da", "do", "das", "dos", "em", "e", "ou", "a", "o", "as", "os", "para",
    })
    _POSITION_BOUNDARY_RE = re.compile(r"[\n\r|;:.,()\[\]{},]+")

    @staticmethod
    def scope_key(value: str) -> str:
        plain = unicodedata.normalize("NFKD", value.casefold())
        plain = "".join(char for char in plain if not unicodedata.combining(char))
        return " ".join(re.findall(r"\w+", plain))

    @staticmethod
    def _plain_with_offsets(value: str) -> str:
        """Casefold/remove accents per character so spans remain aligned with the source."""
        return "".join(
            "".join(char for char in unicodedata.normalize("NFKD", original.casefold())
                    if not unicodedata.combining(char))
            for original in (value or "")
        )

    @classmethod
    def _position_component_tokens(cls, value: str) -> List[str]:
        return re.findall(r"[a-z0-9]+", cls._plain_with_offsets(value))

    @classmethod
    def position_components(cls, title: str, specialty: str = "") -> List[List[str]]:
        """Split a position label into ordered semantic components without board-specific rules."""
        def split_components(value: str) -> List[List[str]]:
            components: List[List[str]] = []
            for segment in re.split(r"[\n\r—–/;:\-]+", value or ""):
                tokens = cls._position_component_tokens(segment)
                while tokens and tokens[0] in cls._POSITION_COMPONENT_LABELS:
                    tokens = tokens[1:]
                    if tokens and tokens[0] in cls._POSITION_LABEL_CONNECTORS:
                        tokens = tokens[1:]
                if tokens:
                    components.append(tokens)
            return components

        components = split_components(title)
        title_tokens = cls._position_component_tokens(title)
        specialty_components = split_components(specialty)

        def _contains_tokens(needle: List[str]) -> bool:
            return any(
                title_tokens[index:index + len(needle)] == needle
                for index in range(0, max(0, len(title_tokens) - len(needle) + 1))
            )

        if specialty_components and not all(
            component in components or _contains_tokens(component)
            for component in specialty_components
        ):
            components.extend(specialty_components)
        return components

    @classmethod
    def _position_leading_boundary_ok(cls, plain: str, start: int) -> bool:
        tail = cls._POSITION_BOUNDARY_RE.split(plain[:start])[-1]
        words = re.findall(r"[a-z0-9]+", tail)
        return all(word.isdigit() or word in cls._POSITION_LEADING_CONTEXT for word in words)

    @classmethod
    def _position_trailing_boundary_ok(cls, plain: str, end: int) -> bool:
        # Inspect the next non-empty documentary segment after the match, not only
        # text before the first delimiter: a following line may be another cargo.
        segment = next(
            (part for part in cls._POSITION_BOUNDARY_RE.split(plain[end:]) if part.strip()),
            "",
        )
        words = re.findall(r"[a-z0-9]+", segment)
        while words and words[0].isdigit():
            words = words[1:]
        if not words:
            return True
        if words[0] in cls._POSITION_TRAILING_CONTEXT:
            return True
        return (
            words[0] in cls._POSITION_TRAILING_CONNECTORS
            and len(words) > 1
            and words[1] in cls._POSITION_TRAILING_CONTEXT
        )

    @classmethod
    def position_evidence_matches(
        cls, title: str, specialty: str, excerpt: str, page_text: Optional[str] = None,
    ) -> bool:
        """Require every position component to appear in order inside one bounded documentary unit.

        The match is exact after typography normalization (accents, case, dashes, slashes,
        colons, line breaks and spacing). Only explicit component labels/connectors may appear
        between components; partial, neighboring, dispersed or ambiguous matches are rejected.
        """
        if not excerpt or not excerpt.strip():
            return False
        if page_text is not None:
            excerpt_key = cls.scope_key(excerpt)
            if not excerpt_key or excerpt_key not in cls.scope_key(page_text):
                return False
        components = cls.position_components(title, specialty)
        if not components:
            return False
        plain = cls._plain_with_offsets(excerpt)
        token_spans = [(match.group(0), match.start(), match.end()) for match in re.finditer(r"[a-z0-9]+", plain)]
        tokens = [token for token, _, _ in token_spans]
        occurrences: List[List[int]] = []
        for component in components:
            found = [
                index for index in range(0, len(tokens) - len(component) + 1)
                if tokens[index:index + len(component)] == component
            ]
            if not found:
                return False
            occurrences.append(found)
        valid_starts = {
            index for index in occurrences[0]
            if cls._position_leading_boundary_ok(plain, token_spans[index][1])
        }
        if not valid_starts:
            return False
        last_len = len(components[-1])
        valid_ends = {
            index for index in occurrences[-1]
            if cls._position_trailing_boundary_ok(plain, token_spans[index + last_len - 1][2])
        }
        if not valid_ends:
            return False
        matches = 0

        def walk(component_index: int, previous_end: int, final_start: Optional[int]) -> None:
            nonlocal matches
            if matches > 1:
                return
            if component_index == len(components):
                if final_start in valid_ends:
                    matches += 1
                return
            component_len = len(components[component_index])
            for occurrence in occurrences[component_index]:
                if occurrence < previous_end:
                    continue
                if component_index == 0:
                    if occurrence not in valid_starts:
                        continue
                elif any(token not in cls._POSITION_GAP_TOKENS for token in tokens[previous_end:occurrence]):
                    continue
                walk(component_index + 1, occurrence + component_len, occurrence)

        walk(0, 0, None)
        return matches == 1

    @classmethod
    def extract_scoped_syllabus(
        cls, pages: List[tuple[int, str]], position_names: List[str],
    ) -> tuple[List[ScopedSyllabusBlock], set[str]]:
        """Recognize explicit syllabus headings and labelled table rows, preserving page scope."""
        known: Dict[str, List[str]] = {}
        for name in position_names:
            key = cls.scope_key(name)
            known.setdefault(key, []).append(name)
        all_positions = tuple(name for names in known.values() if len(names) == 1 for name in names)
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
        cebraspe_mode = False
        cebraspe_buf: List[tuple[str, int]] = []

        def flush_cebraspe() -> None:
            nonlocal cebraspe_buf
            if current is None or not cebraspe_buf:
                cebraspe_buf = []
                return
            # Join wrapped lines while keeping approximate start page per numbered topic
            joined_segments: List[tuple[str, int]] = []
            for seg_text, seg_page in cebraspe_buf:
                # Split inline top-level numbered items like "1 Foo. 2 Bar." (avoiding subitems like "1.1")
                parts = re.split(r"(?:(?<=^)|(?<=[\.\;\s]))(?=(?:\d+)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ])", seg_text)
                for part in parts:
                    part = part.strip()
                    if not part:
                        continue
                    if re.match(r"^\d+\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]", part) and not re.match(r"^\d+\.\d+", part):
                        joined_segments.append((part, seg_page))
                    elif joined_segments:
                        prev_t, prev_p = joined_segments[-1]
                        joined_segments[-1] = (f"{prev_t} {part}", prev_p)
                    else:
                        joined_segments.append((part, seg_page))
            for item_text, item_page in joined_segments:
                clean = re.sub(r"\s+", " ", item_text).strip(" .")
                if len(clean) >= 4:
                    current.topics.append((clean[:450], item_page))
                    if not current.common_all or (cebraspe_mode and len(all_positions) == 1):
                        section_specific_topic_positions.update(current.positions)
            cebraspe_buf = []

        def selected(value: str) -> tuple[str, ...]:
            # A plain title resolves only if it is unambiguous in this version of the notice.
            names = known.get(cls.scope_key(value), [])
            return tuple(names) if len(names) == 1 else ()

        def add_topic(value: str, page: int) -> None:
            if current is not None:
                topics = [item.strip(" .") for item in value.split(";") if item.strip(" .")]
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
                if key in {"conteudo programatico", "programa de prova", "conteudo programatico do edital"}:
                    flush_cebraspe()
                    cebraspe_mode = False
                    active, scope, is_common, current, table_header = True, (), False, None, None
                    section_specific_topic_positions.clear()
                    continue
                if re.match(r"^(?:\d+(?:\.\d+)*\s+)?dos objetos de avaliacao\b", key):
                    flush_cebraspe()
                    cebraspe_mode = True
                    single_pos = len(all_positions) == 1
                    active, is_common, current, table_header = True, single_pos, None, None
                    if single_pos:
                        scope = all_positions
                        explicit_scope_positions.update(scope)
                    continue
                if cebraspe_mode and active and (
                    re.match(r"^anexo\s+[ivxlcdm\d]+\b", key)
                    or re.match(r"^(?:diretor|diretora|presidente do concurso|assinado)", key)
                ):
                    flush_cebraspe()
                    completed.update(section_specific_topic_positions)
                    section_specific_topic_positions.clear()
                    cebraspe_mode = False
                    active, scope, current, table_header = False, (), None, None
                    continue
                if cebraspe_mode and active and re.match(r"^(?:\d+(?:\.\d+)*\s+)?conhecimentos (?:basicos|especificos)\b", key):
                    flush_cebraspe()
                    current = None
                    is_common = len(all_positions) == 1
                    if not scope and len(all_positions) == 1:
                        scope = all_positions
                        explicit_scope_positions.update(scope)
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
                            add_topic(row.get("topicos") or row.get("conteudo programatico") or "", page)
                        continue

                if not active or not scope:
                    continue
                label = re.match(r"^disciplina\s*:\s*(.+)$", line, re.I)
                if label:
                    current = ScopedSyllabusBlock(scope, is_common, label.group(1).strip(" ."), page, [])
                    blocks.append(current)
                    continue
                topic = re.match(r"^(?:t[oó]picos?\s*:\s*|[-•]\s+)(.+)$", line, re.I)
                if topic:
                    add_topic(topic.group(1), page)
                    continue
                if cebraspe_mode:
                    if re.match(r"^\(Retificado\b|^https?://|^\d+(?:\.\d+)*\s+", line, re.I) and current is None:
                        continue
                    if re.match(r"^\(Retificado\b|^https?://", line, re.I):
                        continue
                    if re.fullmatch(r"\d{1,3}", line):
                        continue
                    cebraspe_disc = re.match(
                        r"^([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9\s,/()–-]{2,80}):\s*(1\s+.+)$",
                        line,
                    )
                    if cebraspe_disc:
                        flush_cebraspe()
                        disc_name = re.sub(r"\s+", " ", cebraspe_disc.group(1)).strip(" .")
                        current = ScopedSyllabusBlock(scope, is_common, disc_name, page, [])
                        blocks.append(current)
                        cebraspe_buf.append((cebraspe_disc.group(2).strip(), page))
                        continue
                    if current is not None:
                        if re.match(r"^\d+(?:\.\d+)+\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]", line):
                            flush_cebraspe()
                            current = None
                            continue
                        cebraspe_buf.append((line, page))
        flush_cebraspe()
        if cebraspe_mode:
            completed.update(section_specific_topic_positions)
        return blocks, completed.intersection(explicit_scope_positions)

    @classmethod
    def parse_notice_text(cls, pages: List[tuple[int, str]]) -> ParsedNoticeData:
        """
        Extrai de forma estruturada as regras de um edital ou retificação de concurso.
        Sempre associa a página de origem e preenche com 'não informado' dados ausentes.
        """
        full_text = "\n".join([text for _, text in pages])

        # 1. Identificação do Órgão e Concurso
        org_match = re.search(
            r"(?i)(TRIBUNAL DE CONTAS DA UNI[ÃA]O|TRIBUNAL DE CONTAS DO ESTADO [^\n,]+|TRIBUNAL DE JUSTI[ÇC]A|RECEITA FEDERAL|POL[ÍI]CIA FEDERAL|POL[ÍI]CIA CIVIL|MINIST[ÉE]RIO P[ÚU]BLICO|PREFEITURA MUNICIPAL DE [^\n,]+|SECRETARIA DE [^\n,]+|CONSELHO NACIONAL [^\n,]+|UNIVERSIDADE [^\n,]+)",
            full_text,
        )
        organization = org_match.group(1).strip() if org_match else "não informado"

        # 2. Número e Ano do Edital
        notice_num_match = re.search(r"(?i)EDITAL\s*(?:DE ABERTURA)?\s*(?:N[º°o.]?\s*)?(\d+(?:[\d/\-A-Z]*\d+)?)", full_text)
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
        formal_cargo_regex = re.compile(r"(?im)^\s*\d+(?:\.\d+)?\s+DO CARGO DE\s+([^\n;]+)")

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
                    re.match(r"^\s*\d+(?:\.\d+)?\s+DO CARGO DE\s+", line, re.I)
                )
                table_row = "|" in line and title_key in line_key
                if title_key and title_key in line_key and (cargo_heading or table_row):
                    evidence_lines = [line.strip()]
                    if specialty:
                        evidence_lines.extend(
                            following.strip() for following in lines[index + 1:index + 3]
                            if following.strip()
                        )
                    break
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
        seen_disc = set()
        for page_num, page_text in pages:
            m_cp = re.search(r"(?im)^\s*conte[úu]do\s+program[áa]tico\s*:\s*$", page_text or "")
            if not m_cp:
                continue
            tail = (page_text or "")[m_cp.end():]
            for raw_line in tail.splitlines():
                line = raw_line.strip(" \t-•*0123456789.)")
                if not line or len(line) < 4 or len(line) > 120:
                    continue
                if re.match(r"(?i)^(anexo|cap[ií]tulo|se[çc][ãa]o|disposi[çc][õo]es|cronograma|edital|p[áa]gina)\b", line):
                    break
                key = ExamNoticeParserService.scope_key(line)
                if key and key not in seen_disc:
                    seen_disc.add(key)
                    disciplines.append(NoticeDisciplineItem(name=line, topics=[], weight=1.0, question_count=0, source_page=page_num))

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
