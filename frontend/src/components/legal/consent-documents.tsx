"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";

type ConsentDocument = {
  id: string;
  doc_type: string;
  identifier: string;
  version: string;
  title: string;
  content_markdown: string;
  content_sha256: string;
};
export const requiresMoyDocuments = process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL === "true";

export function useConsentDocuments() {
  const [documents, setDocuments] = useState<ConsentDocument[]>([]);
  useEffect(() => {
    if (!requiresMoyDocuments) return;
    let mounted = true;
    fetchApi<Record<string, ConsentDocument>>("/privacy/documents/for-consent")
      .then((pair) => { if (mounted) setDocuments(Object.values(pair)); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);
  const ready = !requiresMoyDocuments || documents.length === 2;
  const presented = Object.fromEntries(documents.map(({ doc_type, id, version, content_sha256 }) =>
    [doc_type, { id, version, content_sha256 }]));
  return { documents, ready, presented };
}

export function ConsentDocuments({ documents }: { documents: ConsentDocument[] }) {
  if (!requiresMoyDocuments) return null;
  if (documents.length !== 2) return <p role="status">Os documentos comerciais estão em revisão. O aceite está indisponível.</p>;
  return <>{documents.map(doc => (
    <details key={doc.id} className="mb-2">
      <summary>{doc.title} · Versão {doc.version}</summary>
      <small>{doc.identifier} · SHA-256 {doc.content_sha256}</small>
      <article style={{ whiteSpace: "pre-wrap" }}>{doc.content_markdown}</article>
    </details>
  ))}</>;
}
