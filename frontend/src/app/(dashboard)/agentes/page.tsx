"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

export default function AgentesRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/tutor?aba=guiado");
  }, [router]);

  return (
    <div className="py-20 text-center space-y-2 text-slate-500">
      <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#142B45]" />
      <p className="text-sm">Abrindo Professor Particular — Estudo Guiado...</p>
    </div>
  );
}
