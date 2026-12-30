"use client";
import { AlignmentBadge } from "@/components/ui/alignment-badge";

import { useStudyContext } from "@/contexts/study-context";


import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { fetchApi, getCsrfHeaders } from "@/lib/api";
import { subscriberStyles } from "@/components/subscriber";

interface DocumentItem {
  id: string;
  title: string;
  original_filename: string;
  file_type: string;
  file_size_bytes: number;
  status: "pending" | "processing" | "completed" | "failed";
  total_pages: number;
  total_chunks: number;
  created_at: string;
}

export default function BibliotecaPage() {
  const { openSelectorModal } = useStudyContext();
  const [checkingEdital, setCheckingEdital] = useState(false);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const data = await fetchApi<DocumentItem[]>("/documents");
      setDocuments(data);
    } catch {
      // Caso a API ainda esteja iniciando ou sem autenticação
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  // Polling automático enquanto houver documentos em processamento
  useEffect(() => {
    const hasProcessing = documents.some(
      (d) => d.status === "processing" || d.status === "pending"
    );
    if (!hasProcessing) return;

    const interval = setInterval(async () => {
      try {
        const data = await fetchApi<DocumentItem[]>("/documents");
        setDocuments(data);
      } catch {
        // Silencioso em caso de oscilação transitória
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [documents]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !title) return;

    setUploading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    // 1. Verifica se o edital já existe na base de conhecimento
    try {
      const checkRes = await fetchApi<{
        found: boolean;
        message: string;
        exam: { id: string; title: string } | null;
        positions: Array<{ id: string; title: string; education_level: string; salary_raw: string }>;
      }>("/context/check-edital", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ identifier: title || selectedFile.name }),
      });

      if (checkRes.found && checkRes.exam) {
        setUploading(false);
        setSuccessMessage(checkRes.message);
        await openSelectorModal(
          checkRes.exam.id,
          checkRes.exam.title,
          checkRes.positions,
          checkRes.message
        );
        return;
      }
    } catch {
      // Prossegue com upload padrão se falhar verificação
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("title", title);

    try {
      const token = typeof window !== "undefined" ? null : null;
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/documents/upload`,
        {
          method: "POST",
        credentials: "include",
          headers: {
            ...getCsrfHeaders(),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: formData,
        }
      );

      if (!response.ok) {
        let detail = "Falha ao enviar arquivo.";
        try {
          const errorData = await response.json();
          detail = errorData.detail || detail;
        } catch {
          const rawText = await response.text();
          detail = rawText || detail;
        }
        throw new Error(detail);
      }

      setSuccessMessage("Material enviado! Estamos preparando seu arquivo para uso nos estudos.");
      setTitle("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      loadDocuments();
    } catch (err: any) {
      setErrorMessage(err.message || "Não foi possível enviar o arquivo. Tente novamente.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Deseja realmente remover este material de estudo?")) return;
    try {
      await fetchApi(`/documents/${id}`, { method: "DELETE" });
      setDocuments(documents.filter((d) => d.id !== id));
    } catch (err: any) {
      alert(err.message || "Erro ao remover documento.");
    }
  };

  return (
    <div className={`${subscriberStyles.workspace} space-y-5 max-w-[1440px] mx-auto w-full pb-10`}>
      {/* Cabeçalho */}
      <div className="rounded-2xl bg-white border border-[#082446]/10 px-5 py-5 sm:px-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-[#082446] dark:text-[#EA731A]" />
            Meus Materiais
          </h1>
            <div className="mt-1"><AlignmentBadge variant="complementary" /></div>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Envie apostilas, PDFs de estudo e legislações de apoio para usar com o Tutor Virtual e os resumos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/concursos/disponiveis?importar=1"
            className="btn btn-sm btn-primary text-white fw-bold rounded-3 px-3 py-2"
          >
            Enviar Edital de Concurso →
          </a>
          <Button onClick={loadDocuments} variant="outline" size="sm" className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Formulário de Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-blue-600" />
            Enviar Novo Material de Concurso
          </CardTitle>
          <CardDescription>
            Formatos suportados: PDF, TXT, Markdown (.md) ou DOCX (até 50 MB)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-4">
            {errorMessage && (
              <div className="p-3 text-sm rounded-lg bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{errorMessage}</span>
              </div>
            )}
            {successMessage && (
              <div className="p-3 text-sm rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Título do Documento</label>
                <Input
                  type="text"
                  required
                  placeholder="Ex: Lei 9.784/99 — Processo Administrativo Federal"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Arquivo</label>
                <Input
                  ref={fileInputRef}
                  type="file"
                  required
                  accept=".pdf,.txt,.md,.docx"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            <Button type="submit" disabled={uploading || !selectedFile || !title} className="gap-2">
              {uploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Processando material...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Enviar Material
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Lista de Documentos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="w-5 h-5 text-navy" />
            Materiais Cadastrados no seu Acervo
          </CardTitle>
          <CardDescription>
            Documentos organizados com preservação de páginas e artigos
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-slate-500">Carregando acervo...</div>
          ) : documents.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-slate-600 dark:text-slate-400 font-medium">
                Nenhum material adicionado ainda.
              </p>
              <p className="text-xs text-slate-500">
                Envie a Constituição, um edital ou legislação para o Vade Mecum acima para iniciar seus estudos.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {documents.map((doc) => (
                <div key={doc.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{doc.title}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>Arquivo: {doc.original_filename}</span>
                      <span>•</span>
                      <span>{doc.total_pages} Páginas</span>
                      <span>•</span>
                      <span>{(doc.file_size_bytes / 1024).toFixed(1)} KB</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {doc.status === "completed" && (
                      <Badge variant="success" className="gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Pronto para Estudo
                      </Badge>
                    )}
                    {doc.status === "processing" && (
                      <Badge variant="secondary" className="gap-1 animate-pulse">
                        <Clock className="w-3.5 h-3.5" />
                        Processando
                      </Badge>
                    )}
                    {doc.status === "failed" && (
                      <Badge variant="outline" className="text-red-600 border-red-300">
                        Falha
                      </Badge>
                    )}

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(doc.id)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      aria-label="Excluir documento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
