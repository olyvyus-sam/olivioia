"use client";

import { MaintenanceControlCenter } from "@/components/admin/maintenance-control-center";

export default function AdminMaintenanceAndIncidentsPage() {
  return (
    <div className="container-fluid px-0">
      <div className="mb-4">
        <h1 className="h4 fw-bold mb-1">Manutenção & Incidentes</h1>
        <p className="text-muted small mb-0">
          Controle independente do modo de manutenção (Landing Page, Área do Estudante, Cadastros, Assinaturas, Funcionalidades e Sistema Geral) e rastreabilidade operacional.
        </p>
      </div>
      <MaintenanceControlCenter compact={false} />
    </div>
  );
}
