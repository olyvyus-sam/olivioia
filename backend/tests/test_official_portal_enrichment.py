"""Regression tests for official-portal enrichment adapters (SIGRH/UFRN 354 + FGV second portal)."""

from app.services.official_portal_enrichment import (
    parse_generic_official_page,
    parse_sigrh_detail_page,
    parse_sigrh_listing_match,
    parse_sigrh_selecionar_vaga_page,
    reconcile_sigrh_data,
)


SIGRH_LISTING_HTML = """
<html><body>
<table>
  <tr><th>Título</th><th>Vagas</th><th>Inscrições</th><th>Edital</th><th>Situação</th><th></th></tr>
  <tr>
    <td>Processo Seletivo Professor Substituto/Temporário</td>
    <td>36</td>
    <td>11/12/2026 a 23/12/2026</td>
    <td>151/2026</td>
    <td>Aberto</td>
    <td>
      <a href="/publico/concursos/354?previousLink=abertos">Ver</a>
      <a href="/publico/concursos/354/selecionar-vaga">Inscrever-se</a>
    </td>
  </tr>
</table>
</body></html>
"""

SIGRH_DETAIL_PAGE_0 = """
<html><body>
<table>
  <tr><th>Nº do edital</th><th>Data do edital</th><th>Título</th><th>DOU</th><th></th></tr>
  <tr>
    <td>151</td><td>04/12/2026</td>
    <td>EDITAL DE ABERTURA - DOU nº 229, de 07/12/2026 (RETIFICADO EM 15/12/2026)</td>
    <td>07/12/2026</td>
    <td><a href="354/edital/458">Baixar</a></td>
  </tr>
</table>
<table>
  <tr><th>Área</th><th>Cargo</th><th>Unidade</th><th>Total de vagas</th><th>Projeto</th><th></th></tr>
  <tr>
    <td>FILOSOFIA GERAL</td>
    <td>PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO</td>
    <td>DEPARTAMENTO DE FILOSOFIA</td>
    <td>2</td><td>-</td>
    <td><a href="354/vaga/4826/conteudo">PDF</a></td>
  </tr>
  <tr>
    <td>MATEMÁTICA</td>
    <td>PROFESSOR DO ENSINO BASICO, TECNICO E TECNOLOGICO - SUBSTITUTO</td>
    <td>INSTITUTO METROPOLE DIGITAL</td>
    <td>0</td><td>-</td>
    <td><a href="354/vaga/4805/conteudo">PDF</a></td>
  </tr>
  <tr>
    <td>ORTOPEDIA E TRAUMATOLOGIA / INTERNATO</td>
    <td>PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO</td>
    <td>DEPARTAMENTO DE CIRURGIA</td>
    <td>1</td><td>-</td>
    <td></td>
  </tr>
</table>
<table>
  <tr><th>Data de referência</th><th>Denominação</th><th></th></tr>
  <tr><td>15/12/2026</td><td>RETIFICAÇÃO DO EDITAL - DOU nº 235, de 15/12/2026</td><td><a href="354/nota/2535">PDF</a></td></tr>
  <tr><td>21/12/2026</td><td>NOTA INFORMATIVA - ORIENTAÇÃO GRU</td><td><a href="354/nota/2537">PDF</a></td></tr>
</table>
<a href="https://sigrh.ufrn.br/publico/concursos/354?previousLink=abertos&amp;page=0&amp;aba=vagas">1</a>
<a href="https://sigrh.ufrn.br/publico/concursos/354?previousLink=abertos&amp;page=1&amp;aba=vagas">2</a>
<a href="/publico/concursos/354/vaga/4826?previousLink=abertos">Comissão</a>
<a href="/publico/concursos/354/vaga/4805?previousLink=abertos">Comissão</a>
<a href="/publico/concursos/354/vaga/4866?previousLink=abertos">Comissão</a>
</body></html>
"""

SIGRH_DETAIL_PAGE_1 = """
<html><body>
<table>
  <tr><th>Área</th><th>Cargo</th><th>Unidade</th><th>Total de vagas</th><th>Projeto</th><th></th></tr>
  <tr>
    <td>DIREITO ADMINISTRATIVO</td>
    <td>PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO</td>
    <td>DEPARTAMENTO DE DIREITO</td>
    <td>0 / CR</td><td>-</td>
    <td><a href="354/vaga/4900/conteudo">PDF</a></td>
  </tr>
</table>
</body></html>
"""

SIGRH_SELECT_PAGE_0 = """
<html><body>
<table>
  <tr><th>Cargo</th><th>Edital</th><th>Classe da vaga</th><th>Carga horária</th><th>Departamento</th><th>Área do concurso</th><th></th></tr>
  <tr>
    <td>PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO</td>
    <td>151/2026</td><td>Classe A - Assistente</td><td>40H</td>
    <td>Departamento de Filosofia</td><td>FILOSOFIA GERAL</td><td></td>
  </tr>
  <tr>
    <td>PROFESSOR DO ENSINO BASICO, TECNICO E TECNOLOGICO - SUBSTITUTO</td>
    <td>151/2026</td><td>A</td><td>40H</td>
    <td>Instituto Metropole Digital</td><td>MATEMÁTICA</td><td></td>
  </tr>
  <tr>
    <td>PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO</td>
    <td>151/2026</td><td>Classe A - Assistente</td><td>20H</td>
    <td>Departamento de Cirurgia</td><td>ORTOPEDIA E TRAUMATOLOGIA / INTERNATO</td><td></td>
  </tr>
  <tr>
    <td>PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO</td>
    <td>999/2025</td><td>Classe A</td><td>40H</td>
    <td>Outro Departamento</td><td>EDITAL ERRADO</td><td></td>
  </tr>
  <tr>
    <td>PROFESSOR DO MAGISTERIO SUPERIOR - SUBSTITUTO</td>
    <td>151/2026</td><td>Classe A</td><td>40H</td>
    <td>Departamento de Direito</td><td>DIREITO ADMINISTRATIVO</td><td></td>
  </tr>
</table>
</body></html>
"""


def test_sigrh_ufrn_354_pagination_zero_vacancies_conflicts_and_rejection():
    listing = parse_sigrh_listing_match(
        SIGRH_LISTING_HTML,
        "https://sigrh.ufrn.br/publico/concursos/abertos",
        "151/2026",
        2026,
    )
    assert listing is not None
    assert listing["listed_vacancies"] == 36
    assert "/publico/concursos/354" in listing["detail_url"]

    p0 = parse_sigrh_detail_page(
        SIGRH_DETAIL_PAGE_0,
        "https://sigrh.ufrn.br/publico/concursos/354?previousLink=abertos&page=0&aba=vagas",
        "151/2026",
        2026,
    )
    p1 = parse_sigrh_detail_page(
        SIGRH_DETAIL_PAGE_1,
        "https://sigrh.ufrn.br/publico/concursos/354?previousLink=abertos&page=1&aba=vagas",
        "151/2026",
        2026,
    )
    sp0 = parse_sigrh_selecionar_vaga_page(
        SIGRH_SELECT_PAGE_0,
        "https://sigrh.ufrn.br/publico/concursos/354/selecionar-vaga?page=0",
        "151/2026",
        2026,
    )
    # Row with Edital 999/2025 must be rejected!
    assert len(sp0["rejected"]) == 1
    assert "999/2025" in sp0["rejected"][0]["reason"]

    res = reconcile_sigrh_data(
        [p0, p1],
        [sp0],
        listed_vacancies_header=listing["listed_vacancies"],
        detail_url=listing["detail_url"],
    )
    assert res.notice_binding_confirmed is True
    assert res.reconciliation["records_total"] == 4
    assert res.reconciliation["records_with_open_vacancies"] == 2
    assert res.reconciliation["records_zero_vacancies"] == 1
    assert res.reconciliation["records_cr"] == 1
    # Sum of open vacancies is 2 (Filosofia) + 1 (Ortopedia) = 3, NOT 4 records and NOT 36 header!
    assert res.reconciliation["vacancies_direct_sum"] == 3
    assert res.reconciliation["reconciled"] is True
    assert len(res.rejected_records) == 1
    # Must flag both the header mismatch (36 vs 3) and missing syllabus link (4866)!
    conflicts_joined = " ".join(res.reconciliation["conflicts"])
    assert "36" in conflicts_joined
    assert "4866" in conflicts_joined
    # Attachments: EDITAL + RETIFICACAO + NOTA_INFORMATIVA
    kinds = {a.kind for a in res.attachments}
    assert {"EDITAL", "RETIFICACAO", "NOTA_INFORMATIVA"}.issubset(kinds)
    # Provenance present on every accepted record
    for rec in res.records:
        assert rec.edital_binding_confirmed is True
        assert rec.source_url.startswith("https://sigrh.ufrn.br/")
        assert rec.evidence_excerpt


def test_sigrh_rejects_records_without_edital_binding():
    unmatched_html = """
    <html><body>
    <table>
      <tr><th>Área</th><th>Cargo</th><th>Unidade</th><th>Total de vagas</th><th>Projeto</th><th></th></tr>
      <tr><td>QUÍMICA</td><td>PROFESSOR</td><td>IQ</td><td>1</td><td>-</td><td><a href="999/vaga/1/conteudo">PDF</a></td></tr>
    </table>
    </body></html>
    """
    p = parse_sigrh_detail_page(unmatched_html, "https://sigrh.ufrn.br/publico/concursos/999", "151/2026", 2026)
    res = reconcile_sigrh_data([p], [], detail_url="https://sigrh.ufrn.br/publico/concursos/999")
    assert res.notice_binding_confirmed is False
    assert len(res.records) == 0
    assert len(res.rejected_records) == 1
    assert res.inconclusive_reason is not None


def test_fgv_second_official_portal_attachments_and_binding():
    fgv_html = """
    <html><body>
      <a href="#main-content">Pular para o conteúdo principal</a>
      <h1>Concurso Público para a Agência de Águas do Estado de São Paulo - SP Águas</h1>
      <p>Edital nº 01/2026 - SP Águas</p>
      <a href="https://conhecimento.fgv.br/sites/default/files/concursos/1a-retificacao.pdf">1ª Retificação</a>
      <a href="https://conhecimento.fgv.br/sites/default/files/concursos/comunicado-spaguas.pdf">COMUNICADO</a>
      <a href="https://conhecimento.fgv.br/sites/default/files/concursos/edital-spaguas.pdf">Edital (retificado em 17/12/2026)</a>
      <table>
        <tr><th>Cargo</th><th>Área</th><th>Vagas</th><th>Carga horária</th></tr>
        <tr><td>Especialista em Recursos Hídricos</td><td>Engenharia</td><td>5 + CR</td><td>40H</td></tr>
        <tr><td>Analista Administrativo</td><td>Geral</td><td>0</td><td>40H</td></tr>
      </table>
    </body></html>
    """
    res = parse_generic_official_page(
        fgv_html,
        "https://conhecimento.fgv.br/concursos/spaguas26",
        organization="SP Águas",
        notice_number="01/2026",
        year=2026,
        portal_name="fgv",
    )
    assert res.notice_binding_confirmed is True
    assert all("Pular para" not in a.title for a in res.attachments)
    assert {a.kind for a in res.attachments} >= {"RETIFICACAO", "COMUNICADO"}
    assert len(res.records) == 2
    assert res.records[0].vacancies_direct == 5
    assert res.records[0].vacancies_cr is True
    assert res.records[0].vacancy_status == "OPEN"
    assert res.records[1].vacancies_direct == 0
    assert res.records[1].vacancy_status == "ZERO_VACANCIES"

    # Unrelated edital must be rejected as inconclusive!
    wrong = parse_generic_official_page(
        fgv_html,
        "https://conhecimento.fgv.br/concursos/spaguas26",
        organization="Prefeitura de Manaus",
        notice_number="99/2025",
        year=2025,
        portal_name="fgv",
    )
    assert wrong.notice_binding_confirmed is False
    assert len(wrong.records) == 0
    assert wrong.inconclusive_reason is not None


if __name__ == "__main__":
    test_sigrh_ufrn_354_pagination_zero_vacancies_conflicts_and_rejection()
    test_sigrh_rejects_records_without_edital_binding()
    test_fgv_second_official_portal_attachments_and_binding()
    print("ALL_PORTAL_ENRICHMENT_TESTS_PASSED")


def test_selectable_position_parity_and_no_legacy_brand_in_modal():
    from pathlib import Path
    from types import SimpleNamespace
    from app.api.v1.endpoints.context import _is_selectable_position, _position_context_fields

    validated = SimpleNamespace(
        id='1', title='ANALISTA', area='TI', locality='DF',
        validation_status='VALIDATED', education_level='Superior',
        requirements='Graduação', salary_raw='R$ 10.000',
        vacancies_direct=2, vacancies_cr=False, test_stages={},
    )
    portal_ok = SimpleNamespace(
        id='2', title='PROFESSOR', area='FILOSOFIA GERAL', locality='UFRN',
        validation_status='EXTRACTED', education_level='não informado',
        requirements='não informado', salary_raw='não informado',
        vacancies_direct=2, vacancies_cr=False,
        test_stages={'official_portal_provenance': {
            'edital_binding_confirmed': True,
            'vacancy_status': 'OPEN',
            'workload': '40H',
            'source_url': 'https://sigrh.ufrn.br/publico/concursos/354?previousLink=abertos&page=0&aba=vagas',
            'has_syllabus_link': True,
            'syllabus_url': 'https://sigrh.ufrn.br/publico/concursos/354/vaga/4826/conteudo',
        }},
    )
    portal_unbound = SimpleNamespace(
        id='3', title='PROFESSOR', area='DESCONHECIDA', locality='OUTRA',
        validation_status='EXTRACTED', test_stages={},
    )
    legacy = SimpleNamespace(
        id='4', title='LEGADO', area=None, locality=None,
        validation_status='LEGACY_UNVERIFIED', test_stages={},
    )

    assert _is_selectable_position(validated) is True
    assert _is_selectable_position(portal_ok) is True
    assert _is_selectable_position(portal_unbound) is False
    assert _is_selectable_position(legacy) is False

    fields = _position_context_fields(portal_ok)
    assert fields['title'] == 'PROFESSOR — FILOSOFIA GERAL'
    assert fields['vacancies_direct'] == 2
    assert fields['workload'] == '40H'
    assert fields['syllabus_pending'] is True

    # Resolve from this test file so the assertion cannot silently skip in CI/worktrees.
    repo_root = Path(__file__).resolve().parents[2]
    modal_file = repo_root / 'frontend/src/components/modals/select-position-modal.tsx'
    modal_source = modal_file.read_text(encoding='utf-8').lower()
    assert 'olivio ai' not in modal_source
    assert 'buscando cargos e áreas na fonte oficial' in modal_source
    assert 'selecione seu cargo e sua área' in modal_source
    assert 'carga horária' in modal_source
    assert 'permanecerá bloqueada até que o programa oficial desta área seja validado' in modal_source
    assert '/concursos/disponiveis' in modal_source
