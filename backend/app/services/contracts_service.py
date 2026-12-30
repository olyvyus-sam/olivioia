"""
Serviço de Contratação Eletrônica do Moy IA.
Implementa:
- 7 tabelas auditáveis (contract_templates, contract_versions, commercial_offer_snapshots,
  customer_contracts, contract_acceptances, contract_events, contract_documents);
- Modelo contratual único v1.0 com 31 cláusulas completas e preenchimento dinâmico 100% no backend;
- Numeração sequencial atômica OLV-ANO-NNNNNN via PostgreSQL SEQUENCE + código aleatório de verificação;
- Geração automática de PDF A4 (fonte >= 12pt) em diretório privado;
- Integração idempotente com webhook AbacatePay e e-mail transacional via Brevo SMTP 587.
"""
from datetime import datetime, timedelta, timezone
import hashlib
import re
import json
import os
import secrets
from typing import Any, Dict, List, Optional, Tuple
import uuid

from sqlalchemy import select, text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.subscription import SubscriptionPlan
from app.models.user import User
from app.services.contract_pdf import generate_contract_pdf
from app.services.email_service import send_contract_confirmed_email, send_payment_pending_email
from app.services.legal_documents import has_publication_approval, has_unresolved_markers
from app.services.privacy_service import get_active_documents, hash_ip, moy_consent_documents
from app.services.plan_pricing import PIX_DISCOUNT_PERCENTAGES, pix_price_cents

CONTRACTS_STORAGE_DIR = os.path.join(settings.STORAGE_DIR, "contracts")

COMPANY_INFO = {
    "razao_social": settings.BRAND_LEGAL_NAME,
    "nome_fantasia": settings.BRAND_NAME,
    "cnpj": settings.BRAND_CNPJ,
    "endereco": "Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB",
    "email": settings.SUPPORT_EMAIL,
    "site": settings.FRONTEND_BASE_URL.rstrip("/"),
}

PLAN_CONTRACT_CATALOG: Dict[str, Dict[str, Any]] = {
    "TRIMESTRAL": {
        "name": "Plano Trimestral",
        "duration_months": 3,
        "duration_days": 90,
        "modality": "pagamento_unico",
        "modality_label": "Pagamento único por período determinado (3 meses) — sem renovação automática",
        "auto_renew": False,
        "benefits": [
            "1 edital ativo com cronograma e Edital Verticalizado",
            "Banco de questões comentadas, Caderno de Erros automático e Flashcards",
            "Vade Mecum Interativo com marcação de artigos",
            "Simulados cronometrados padrão e resumos em texto e PDF",
            "Tutor Particular IA por texto e acesso ao acervo de questões por banca",
            "2 correções de Redação & Discursivas IA por mês",
        ],
        "limits": {
            "editais_simultaneos": "1 edital ativo",
            "redacoes_ia_mes": "2 correções/mês",
            "questoes_bancadna_mes": "Não incluídas",
            "pausa_30_dias": "Não incluída",
        },
    },
    "SEMESTRAL": {
        "name": "Plano Semestral",
        "duration_months": 6,
        "duration_days": 180,
        "modality": "pagamento_unico",
        "modality_label": "Pagamento único por período determinado (6 meses) — sem renovação automática",
        "auto_renew": False,
        "benefits": [
            "Tudo do Plano Trimestral +",
            "Até 3 editais simultâneos com troca rápida de cargo",
            "Simulados Adaptativos IA focados nas suas lacunas",
            "Raio-X completo da Banca e até 30 questões inéditas BancaDNA por mês",
            "8 correções de Redação IA por mês (nota 0–100 + reescrita)",
            "Mapas Mentais Interativos, Vade Mecum com Flashcards 1-clique e Tutor IA com Voz",
        ],
        "limits": {
            "editais_simultaneos": "Até 3 editais simultâneos",
            "redacoes_ia_mes": "8 correções/mês",
            "questoes_bancadna_mes": "Até 30 por mês",
            "pausa_30_dias": "Não incluída",
        },
    },
    "ANUAL": {
        "name": "Plano Anual",
        "duration_months": 12,
        "duration_days": 365,
        "modality": "pagamento_unico",
        "modality_label": "Pagamento único por período determinado (12 meses) — sem renovação automática",
        "auto_renew": False,
        "benefits": [
            "Tudo do Plano Semestral +",
            "Editais simultâneos ilimitados durante o período contratado",
            "Redação & Provas Discursivas IA: até 60 correções/mês em uso justo",
            "Estúdio Completo: Áudio-Resumos PT-BR, Mapas Mentais e PDF",
            "BancaDNA Completo (até 150 questões inéditas/mês em uso justo), Simulados Adaptativos e Previsão de Nota (IC 95%)",
            "Tutor Particular IA com Voz e prioridade + Direito a 1 pausa de 30 dias pós-prova",
        ],
        "limits": {
            "editais_simultaneos": "Ilimitados (uso justo)",
            "redacoes_ia_mes": "Até 60 correções/mês (uso justo)",
            "questoes_bancadna_mes": "Até 150 por mês (uso justo)",
            "pausa_30_dias": "1 pausa de 30 dias pós-prova incluída",
        },
    },
}

STANDARD_CONTRACT_V1_TEMPLATE = """CONTRATO ELETRÔNICO DE PRESTAÇÃO DE SERVIÇOS DE TECNOLOGIA EDUCACIONAL POR ASSINATURA — Moy IA

CLÁUSULA 1 — IDENTIFICAÇÃO DAS PARTES
CONTRATADA: {{razao_social}}, nome fantasia {{nome_fantasia}}, inscrita no CNPJ sob o nº {{cnpj}}, com endereço empresarial em {{endereco_empresa}}, site oficial {{site_empresa}} e canal de atendimento {{email_empresa}}.
CONTRATANTE: {{nome_contratante}}, inscrito(a) no CPF sob o nº {{cpf_contratante}}, e-mail {{email_contratante}}, identificador interno {{user_id}}.

CLÁUSULA 2 — OBJETO DA CONTRATAÇÃO
O presente contrato tem por objeto a concessão de licença pessoal, limitada, não exclusiva e intransferível de acesso e utilização da plataforma digital de tecnologia educacional Moy IA, acessível em https://olivio.com.br, conforme o plano escolhido e as funcionalidades efetivamente disponibilizadas.

CLÁUSULA 3 — NATUREZA DOS SERVIÇOS
Os serviços prestados têm natureza estritamente tecnológica e educacional, consistindo em ambiente digital de apoio à organização de estudos, prática por questões, simulados, revisões e ferramentas assistidas por inteligência artificial. O Moy IA é iniciativa independente, sem vínculo institucional com bancas examinadoras ou órgãos públicos.

CLÁUSULA 4 — FUNCIONALIDADES DISPONIBILIZADAS
As funcionalidades compreendidas nesta contratação são aquelas especificamente listadas no plano selecionado: {{beneficios_plano}}.

CLÁUSULA 5 — PLANO CONTRATADO
Plano escolhido: {{nome_plano}} (Proposta Comercial nº {{offer_code}}), com limites de utilização: {{limites_plano}}.

CLÁUSULA 6 — VALORES E CONDIÇÕES DE PAGAMENTO
Valor de referência do plano: {{valor_original}}. Desconto concedido: {{desconto_label}}. Valor total efetivo da contratação: {{valor_final}}. Forma de pagamento: {{forma_pagamento}} (processado via gateway AbacatePay).

CLÁUSULA 7 — PERÍODO DE VIGÊNCIA
A vigência do acesso é de {{duracao_meses}} meses ({{duracao_dias}} dias), com início previsto em {{data_inicio}} (ou na efetiva confirmação financeira do pagamento) e término em {{data_termino}}.

CLÁUSULA 8 — RENOVAÇÃO AUTOMÁTICA
Modalidade contratada: {{modalidade_label}}. Renovação automática: {{renovacao_automatica}}. Não haverá cobrança recorrente automática sem prévia informação expressa e aceite do CONTRATANTE.

CLÁUSULA 9 — PARCELAMENTO
Quando disponibilizada a opção de parcelamento em cartão de crédito pelo gateway de pagamento, o valor total e o número de parcelas serão exibidos previamente à confirmação. Na modalidade PIX à vista, o pagamento ocorre em parcela única.

CLÁUSULA 10 — DESCONTOS E CONDIÇÕES PROMOCIONAIS
Eventuais descontos promocionais (incluindo descontos progressivos no PIX) aplicam-se exclusivamente ao período contratado nesta proposta, conforme regras previamente informadas, sem garantia de extensão automática a futuras contratações.

CLÁUSULA 11 — DIREITOS E OBRIGAÇÕES DA CONTRATADA
A CONTRATADA obriga-se a disponibilizar acesso à plataforma conforme o plano contratado, manter medidas razoáveis de segurança da informação, prestar suporte técnico pelo canal suporte@olivio.com.br e respeitar integralmente os direitos do consumidor e a proteção de dados pessoais.

CLÁUSULA 12 — DIREITOS E OBRIGAÇÕES DO CONTRATANTE
O CONTRATANTE obriga-se a fornecer dados verdadeiros e atualizados, utilizar a plataforma de forma pessoal e lícita, manter suas credenciais em sigilo e efetuar o pagamento do valor acordado para ativação do plano.

CLÁUSULA 13 — UTILIZAÇÃO DAS FERRAMENTAS DE INTELIGÊNCIA ARTIFICIAL
A plataforma utiliza modelos de inteligência artificial (incluindo a API Gemini do Google) para análise de editais, geração de questões, resumos, correção de redações e tutoria educacional. O CONTRATANTE não deve inserir senhas, dados bancários ou informações sigilosas de terceiros nos comandos de IA.

CLÁUSULA 14 — LIMITAÇÕES E POSSIBILIDADE DE IMPRECISÕES DA INTELIGÊNCIA ARTIFICIAL
O CONTRATANTE declara ciência de que conteúdos gerados por inteligência artificial podem conter erros, imprecisões ou referências desatualizadas. Informações críticas como editais, retificações, leis, datas de provas e gabaritos devem ser sempre confirmadas nas fontes oficiais do concurso.

CLÁUSULA 15 — AUSÊNCIA DE GARANTIA DE APROVAÇÃO EM CONCURSOS
A utilização do Moy IA constitui ferramenta de apoio aos estudos e NÃO garante aprovação, classificação, nomeação, posse ou obtenção de notas mínimas em concursos públicos ou processos seletivos, sem prejuízo da responsabilidade da CONTRATADA pela regular prestação do serviço contratado.

CLÁUSULA 16 — DISPONIBILIDADE DOS SERVIÇOS
A CONTRATADA empregará esforços contínuos para manter a plataforma disponível, podendo ocorrer interrupções temporárias por manutenção, atualizações ou instabilidades de infraestrutura de terceiros, observados os direitos legais do consumidor em caso de falha relevante na prestação.

CLÁUSULA 17 — MANUTENÇÕES E ATUALIZAÇÕES
Manutenções programadas que possam afetar significativamente o acesso serão comunicadas sempre que possível com antecedência. Melhorias evolutivas poderão ser incorporadas sem ônus adicional durante a vigência já paga.

CLÁUSULA 18 — PROPRIEDADE INTELECTUAL
A marca Moy IA, códigos-fonte, interfaces, metodologias e conteúdos originais pertencem à CONTRATADA. Materiais inseridos pelo CONTRATANTE permanecem sob sua titularidade, autorizando-se apenas o tratamento técnico necessário à execução das funcionalidades solicitadas.

CLÁUSULA 19 — LICENÇA DE UTILIZAÇÃO DA PLATAFORMA
É vedada a revenda, cessão, compartilhamento comercial de credenciais, engenharia reversa ou extração automatizada não autorizada dos conteúdos e bancos de dados da plataforma.

CLÁUSULA 20 — LIMITES DE UTILIZAÇÃO DOS RECURSOS
O uso das ferramentas de inteligência artificial e o número de editais simultâneos observam as cotas transparentes informadas no plano contratado ({{limites_plano}}), visando preservar a estabilidade e a qualidade do serviço para todos os assinantes.

CLÁUSULA 21 — SEGURANÇA DA CONTA
A conta é pessoal e intransferível. O CONTRATANTE deverá comunicar imediatamente a CONTRATADA pelo e-mail suporte@olivio.com.br em caso de suspeita de acesso não autorizado.

CLÁUSULA 22 — CANCELAMENTO
O CONTRATANTE poderá solicitar o cancelamento da assinatura de forma simples e intuitiva na área Minha Assinatura da plataforma ou pelo e-mail suporte@olivio.com.br, recebendo número de protocolo e confirmação.

CLÁUSULA 23 — DIREITO DE ARREPENDIMENTO (ART. 49 DO CDC)
Nos termos do artigo 49 do Código de Defesa do Consumidor (Lei nº 8.078/1990), o CONTRATANTE poderá desistir da contratação eletrônica no prazo legal de 7 (sete) dias corridos, contados da contratação ou do início da disponibilização do serviço, com restituição integral dos valores pagos, sem multas ou penalidades, independentemente da utilização prévia de funcionalidades digitais.

CLÁUSULA 24 — REEMBOLSO
Exercido o direito de arrependimento dentro do prazo de 7 dias, o reembolso integral será processado pelo mesmo meio de pagamento utilizado ou via PIX indicado pelo titular. Após o prazo de 7 dias, eventuais pedidos de restituição observarão a proporcionalidade e a legislação consumerista aplicável, sem restrição a direitos em caso de falha na prestação do serviço.

CLÁUSULA 25 — INADIMPLÊNCIA
O acesso aos recursos pagos depende da confirmação efetiva do pagamento pelo gateway financeiro. Caso o pagamento não seja concluído ou seja estornado, a ativação do plano pago não será concluída ou poderá ser suspensa mediante comunicação.

CLÁUSULA 26 — SUSPENSÃO E ENCERRAMENTO DA ASSINATURA
A CONTRATADA poderá suspender ou encerrar o acesso em casos comprovados de fraude, violação grave das regras de uso ou determinação judicial, garantindo sempre que cabível a comunicação dos motivos e canal de contestação.

CLÁUSULA 27 — PROTEÇÃO DE DADOS PESSOAIS (LGPD)
O tratamento de dados pessoais observa a Lei nº 13.709/2018 (LGPD), o Marco Civil da Internet (Lei nº 12.965/2014) e a Política de Privacidade vigente (versão {{privacy_version}}), disponível em https://olivio.com.br/politica-de-privacidade, bem como os Termos de Uso vigentes (versão {{terms_version}}).

CLÁUSULA 28 — COMUNICAÇÃO ENTRE AS PARTES
As comunicações oficiais, confirmações contratuais e protocolos serão enviados ao e-mail cadastrado pelo CONTRATANTE e disponibilizados na área autenticada da plataforma. O canal oficial da CONTRATADA é suporte@olivio.com.br.

CLÁUSULA 29 — FORMALIZAÇÃO ELETRÔNICA
As partes reconhecem a validade jurídica da contratação eletrônica realizada mediante aceite expresso em ambiente autenticado, nos termos do artigo 10, §2º da Medida Provisória nº 2.200-2/2001, do Código Civil e do Decreto nº 7.962/2013. O registro de integridade SHA-256 assegura a inalterabilidade do texto aceito e não se confunde com assinatura digital ICP-Brasil.

CLÁUSULA 30 — RESOLUÇÃO DE CONFLITOS
Eventuais divergências poderão ser resolvidas prioritariamente pelo canal de atendimento suporte@olivio.com.br ou por meios consensuais, preservado o acesso do consumidor aos órgãos de defesa do consumidor e ao Poder Judiciário.

CLÁUSULA 31 — LEGISLAÇÃO APLICÁVEL E FORO
Este contrato é regido pela legislação brasileira (Lei nº 8.078/1990, Lei nº 10.406/2002, Decreto nº 7.962/2013, Lei nº 12.965/2014, Lei nº 13.709/2018 e MP nº 2.200-2/2001), assegurando-se ao consumidor o direito de propor eventual demanda judicial no foro de seu domicílio."""


def _fmt_brl(cents: int) -> str:
    val = cents / 100.0
    s = f"{val:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {s}"


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


_CONTRACTS_SCHEMA_READY = False


async def ensure_contracts_schema(db: AsyncSession) -> None:
    """Cria as 7 tabelas contratuais e a sequence de numeração OLV-ANO-NNNNNN de forma idempotente."""
    global _CONTRACTS_SCHEMA_READY
    if _CONTRACTS_SCHEMA_READY:
        return

    year = datetime.now(timezone.utc).year
    ddls = [
        f"CREATE SEQUENCE IF NOT EXISTS contract_seq_{year} START 1 INCREMENT 1",
        """
        CREATE TABLE IF NOT EXISTS contract_templates (
            id UUID PRIMARY KEY,
            slug VARCHAR(60) UNIQUE NOT NULL,
            name VARCHAR(255) NOT NULL,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_versions (
            id UUID PRIMARY KEY,
            template_id UUID NOT NULL REFERENCES contract_templates(id),
            version VARCHAR(20) NOT NULL,
            title VARCHAR(255) NOT NULL,
            content_template TEXT NOT NULL,
            content_sha256 VARCHAR(64) NOT NULL,
            change_summary TEXT,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            published_by VARCHAR(120),
            published_at TIMESTAMPTZ NULL,
            effective_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (template_id, version)
        )
        """,
        "ALTER TABLE contract_versions ALTER COLUMN published_at DROP NOT NULL",
        """
        CREATE TABLE IF NOT EXISTS commercial_offer_snapshots (
            id UUID PRIMARY KEY,
            offer_code VARCHAR(40) UNIQUE NOT NULL,
            plan_code VARCHAR(30) NOT NULL,
            plan_name VARCHAR(120) NOT NULL,
            duration_months INTEGER NOT NULL,
            duration_days INTEGER NOT NULL,
            modality VARCHAR(40) NOT NULL,
            auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
            original_price_cents INTEGER NOT NULL,
            discount_percentage INTEGER NOT NULL DEFAULT 0,
            final_price_cents INTEGER NOT NULL,
            payment_method VARCHAR(40) NOT NULL DEFAULT 'PIX (AbacatePay)',
            benefits_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            limits_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            cancellation_rules TEXT NOT NULL,
            withdrawal_rules TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS customer_contracts (
            id UUID PRIMARY KEY,
            contract_number VARCHAR(32) UNIQUE NOT NULL,
            verification_code VARCHAR(64) UNIQUE NOT NULL,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            contract_version_id UUID NOT NULL REFERENCES contract_versions(id),
            contract_version_label VARCHAR(20) NOT NULL,
            offer_snapshot_id UUID NOT NULL REFERENCES commercial_offer_snapshots(id),
            terms_version VARCHAR(20) NOT NULL DEFAULT '1.0',
            privacy_version VARCHAR(20) NOT NULL DEFAULT '1.0',
            contract_status VARCHAR(32) NOT NULL DEFAULT 'awaiting_payment',
            payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
            subscription_status VARCHAR(32) NOT NULL DEFAULT 'inactive',
            rendered_text TEXT NOT NULL,
            content_sha256 VARCHAR(64) NOT NULL,
            external_payment_id VARCHAR(120),
            starts_at TIMESTAMPTZ,
            expires_at TIMESTAMPTZ,
            accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            formalized_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        ALTER TABLE customer_contracts ALTER COLUMN terms_version TYPE VARCHAR(32),
                                      ALTER COLUMN privacy_version TYPE VARCHAR(32)
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_customer_contracts_user
        ON customer_contracts (user_id, created_at DESC)
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_customer_contracts_payment
        ON customer_contracts (external_payment_id)
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_acceptances (
            id UUID PRIMARY KEY,
            contract_id UUID NOT NULL REFERENCES customer_contracts(id) ON DELETE CASCADE,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            contract_version_label VARCHAR(20) NOT NULL,
            offer_snapshot_id UUID NOT NULL REFERENCES commercial_offer_snapshots(id),
            session_id VARCHAR(80),
            content_sha256 VARCHAR(64) NOT NULL,
            checkbox_text TEXT NOT NULL,
            ip_hash VARCHAR(64),
            user_agent VARCHAR(255),
            accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_events (
            id UUID PRIMARY KEY,
            contract_id UUID NOT NULL REFERENCES customer_contracts(id) ON DELETE CASCADE,
            user_id UUID REFERENCES users(id) ON DELETE SET NULL,
            event_type VARCHAR(60) NOT NULL,
            actor VARCHAR(120) NOT NULL DEFAULT 'system',
            details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_documents (
            id UUID PRIMARY KEY,
            contract_id UUID NOT NULL REFERENCES customer_contracts(id) ON DELETE CASCADE,
            filename VARCHAR(180) NOT NULL,
            file_path TEXT NOT NULL,
            file_sha256 VARCHAR(64) NOT NULL,
            size_bytes INTEGER NOT NULL,
            generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
    ]

    for ddl in ddls:
        await db.execute(sa_text(ddl))

    if settings.BRAND_NAME.strip().casefold() == "moy":
        await db.commit()
        _CONTRACTS_SCHEMA_READY = True
        return

    # Seed template & v1.0 padrão (idempotente)
    tpl_id = (
        await db.execute(sa_text("SELECT id FROM contract_templates WHERE slug = 'assinatura-padrao' LIMIT 1"))
    ).scalar_one_or_none()
    if not tpl_id:
        tpl_id = uuid.uuid4()
        await db.execute(
            sa_text("""
                INSERT INTO contract_templates (id, slug, name, is_active)
                VALUES (:id, 'assinatura-padrao', 'Contrato Eletrônico de Prestação de Serviços de Tecnologia Educacional por Assinatura — Moy IA', TRUE)
            """),
            {"id": str(tpl_id)},
        )

    ver_exists = (
        await db.execute(
            sa_text("SELECT id FROM contract_versions WHERE template_id = :tid LIMIT 1"),
            {"tid": str(tpl_id)},
        )
    ).scalar_one_or_none()
    if not ver_exists:
        await db.execute(
            sa_text("""
                INSERT INTO contract_versions
                    (id, template_id, version, title, content_template, content_sha256,
                     change_summary, status, published_by, published_at, effective_at)
                VALUES
                    (:id, :tid, '1.0',
                     'Contrato Eletrônico de Prestação de Serviços de Tecnologia Educacional por Assinatura — Moy IA',
                     :content, :sha,
                     'Versão inicial (1.0) com 31 cláusulas completas em conformidade com CDC, CC, Decreto 7.962/13, Marco Civil, LGPD e MP 2.200-2/01.',
                     'active', 'system', NOW(), NOW())
            """),
            {
                "id": str(uuid.uuid4()),
                "tid": str(tpl_id),
                "content": STANDARD_CONTRACT_V1_TEMPLATE,
                "sha": _sha256(STANDARD_CONTRACT_V1_TEMPLATE),
            },
        )

    await db.commit()
    _CONTRACTS_SCHEMA_READY = True


async def get_active_contract_version(db: AsyncSession) -> Dict[str, Any]:
    await ensure_contracts_schema(db)
    brand_slug = (
        "assinatura-padrao-moy"
        if settings.BRAND_NAME.strip().casefold() == "moy"
        else "assinatura-padrao"
    )
    row = (
        await db.execute(
            sa_text("""
                SELECT cv.id, cv.template_id, cv.version, cv.title, cv.content_template,
                       cv.content_sha256, cv.change_summary, cv.published_at
                FROM contract_versions cv
                JOIN contract_templates ct ON ct.id = cv.template_id
                WHERE cv.status = 'active' AND ct.is_active = TRUE AND ct.slug = :brand_slug AND cv.published_at <= NOW() AND cv.effective_at <= NOW()
                ORDER BY published_at DESC
                LIMIT 1 FOR SHARE OF ct, cv
            """),
            {"brand_slug": brand_slug},
        )
    ).mappings().first()
    if not row:
        raise ValueError("Nenhuma versão contratual ativa encontrada.")
    if _sha256(row["content_template"]) != row["content_sha256"]:
        raise ValueError("Integridade do contrato inválida")
    if brand_slug == "assinatura-padrao-moy" and not has_publication_approval("contract", row["version"], row["content_template"]):
        raise ValueError("Versão contratual sem aprovação para este conteúdo.")
    return dict(row)


def incomplete_contract_template(content: str) -> bool:
    # The standard template defines the fields populated by the rendering service.
    tokens = set(re.findall(r"\{\{[a-z_]+\}\}", STANDARD_CONTRACT_V1_TEMPLATE))
    for token in tokens:
        content = content.replace(token, "")
    return has_unresolved_markers(content)


async def build_dynamic_contract_preview(
    db: AsyncSession,
    user: User,
    plan_code: str,
    *, offer=None, card=None, full_pix=False,
) -> Dict[str, Any]:
    """Monta proposta comercial e texto contratual preenchido exclusivamente com dados validados no backend."""
    code = plan_code.upper().strip()
    if code not in PLAN_CONTRACT_CATALOG:
        raise ValueError("Plano inválido. Escolha TRIMESTRAL, SEMESTRAL ou ANUAL.")

    await ensure_contracts_schema(db)
    if settings.BRAND_NAME.strip().casefold() == "moy":
        legal_docs = await moy_consent_documents(db, checkout=True)
        if not legal_docs:
            raise ValueError("Documentos vigentes para contratação indisponíveis.")
    else:
        legal_docs = await get_active_documents(db)

    active_ver = await get_active_contract_version(db)
    plan_meta = PLAN_CONTRACT_CATALOG[code]
    if settings.BRAND_NAME.strip().casefold() == "moy":
        from app.services.entitlement_service import public_plan_benefits, public_plan_limits

        benefits = public_plan_benefits(code)
        if not benefits:
            raise ValueError("Benefícios do plano indisponíveis.")
        plan_meta = {
            **plan_meta,
            "benefits": benefits,
            "limits": {"condições de uso": "; ".join(public_plan_limits(code))},
        }
    db_plan = (
        await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.code == code))
    ).scalar_one_or_none()
    if not db_plan or not db_plan.is_active:
        raise ValueError("Plano indisponível para contratação.")
    original_cents = int(db_plan.price_cents)
    disc_pct = PIX_DISCOUNT_PERCENTAGES[code]
    final_cents = pix_price_cents(code, original_cents)

    now = datetime.now(timezone.utc)
    if full_pix or card:
        disc_pct = 0
        final_cents = card["total"] if card else original_cents
    method = f"Cartão {card['count']}x (AbacatePay)" if card else "PIX (AbacatePay)"
    ends_at = now + timedelta(days=plan_meta["duration_days"])
    offer_code = offer or f"PROP-{now.strftime('%Y%m%d')}-{secrets.token_hex(3).upper()}"
    terms_ver = legal_docs.get("terms_of_use", {}).get("version", "1.0")
    privacy_ver = legal_docs.get("privacy_policy", {}).get("version", "1.0")

    limits_str = "; ".join(f"{k.replace('_', ' ')}: {v}" for k, v in plan_meta["limits"].items())
    benefits_str = "; ".join(plan_meta["benefits"])

    replacements = {
        "{{razao_social}}": COMPANY_INFO["razao_social"],
        "{{nome_fantasia}}": COMPANY_INFO["nome_fantasia"],
        "{{cnpj}}": COMPANY_INFO["cnpj"],
        "{{endereco_empresa}}": COMPANY_INFO["endereco"],
        "{{email_empresa}}": COMPANY_INFO["email"],
        "{{site_empresa}}": COMPANY_INFO["site"],
        "{{nome_contratante}}": user.full_name,
        "{{cpf_contratante}}": user.cpf or "Não informado no cadastro",
        "{{email_contratante}}": user.email,
        "{{user_id}}": str(user.id),
        "{{nome_plano}}": plan_meta["name"],
        "{{offer_code}}": offer_code,
        "{{beneficios_plano}}": benefits_str,
        "{{limites_plano}}": limits_str,
        "{{valor_original}}": _fmt_brl(original_cents),
        "{{desconto_label}}": f"{disc_pct}% OFF no PIX" if disc_pct else "Sem desconto",
        "{{valor_final}}": _fmt_brl(final_cents),
        "{{forma_pagamento}}": method,
        "{{duracao_meses}}": str(plan_meta["duration_months"]),
        "{{duracao_dias}}": str(plan_meta["duration_days"]),
        "{{data_inicio}}": now.strftime("%d/%m/%Y"),
        "{{data_termino}}": ends_at.strftime("%d/%m/%Y"),
        "{{modalidade_label}}": plan_meta["modality_label"],
        "{{renovacao_automatica}}": "NÃO (pagamento único por período determinado)",
        "{{terms_version}}": terms_ver,
        "{{privacy_version}}": privacy_ver,
    }

    template = active_ver["content_template"]
    if settings.BRAND_NAME.strip().casefold() == "moy":
        if incomplete_contract_template(template):
            raise ValueError("Contrato com marcadores pendentes.")
        rendered = re.sub(r"\{\{[a-z_]+\}\}", lambda m: replacements[m.group()], template)
        for kind, doc in legal_docs.items():
            rendered += (f"\n\n{doc['title']} — {doc['identifier']}\n"
                         f"{kind} | {doc['id']} | {doc['version']} | SHA-256 {doc['content_sha256']}\n"
                         f"{doc['content_markdown']}")
    else:
        rendered = template
        for placeholder, val in replacements.items():
            rendered = rendered.replace(placeholder, val)

    return {
        "offer_code": offer_code,
        "plan_code": code,
        "plan_name": plan_meta["name"],
        "duration_months": plan_meta["duration_months"],
        "duration_days": plan_meta["duration_days"],
        "modality": plan_meta["modality"],
        "modality_label": plan_meta["modality_label"],
        "auto_renew": plan_meta["auto_renew"],
        "original_price_cents": original_cents,
        "original_price_formatted": _fmt_brl(original_cents),
        "discount_percentage": disc_pct,
        "final_price_cents": final_cents,
        "final_price_formatted": _fmt_brl(final_cents),
        "payment_method": method,
        "benefits": plan_meta["benefits"],
        "limits": plan_meta["limits"],
        "starts_at": now.isoformat(),
        "expires_at": ends_at.isoformat(),
        "contract_version_id": str(active_ver["id"]),
        "contract_version": active_ver["version"],
        "contract_title": active_ver["title"],
        "integrated_document_ids": {k: str(d["id"]) for k, d in legal_docs.items() if "id" in d},
        "terms_version": terms_ver,
        "privacy_version": privacy_ver,
        "rendered_text": rendered,
        "content_sha256": _sha256(rendered),
        "cancellation_rules": "Cancelamento disponível a qualquer momento na área Minha Assinatura, com registro de protocolo e sem renovação automática; reembolso manual controlado.",
        "withdrawal_rules": "Direito de arrependimento em 7 dias corridos (Art. 49 do CDC) com reembolso integral sem multas.",
        "milestones": {
            "accepted_at": now.isoformat(),
            "proposed_starts_at": now.isoformat(),
            "proposed_expires_at": ends_at.isoformat(),
            "access_period_starts_on_payment_confirmation": True,
            "note": "Datas do preview são estimativas; a vigência efetiva inicia na confirmação financeira.",
        },
        "card_pilot_enabled": False,
        "legal_documents_status": {
            k: {"version": v.get("version"), "status": "active"} for k, v in legal_docs.items()
        },
    }


async def generate_next_contract_number(db: AsyncSession) -> str:
    year = datetime.now(timezone.utc).year
    await db.execute(sa_text(f"CREATE SEQUENCE IF NOT EXISTS contract_seq_{year} START 1 INCREMENT 1"))
    seq_val = (await db.execute(sa_text(f"SELECT nextval('contract_seq_{year}')"))).scalar_one()
    from app.core.config import settings as _settings
    prefix = "MOY" if (_settings.BRAND_NAME.strip().upper() == "MOY" or _settings.MOY_CONTRACT_ACTIVE) else "OLV"
    return f"{prefix}-{year}-{int(seq_val):06d}"


async def create_and_persist_contract(
    db: AsyncSession,
    user: User,
    plan_code: str,
    ip_address: Optional[str],
    user_agent: Optional[str],
    session_id: Optional[str] = None,
    external_payment_id: Optional[str] = None,
    preview=None,
) -> Dict[str, Any]:
    """Cria snapshot comercial, gera número OLV-ANO-NNNNNN, registra aceite eletrônico e gera PDF A4 privado."""
    preview = preview or await build_dynamic_contract_preview(db, user, plan_code)
    contract_number = await generate_next_contract_number(db)
    verification_code = secrets.token_urlsafe(18)
    now = datetime.now(timezone.utc)

    snapshot_id = uuid.uuid4()
    await db.execute(
        sa_text("""
            INSERT INTO commercial_offer_snapshots
                (id, offer_code, plan_code, plan_name, duration_months, duration_days, modality,
                 auto_renew, original_price_cents, discount_percentage, final_price_cents,
                 payment_method, benefits_json, limits_json, cancellation_rules, withdrawal_rules)
            VALUES
                (:id, :code, :pcode, :pname, :dm, :dd, :mod, :ar, :orig, :disc, :final,
                 :pm, CAST(:ben AS jsonb), CAST(:lim AS jsonb), :canc, :withd)
        """),
        {
            "id": str(snapshot_id),
            "code": preview["offer_code"],
            "pcode": preview["plan_code"],
            "pname": preview["plan_name"],
            "dm": preview["duration_months"],
            "dd": preview["duration_days"],
            "mod": preview["modality"],
            "ar": preview["auto_renew"],
            "orig": preview["original_price_cents"],
            "disc": preview["discount_percentage"],
            "final": preview["final_price_cents"],
            "pm": preview["payment_method"],
            "ben": json.dumps(preview["benefits"], ensure_ascii=False),
            "lim": json.dumps(preview["limits"], ensure_ascii=False),
            "canc": preview["cancellation_rules"],
            "withd": preview["withdrawal_rules"],
        },
    )

    contract_id = uuid.uuid4()
    starts_dt = datetime.fromisoformat(preview["starts_at"])
    expires_dt = datetime.fromisoformat(preview["expires_at"])

    await db.execute(
        sa_text("""
            INSERT INTO customer_contracts
                (id, contract_number, verification_code, user_id, contract_version_id,
                 contract_version_label, offer_snapshot_id, terms_version, privacy_version,
                 contract_status, payment_status, subscription_status, rendered_text,
                 content_sha256, external_payment_id, starts_at, expires_at, accepted_at)
            VALUES
                (:id, :cnum, :vcode, :uid, :cvid, :cver, :osid, :tver, :pver,
                 'awaiting_payment', 'pending', 'inactive', :rtext, :sha, :epid, :st, :ex, :acc)
        """),
        {
            "id": str(contract_id),
            "cnum": contract_number,
            "vcode": verification_code,
            "uid": str(user.id),
            "cvid": preview["contract_version_id"],
            "cver": preview["contract_version"],
            "osid": str(snapshot_id),
            "tver": preview["terms_version"],
            "pver": preview["privacy_version"],
            "rtext": preview["rendered_text"],
            "sha": preview["content_sha256"],
            "epid": external_payment_id,
            "st": starts_dt,
            "ex": expires_dt,
            "acc": now,
        },
    )

    await db.execute(
        sa_text("""
            INSERT INTO contract_acceptances
                (id, contract_id, user_id, contract_version_label, offer_snapshot_id,
                 session_id, content_sha256, checkbox_text, ip_hash, user_agent, accepted_at)
            VALUES
                (:id, :cid, :uid, :cver, :osid, :sid, :sha, :cbtext, :iph, :ua, :acc)
        """),
        {
            "id": str(uuid.uuid4()),
            "cid": str(contract_id),
            "uid": str(user.id),
            "cver": preview["contract_version"],
            "osid": str(snapshot_id),
            "sid": (session_id or "")[:80] or None,
            "sha": preview["content_sha256"],
            "cbtext": (
                "Li e aceito o Contrato de Prestação de Serviços da MOY (Mind Over Yesterday) e estou de acordo com as condições do plano selecionado."
                if "MOY" in str(preview["contract_version"])
                else "Li e aceito o Contrato de Prestação de Serviços do Moy IA e estou de acordo com as condições do plano selecionado."
            ),
            "iph": hash_ip(ip_address),
            "ua": (user_agent or "")[:250] or None,
            "acc": now,
        },
    )

    await db.execute(
        sa_text("""
            INSERT INTO contract_events (id, contract_id, user_id, event_type, actor, details_json)
            VALUES (:id, :cid, :uid, 'CONTRACT_ACCEPTED_AWAITING_PAYMENT', :actor, CAST(:det AS jsonb))
        """),
        {
            "id": str(uuid.uuid4()),
            "cid": str(contract_id),
            "uid": str(user.id),
            "actor": user.email,
            "det": json.dumps({"contract_number": contract_number, "plan_code": preview["plan_code"], "external_payment_id": external_payment_id,
                                "content_sha256": preview["content_sha256"], "document_ids": preview.get("integrated_document_ids", {})}),
        },
    )

    # Gerar PDF A4 privado imediatamente
    from app.core.config import settings as _settings
    brand_tag = "MOY" if (_settings.BRAND_NAME.strip().upper() == "MOY" or _settings.MOY_CONTRACT_ACTIVE) else "OlivioAI"
    filename = f"Contrato_{brand_tag}_{contract_number}.pdf"
    pdf_path = os.path.join(CONTRACTS_STORAGE_DIR, filename)
    summary_rows = [
        ("Contratada", f"{COMPANY_INFO['razao_social']} (MOY) — CNPJ {COMPANY_INFO['cnpj']}"),
        ("Contratante", f"{user.full_name} — CPF {user.cpf or 'Não informado'} — {user.email}"),
        ("Plano Contratado", f"{preview['plan_name']} ({preview['duration_months']} meses)"),
        ("Modalidade / Renovação", preview["modality_label"]),
        ("Valor Total", f"{preview['final_price_formatted']} (Valor base {preview['original_price_formatted']})"),
        ("Forma de Pagamento", preview["payment_method"]),
        ("Vigência Prevista", f"{starts_dt.strftime('%d/%m/%Y')} a {expires_dt.strftime('%d/%m/%Y')}"),
        ("Proposta Comercial", preview["offer_code"]),
        ("Arrependimento (CDC)", "7 dias corridos com reembolso integral (Art. 49 do CDC)"),
    ]
    pdf_meta = generate_contract_pdf(
        output_path=pdf_path,
        contract_number=contract_number,
        contract_version=preview["contract_version"],
        verification_code=verification_code,
        content_sha256=preview["content_sha256"],
        rendered_text=preview["rendered_text"],
        summary_rows=summary_rows,
        acceptance_info={"accepted_at": now.strftime("%d/%m/%Y %H:%M:%S UTC")},
    )

    await db.execute(
        sa_text("""
            INSERT INTO contract_documents (id, contract_id, filename, file_path, file_sha256, size_bytes)
            VALUES (:id, :cid, :fn, :fp, :fsha, :sz)
        """),
        {
            "id": str(uuid.uuid4()),
            "cid": str(contract_id),
            "fn": pdf_meta["filename"],
            "fp": pdf_meta["file_path"],
            "fsha": pdf_meta["file_sha256"],
            "sz": pdf_meta["size_bytes"],
        },
    )
    await db.commit()

    # E-mail transacional não bloqueante (pagamento pendente)
    if external_payment_id:
        send_payment_pending_email(
        to_email=user.email,
        user_name=user.full_name,
        plan_name=preview["plan_name"],
        amount_formatted=preview["final_price_formatted"],
        contract_number=contract_number,
    )

    return {
        "contract_id": str(contract_id),
        "contract_number": contract_number,
        "verification_code": verification_code,
        "content_sha256": preview["content_sha256"],
        "pdf_filename": pdf_meta["filename"],
        "contract_status": "awaiting_payment",
        "payment_status": "pending",
        "plan_name": preview["plan_name"],
        "final_price_formatted": preview["final_price_formatted"],
    }


async def finalize_contract_on_payment_confirmed(
    db: AsyncSession,
    external_payment_id: str,
    *, schema_ready: bool = False,
) -> Optional[str]:
    """Chamado de forma idempotente pelo webhook AbacatePay ao confirmar pagamento."""
    if not schema_ready:
        await ensure_contracts_schema(db)
    row = (
        await db.execute(
            sa_text("""
                SELECT c.id, c.contract_number, c.user_id, c.contract_status,
                       c.payment_status, c.starts_at, c.expires_at,
                       o.plan_name, o.duration_months, o.duration_days,
                       o.final_price_cents, u.email, u.full_name
                FROM customer_contracts c
                JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id
                JOIN users u ON u.id = c.user_id
                WHERE c.external_payment_id = :epid
                LIMIT 1
                FOR UPDATE OF c
            """),
            {"epid": external_payment_id},
        )
    ).mappings().first()

    if not row:
        return None
    if row["contract_status"] == "active":
        return row["contract_number"]
    if str(row.get("payment_status") or "").lower() in {
        "refunded", "chargeback", "disputed_lost", "failed", "cancelled", "canceled"
    }:
        return None

    now = datetime.now(timezone.utc)
    duration_days = int(row.get("duration_days") or int(row["duration_months"]) * 30)
    effective_expires_at = now + timedelta(days=duration_days)
    await db.execute(
        sa_text("""
            UPDATE customer_contracts
            SET contract_status = 'active',
                payment_status = 'confirmed',
                subscription_status = 'active',
                starts_at = :now,
                expires_at = :expires_at,
                formalized_at = COALESCE(formalized_at, :now),
                updated_at = :now
            WHERE id = :cid
              AND payment_status NOT IN ('refunded','chargeback','disputed_lost','failed','cancelled','canceled')
        """),
        {"now": now, "expires_at": effective_expires_at, "cid": str(row["id"])},
    )
    await db.execute(
        sa_text("""
            INSERT INTO contract_events (id, contract_id, user_id, event_type, actor, details_json)
            VALUES (:id, :cid, :uid, 'PAYMENT_CONFIRMED_CONTRACT_FORMALIZED', 'abacatepay_webhook', CAST(:det AS jsonb))
        """),
        {
            "id": str(uuid.uuid4()),
            "cid": str(row["id"]),
            "uid": str(row["user_id"]),
            "det": json.dumps(
                {
                    "external_payment_id": external_payment_id,
                    "provisional_contract_starts_at": row.get("starts_at").isoformat() if row.get("starts_at") and hasattr(row.get("starts_at"), "isoformat") else None,
                    "payment_confirmed_at": now.isoformat(),
                    "effective_starts_at": now.isoformat(),
                    "effective_expires_at": effective_expires_at.isoformat(),
                    "provisional_starts_at": row.get("starts_at").isoformat() if row.get("starts_at") and hasattr(row.get("starts_at"), "isoformat") else None,
                    "provisional_expires_at": row.get("expires_at").isoformat() if row.get("expires_at") and hasattr(row.get("expires_at"), "isoformat") else None,
                    "duration_days": duration_days,
                }
            ),
        },
    )
    await db.commit()

    send_contract_confirmed_email(
        to_email=row["email"],
        user_name=row["full_name"],
        plan_name=row["plan_name"],
        period_label=f"{row['duration_months']} meses",
        amount_formatted=_fmt_brl(int(row["final_price_cents"])),
        contract_number=row["contract_number"],
    )
    return row["contract_number"]


# ==============================================================================
# MODELO VERSIONADO 1.0-MOY (HOMOLOGAÇÃO — INATIVO ATÉ APROVAÇÃO FINAL)
# Preserva STANDARD_CONTRACT_V1_TEMPLATE (Moy IA v1.0) e seu SHA-256 intactos.
# ==============================================================================

MOY_CLAUSE_13_FINAL = (
    "A plataforma disponibiliza recursos de inteligência artificial sob a marca MOY IA "
    "para análise de editais, geração de questões, resumos, correção de redações e apoio "
    "pedagógico em concursos públicos brasileiros. Conforme a funcionalidade e a disponibilidade "
    "operacional, documentos, trechos e instruções necessários à prestação dessas ferramentas "
    "podem ser processados em infraestrutura local dedicada e/ou por provedores especializados "
    "de inteligência artificial contratados. O tratamento observará a minimização de dados "
    "pessoais e a Política de Privacidade vigente em https://moy.ia.br/politica-de-privacidade-moy. "
    "O CONTRATANTE não deve inserir "
    "senhas, dados bancários ou informações sigilosas de terceiros nos comandos de IA."
)

def build_moy_v1_contract_template() -> str:
    """Deriva a minuta 1.0-MOY a partir de v1.0 sem alterar o template histórico da Moy IA."""
    tpl = STANDARD_CONTRACT_V1_TEMPLATE
    tpl = tpl.replace("Moy IA", "MOY")
    tpl = tpl.replace("Moy IA", "MOY")
    tpl = tpl.replace("suporte@olivio.com.br", "suporte@moy.ia.br")
    tpl = tpl.replace(
        "https://olivio.com.br/politica-de-privacidade",
        "https://moy.ia.br/politica-de-privacidade-moy",
    )
    tpl = tpl.replace("https://olivio.com.br", "https://moy.ia.br")
    old_c13 = (
        "A plataforma utiliza modelos de inteligência artificial (incluindo a API Gemini do Google) "
        "para análise de editais, geração de questões, resumos, correção de redações e tutoria educacional. "
        "O CONTRATANTE não deve inserir senhas, dados bancários ou informações sigilosas de terceiros nos comandos de IA."
    )
    if old_c13 in tpl:
        tpl = tpl.replace(old_c13, MOY_CLAUSE_13_FINAL)
    return tpl


STANDARD_CONTRACT_MOY_V1_TEMPLATE = build_moy_v1_contract_template()

# ==============================================================================
# MINUTA 1.1-MOY-DRAFT (RASCUNHO D2.1 — NÃO PUBLICAR)
# Preserva integralmente 1.0-MOY e seu SHA-256. Contém [DEFINIR] para bloquear
# ativação administrativa enquanto decisões humanas/jurídicas estiverem abertas.
# ==============================================================================

MOY_CONTRACT_V1_1_DRAFT_VERSION = "1.1-MOY-DRAFT"
MOY_CONTRACT_V1_1_DRAFT_TITLE = (
    "Contrato Eletrônico de Prestação de Serviços de Tecnologia Educacional "
    "por Período Determinado — MOY (Rascunho 1.1-MOY-DRAFT)"
)
MOY_CONTRACT_V1_1_DRAFT_SUMMARY = (
    "Rascunho D2.1: remove canal proposto não homologado do corpo do contrato, "
    "troca 'por assinatura' por 'por período determinado', unifica URLs canônicas "
    "e remete à Política de Cancelamento e Reembolso; preserva 1.0-MOY."
)
MOY_CONTRACT_V1_1_DRAFT_NOTICE = (
    "RASCUNHO NÃO PUBLICADO — pendente de aprovação do proprietário e revisão jurídica. "
    "[DEFINIR: canal oficial de atendimento, DPO/retenção, prazos operacionais de "
    "reembolso, marco inicial do arrependimento e regra pós-7 dias.]\n\n"
)


def build_moy_v1_1_contract_draft_template() -> str:
    """Deriva a minuta 1.1-MOY-DRAFT de 1.0-MOY sem alterar o template 1.0-MOY."""
    tpl = STANDARD_CONTRACT_MOY_V1_TEMPLATE
    tpl = tpl.replace(
        "CONTRATO ELETRÔNICO DE PRESTAÇÃO DE SERVIÇOS DE TECNOLOGIA EDUCACIONAL POR ASSINATURA — MOY",
        "CONTRATO ELETRÔNICO DE PRESTAÇÃO DE SERVIÇOS DE TECNOLOGIA EDUCACIONAL POR PERÍODO DETERMINADO — MOY",
    )
    tpl = tpl.replace("MOY IA", "MOY")
    tpl = tpl.replace("suporte@moy.ia.br", "{{email_empresa}}")
    tpl = tpl.replace(
        "https://moy.ia.br/politica-de-privacidade-moy",
        "https://moy.ia.br/politica-de-privacidade",
    )
    tpl = tpl.replace(
        "O CONTRATANTE poderá solicitar o cancelamento da assinatura de forma simples e intuitiva na área Minha Assinatura da plataforma ou pelo e-mail {{email_empresa}}, recebendo número de protocolo e confirmação.",
        "O CONTRATANTE poderá solicitar o cancelamento na área Minha Assinatura da plataforma ou pelo canal oficial {{email_empresa}}, recebendo número de protocolo. A solicitação é registrada e analisada no fluxo administrativo controlado, observadas a Política de Cancelamento e Reembolso e a legislação consumerista.",
    )
    tpl = tpl.replace(
        "bem como os Termos de Uso vigentes (versão {{terms_version}}).",
        "bem como os Termos de Uso vigentes (versão {{terms_version}}) e a Política de Cancelamento e Reembolso vigente.",
    )
    return MOY_CONTRACT_V1_1_DRAFT_NOTICE + tpl


MOY_CONTRACT_V1_1_DRAFT_TEMPLATE = build_moy_v1_1_contract_draft_template()
MOY_CONTRACT_V1_1_DRAFT_SHA256 = _sha256(MOY_CONTRACT_V1_1_DRAFT_TEMPLATE)


async def seed_moy_contract_v1_1_draft(db: AsyncSession) -> Dict[str, Any]:
    """Semeia idempotentemente o rascunho 1.1-MOY-DRAFT sem ativar nem alterar 1.0-MOY."""
    await ensure_contracts_schema(db)
    t_row = (
        await db.execute(
            sa_text("SELECT id FROM contract_templates WHERE slug = 'assinatura-padrao-moy' LIMIT 1")
        )
    ).mappings().first()
    if not t_row:
        await seed_moy_contract_version(db, activate=False)
        t_row = (
            await db.execute(
                sa_text("SELECT id FROM contract_templates WHERE slug = 'assinatura-padrao-moy' LIMIT 1")
            )
        ).mappings().first()
    if not t_row:
        raise ValueError("Template contratual MOY não encontrado.")
    template_id = t_row["id"]
    sha = MOY_CONTRACT_V1_1_DRAFT_SHA256
    v_row = (
        await db.execute(
            sa_text(
                "SELECT id, version, content_template, content_sha256, status FROM contract_versions "
                "WHERE template_id = :tid AND version = :ver LIMIT 1"
            ),
            {"tid": template_id, "ver": MOY_CONTRACT_V1_1_DRAFT_VERSION},
        )
    ).mappings().first()
    if v_row:
        if v_row["content_sha256"] != sha or _sha256(v_row["content_template"]) != sha:
            raise ValueError("Versão 1.1-MOY-DRAFT divergente. Rascunho preservado sem sobrescrita.")
        return {
            "id": str(v_row["id"]),
            "version": v_row["version"],
            "content_sha256": sha,
            "status": v_row["status"],
            "is_active": False,
        }
    ver_id = uuid.uuid4()
    await db.execute(
        sa_text(
            """
            INSERT INTO contract_versions
                (id, template_id, version, title, content_template, content_sha256,
                 change_summary, status, published_by)
            VALUES
                (:id, :tid, :ver, :title, :content, :sha, :summary, 'draft', NULL)
            """
        ),
        {
            "id": str(ver_id),
            "tid": template_id,
            "ver": MOY_CONTRACT_V1_1_DRAFT_VERSION,
            "title": MOY_CONTRACT_V1_1_DRAFT_TITLE,
            "content": MOY_CONTRACT_V1_1_DRAFT_TEMPLATE,
            "sha": sha,
            "summary": MOY_CONTRACT_V1_1_DRAFT_SUMMARY,
        },
    )
    await db.commit()
    return {
        "id": str(ver_id),
        "version": MOY_CONTRACT_V1_1_DRAFT_VERSION,
        "content_sha256": sha,
        "status": "draft",
        "is_active": False,
    }


async def seed_moy_contract_version(db: AsyncSession, activate: bool = False) -> Dict[str, Any]:
    """
    Cadastra a versão 1.0-MOY em contract_templates / contract_versions.
    Por padrão o template fica inativo e a versão em rascunho.
    Nunca altera ou desativa o template histórico 'assinatura-padrao' (Moy IA v1.0).
    """
    if activate and not has_publication_approval("contract", "1.0-MOY", STANDARD_CONTRACT_MOY_V1_TEMPLATE):
        raise ValueError("Ativação sem aprovação para este conteúdo.")
    await ensure_contracts_schema(db)
    t_row = (
        await db.execute(
            sa_text("SELECT id FROM contract_templates WHERE slug = 'assinatura-padrao-moy' LIMIT 1")
        )
    ).mappings().first()
    if t_row:
        template_id = t_row["id"]
        if activate and await db.scalar(sa_text("SELECT id FROM contract_versions WHERE template_id=:id AND status='active' AND version!='1.0-MOY'"), {"id":template_id}):
            raise ValueError("Outra versão MOY já está ativa.")
        if activate:
            await db.execute(
                sa_text("UPDATE contract_templates SET is_active = TRUE WHERE id = :id"),
                {"id": template_id},
            )
    else:
        template_id = uuid.uuid4()
        await db.execute(
            sa_text(
                """
                INSERT INTO contract_templates (id, slug, name, is_active)
                VALUES (:id, 'assinatura-padrao-moy', 'Contrato Padrão MOY (Homologação)', :active)
                """
            ),
            {"id": template_id, "active": bool(activate)},
        )

    v_row = (
        await db.execute(
            sa_text(
                "SELECT id, version, content_template, content_sha256, status FROM contract_versions "
                "WHERE template_id = :tid AND version = '1.0-MOY' LIMIT 1"
            ),
            {"tid": template_id},
        )
    ).mappings().first()
    sha = _sha256(STANDARD_CONTRACT_MOY_V1_TEMPLATE)
    if v_row and (v_row["content_sha256"] != sha or _sha256(v_row["content_template"]) != sha):
        raise ValueError("Versão 1.0-MOY divergente. Publicação interrompida.")
    if not v_row:
        ver_id = uuid.uuid4()
        await db.execute(
            sa_text(
                """
                INSERT INTO contract_versions
                    (id, template_id, version, title, content_template, content_sha256,
                     change_summary, status, published_by)
                VALUES
                    (:id, :tid, '1.0-MOY',
                     'Contrato Eletrônico de Assinatura — MOY (Minuta 1.0-MOY)',
                     :content, :sha, 'Minuta comercial MOY 1.0-MOY', :version_status, 'system')
                """
            ),
            {
                "id": ver_id,
                "tid": template_id,
                "content": STANDARD_CONTRACT_MOY_V1_TEMPLATE,
                "sha": sha,
                "version_status": "active" if activate else "draft",
            },
        )
        if activate:
            await db.execute(sa_text("UPDATE contract_versions SET published_at=now() WHERE id=:id"), {"id":ver_id})
        await db.commit()
        return {"id": str(ver_id), "version": "1.0-MOY", "content_sha256": sha, "is_active": bool(activate)}
    if activate:
        await db.execute(
            sa_text("UPDATE contract_versions SET status = 'active', published_at=COALESCE(published_at,now()) WHERE id = :id"),
            {"id": v_row["id"]},
        )
        await db.commit()
    return {
        "id": str(v_row["id"]),
        "version": v_row["version"],
        "content_sha256": v_row["content_sha256"],
        "is_active": bool(activate or v_row["status"] == "active"),
    }
