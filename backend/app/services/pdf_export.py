import html


class PDFExportService:
    @staticmethod
    def markdown_to_printable_html(title: str, content_markdown: str, summary_type: str) -> str:
        """
        Converte o resumo em Markdown para um documento HTML profissional,
        otimizado para impressão (@media print) e exportação em PDF pelo navegador.
        """
        # Converte títulos simples em tags HTML para visualização imediata
        body_html = html.escape(content_markdown)

        # Trata cabeçalhos
        for i in range(4, 0, -1):
            pattern = "#" * i + r" (.*?)(?:\n|$)"
            body_html = body_html.replace("#" * i + " ", f"<h{i}>")

        # Converte quebras de linha em parágrafos
        body_html = body_html.replace("\n\n", "</p><p>").replace("\n", "<br/>")

        return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>{html.escape(title)}</title>
  <style>
    @page {{
      size: A4;
      margin: 20mm;
    }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      line-height: 1.6;
      color: #1e293b;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
    }}
    .header {{
      border-bottom: 2px solid #2563eb;
      padding-bottom: 12px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }}
    .logo {{
      font-size: 18px;
      font-weight: 800;
      color: #2563eb;
    }}
    .type-badge {{
      font-size: 11px;
      text-transform: uppercase;
      font-weight: 700;
      padding: 4px 8px;
      background: #eff6ff;
      color: #1d4ed8;
      border-radius: 4px;
      border: 1px solid #bfdbfe;
    }}
    h1 {{ font-size: 22px; color: #0f172a; margin-top: 0; }}
    h2 {{ font-size: 17px; color: #1e40af; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-top: 24px; }}
    h3 {{ font-size: 14px; color: #334155; margin-top: 16px; }}
    table {{
      width: 100%;
      border-collapse: collapse;
      margin: 16px 0;
      font-size: 12px;
    }}
    th, td {{
      border: 1px solid #cbd5e1;
      padding: 8px 12px;
      text-align: left;
    }}
    th {{
      background-color: #f1f5f9;
      font-weight: 700;
      color: #334155;
    }}
    .footer {{
      margin-top: 40px;
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
      font-size: 10px;
      color: #64748b;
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
    <div class="logo">CONCURSO IA — PLATAFORMA DE ESTUDOS</div>
    <div class="type-badge">{html.escape(summary_type.replace('_', ' '))}</div>
  </div>

  <div class="no-print" style="margin-bottom: 20px; padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; display: flex; justify-content: space-between; align-items: center;">
    <span style="font-size: 12px; color: #475569;">Documento pronto para impressão ou salvar como PDF (Ctrl+P).</span>
    <button onclick="window.print()" style="background: #2563eb; color: white; border: none; padding: 6px 14px; border-radius: 4px; font-weight: 600; cursor: pointer;">Imprimir / Salvar PDF</button>
  </div>

  <div class="content">
    <p>{body_html}</p>
  </div>

  <div class="footer">
    <span>Gerado pela Plataforma Concurso IA • Conteúdo exclusivo do estudante</span>
    <span>Documento Ancorado em Fontes Oficiais</span>
  </div>
</body>
</html>"""
