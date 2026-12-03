import html


OLIVIO_PDF_LOGO_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 120 120" fill="none" aria-label="OLIVIO AI">
  <circle cx="60" cy="60" r="46" fill="none" stroke="#D6B46A" stroke-width="7"/>
  <path d="M34.5 62.5L52 80L86 38.5" fill="none" stroke="#D6B46A" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="94.5" cy="27.5" r="7.75" fill="#D6B46A" stroke="#142B45" stroke-width="4"/>
</svg>"""


class PDFExportService:
    @staticmethod
    def markdown_to_printable_html(title: str, content_markdown: str, summary_type: str) -> str:
        """
        Converte o resumo em Markdown para um documento HTML institucional OLIVIO AI,
        otimizado para impressão (@media print) e exportação em PDF pelo navegador.
        """
        body_html = html.escape(content_markdown)

        for i in range(4, 0, -1):
            body_html = body_html.replace("#" * i + " ", f"<h{i}>")

        body_html = body_html.replace("\n\n", "</p><p>").replace("\n", "<br/>")

        return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>{html.escape(title)} — OLIVIO AI</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700&display=swap" rel="stylesheet">
  <style>
    @page {{
      size: A4;
      margin: 20mm;
    }}
    body {{
      font-family: 'Inter', system-ui, Arial, sans-serif;
      line-height: 1.6;
      color: #292D32;
      background-color: #FFFFFF;
      max-width: 820px;
      margin: 0 auto;
      padding: 24px;
    }}
    .header {{
      border-bottom: 2px solid #142B45;
      padding-bottom: 14px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }}
    .brand {{
      display: flex;
      align-items: center;
      gap: 12px;
    }}
    .brand-title {{
      font-family: 'Plus Jakarta Sans', 'Inter', system-ui, Arial, sans-serif;
      font-size: 20px;
      font-weight: 700;
      color: #142B45;
      letter-spacing: -0.02em;
      line-height: 1.1;
    }}
    .brand-title span {{
      color: #A9853F;
    }}
    .brand-tagline {{
      font-family: 'Inter', system-ui, Arial, sans-serif;
      font-size: 11.5px;
      font-weight: 500;
      color: #174D3A;
      margin-top: 2px;
    }}
    .type-badge {{
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 600;
      padding: 5px 10px;
      background: #F4F1E8;
      color: #142B45;
      border-radius: 9999px;
      border: 1px solid #D6B46A;
    }}
    h1, h2, h3 {{
      font-family: 'Plus Jakarta Sans', 'Inter', system-ui, Arial, sans-serif;
    }}
    h1 {{ font-size: 24px; font-weight: 700; color: #142B45; margin-top: 0; letter-spacing: -0.02em; }}
    h2 {{ font-size: 18px; font-weight: 700; color: #142B45; border-bottom: 1px solid rgba(20, 43, 69, 0.14); padding-bottom: 6px; margin-top: 24px; }}
    h3 {{ font-size: 15px; font-weight: 600; color: #174D3A; margin-top: 18px; }}
    table {{
      width: 100%;
      border-collapse: collapse;
      margin: 16px 0;
      font-size: 12.5px;
    }}
    th, td {{
      border: 1px solid rgba(20, 43, 69, 0.18);
      padding: 8px 12px;
      text-align: left;
    }}
    th {{
      background-color: #F4F1E8;
      font-weight: 600;
      color: #142B45;
    }}
    .print-bar {{
      margin-bottom: 24px;
      padding: 12px 16px;
      background: #F4F1E8;
      border: 1px solid rgba(214, 180, 106, 0.5);
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }}
    .print-btn {{
      font-family: 'Inter', system-ui, Arial, sans-serif;
      background: #142B45;
      color: #F4F1E8;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
    }}
    .footer {{
      margin-top: 40px;
      border-top: 1px solid rgba(20, 43, 69, 0.16);
      padding-top: 12px;
      font-size: 10.5px;
      color: #5B6470;
      display: flex;
      justify-content: space-between;
    }}
    @media print {{
      body {{ max-width: 100%; padding: 0; }}
      .no-print {{ display: none; }}
    }}
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      {OLIVIO_PDF_LOGO_SVG}
      <div>
        <div class="brand-title">OLIVIO <span>AI</span></div>
        <div class="brand-tagline">Inteligência para conquistar.</div>
      </div>
    </div>
    <div class="type-badge">{html.escape(summary_type.replace('_', ' '))}</div>
  </div>

  <div class="no-print print-bar">
    <span style="font-size: 12.5px; color: #292D32; font-weight: 500;">Documento institucional pronto para impressão ou exportação em PDF (Ctrl+P).</span>
    <button onclick="window.print()" class="print-btn">Imprimir / Salvar PDF</button>
  </div>

  <div class="content">
    <p>{body_html}</p>
  </div>

  <div class="footer">
    <span>OLIVIO AI — Inteligência para conquistar. • olivio.com.br</span>
    <span>Material de estudo personalizado ancorado em fontes oficiais</span>
  </div>
</body>
</html>"""
