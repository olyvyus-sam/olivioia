from pathlib import Path
import pytest
from app.services.document_parser import DocumentParserService


def test_calculate_sha256():
    data = b"Exemplo de conteudo de lei para teste"
    hash1 = DocumentParserService.calculate_sha256(data)
    hash2 = DocumentParserService.calculate_sha256(data)
    assert hash1 == hash2
    assert len(hash1) == 64


def test_semantic_chunking_with_articles():
    sample_law_text = """
Art. 1º Esta lei estabelece normas básicas sobre o processo administrativo federal.

Art. 2º A Administração Pública obedecerá, dentre outros, aos princípios da legalidade, finalidade, motivação, razoabilidade, proporcionalidade, moralidade, ampla defesa, contraditório, segurança jurídica, interesse público e eficiência.
Parágrafo único. Nos processos administrativos serão observados os critérios de atuação conforme a lei e o direito.

Art. 3º O administrado tem os seguintes direitos perante a Administração:
I - ser tratado com respeito pelas autoridades e servidores;
II - ter ciência da tramitação dos processos administrativos em que tenha a condição de interessado.
"""
    pages = [(1, sample_law_text)]
    chunks = DocumentParserService.semantic_chunking(pages, target_chunk_size=300, chunk_overlap=50)

    assert len(chunks) >= 1
    # Verifica que o primeiro chunk preservou o número da página
    assert chunks[0].page_number == 1
    assert chunks[0].token_count_estimate > 0
    # Verifica que a detecção de artigos funcionou
    assert any("Art." in c.text for c in chunks)
