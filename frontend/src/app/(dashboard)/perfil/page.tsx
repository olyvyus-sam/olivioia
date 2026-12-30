"use client";
import { subscriberStyles } from "@/components/subscriber";

import React, { useCallback, useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { UserPrivacyCenter } from "@/components/privacy/user-privacy-center";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Monitor,
  Moon,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Sun,
  Target,
  User,
} from "lucide-react";

type ThemeOption = "light" | "dark" | "system";

interface PreferencesResponse {
  id?: string;
  user_id?: string;
  full_name?: string;
  email?: string;
  cpf?: string | null;
  role?: string;
  theme?: ThemeOption | string;
  hours_per_day?: number;
  preferred_study_mode?: string;
  daily_questions_goal?: number;
  daily_flashcards_goal?: number;
  target_exam_date?: string | null;
}

interface UserMeResponse {
  id?: string;
  full_name?: string;
  email?: string;
  cpf?: string | null;
  role?: string;
  created_at?: string;
}

function applyThemeToDOM(themeValue: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("olivio-theme", themeValue);
    const prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const effectiveDark =
      themeValue === "dark" || (themeValue === "system" && prefersDark);

    const root = document.documentElement;
    if (effectiveDark) {
      root.classList.add("dark");
      root.setAttribute("data-bs-theme", "dark");
    } else {
      root.classList.remove("dark");
      root.setAttribute("data-bs-theme", "light");
    }
    window.dispatchEvent(
      new CustomEvent("olivio-theme-change", { detail: { theme: themeValue } })
    );
  } catch {
    // Ambiente restrito sem acesso ao storage
  }
}

export default function PerfilPage() {
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Dados do Candidato
  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [role, setRole] = useState<string>("student");
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Metas Individuais, Ritmo e Tema
  const [theme, setTheme] = useState<ThemeOption>("light");
  const [hoursPerDay, setHoursPerDay] = useState<number>(3);
  const [preferredStudyMode, setPreferredStudyMode] =
    useState<string>("balanced");
  const [dailyQuestionsGoal, setDailyQuestionsGoal] = useState<number>(20);
  const [dailyFlashcardsGoal, setDailyFlashcardsGoal] = useState<number>(15);
  const [targetExamDate, setTargetExamDate] = useState<string>("");
  const [savingPreferences, setSavingPreferences] = useState<boolean>(false);
  const [prefsFeedback, setPrefsFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Alteração de Senha
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [showPasswords, setShowPasswords] = useState<boolean>(false);
  const [savingPassword, setSavingPassword] = useState<boolean>(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadProfileAndPreferences = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [prefsRes, meRes] = await Promise.allSettled([
        fetchApi("/users/me/preferences"),
        fetchApi("/auth/me"),
      ]);

      if (prefsRes.status === "rejected" && meRes.status === "rejected") {
        const reason = prefsRes.reason;
        throw new Error(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar suas configurações."
        );
      }

      const prefs =
        prefsRes.status === "fulfilled"
          ? ((prefsRes.value ?? {}) as PreferencesResponse)
          : ({} as PreferencesResponse);

      const me =
        meRes.status === "fulfilled"
          ? ((meRes.value ?? {}) as UserMeResponse)
          : ({} as UserMeResponse);

      setFullName(prefs.full_name ?? me.full_name ?? "");
      setEmail(prefs.email ?? me.email ?? "");
      setRole(prefs.role ?? me.role ?? "student");

      const loadedTheme = (prefs.theme ||
        (typeof window !== "undefined"
          ? localStorage.getItem("olivio-theme")
          : null) ||
        "light") as ThemeOption;

      setTheme(
        ["light", "dark", "system"].includes(loadedTheme)
          ? loadedTheme
          : "light"
      );
      setHoursPerDay(
        typeof prefs.hours_per_day === "number" && prefs.hours_per_day > 0
          ? prefs.hours_per_day
          : 3
      );
      setPreferredStudyMode(prefs.preferred_study_mode || "balanced");
      setDailyQuestionsGoal(
        typeof prefs.daily_questions_goal === "number" &&
          prefs.daily_questions_goal > 0
          ? prefs.daily_questions_goal
          : 20
      );
      setDailyFlashcardsGoal(
        typeof prefs.daily_flashcards_goal === "number" &&
          prefs.daily_flashcards_goal > 0
          ? prefs.daily_flashcards_goal
          : 15
      );
      setTargetExamDate(
        prefs.target_exam_date ? prefs.target_exam_date.split("T")[0] : ""
      );
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar perfil e preferências."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfileAndPreferences();
  }, [loadProfileAndPreferences]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);

    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setProfileFeedback({
        type: "error",
        message: "Informe seu nome completo (mínimo de 2 caracteres).",
      });
      return;
    }

    setSavingProfile(true);
    try {
      await fetchApi("/users/me/profile", {
        method: "PATCH",
        body: JSON.stringify({ full_name: trimmed }),
      });
      setFullName(trimmed);
      setProfileFeedback({
        type: "success",
        message: "Dados cadastrais atualizados com sucesso.",
      });
    } catch (err: unknown) {
      setProfileFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Não foi possível salvar os dados do perfil.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = async (
    e?: React.FormEvent,
    overrideTheme?: ThemeOption
  ) => {
    if (e) e.preventDefault();
    setPrefsFeedback(null);

    const effectiveTheme = overrideTheme ?? theme;
    const sanitizedHours = Math.min(16, Math.max(1, Number(hoursPerDay) || 1));
    const sanitizedQuestions = Math.min(
      500,
      Math.max(1, Number(dailyQuestionsGoal) || 20)
    );
    const sanitizedFlashcards = Math.min(
      500,
      Math.max(1, Number(dailyFlashcardsGoal) || 15)
    );

    setSavingPreferences(true);
    try {
      await fetchApi("/users/me/preferences", {
        method: "PUT",
        body: JSON.stringify({
          theme: effectiveTheme,
          hours_per_day: sanitizedHours,
          preferred_study_mode: preferredStudyMode,
          daily_questions_goal: sanitizedQuestions,
          daily_flashcards_goal: sanitizedFlashcards,
          target_exam_date: targetExamDate ? targetExamDate : null,
        }),
      });

      setHoursPerDay(sanitizedHours);
      setDailyQuestionsGoal(sanitizedQuestions);
      setDailyFlashcardsGoal(sanitizedFlashcards);
      applyThemeToDOM(effectiveTheme);

      setPrefsFeedback({
        type: "success",
        message:
          "Metas diárias, ritmo de estudo e preferência de tema salvos com sucesso.",
      });
    } catch (err: unknown) {
      setPrefsFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Não foi possível salvar suas preferências.",
      });
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleThemeSelect = (nextTheme: ThemeOption) => {
    setTheme(nextTheme);
    applyThemeToDOM(nextTheme);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({
        type: "error",
        message: "Informe sua senha atual para confirmar a alteração.",
      });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: "error",
        message: "A nova senha deve conter pelo menos 8 caracteres.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        message: "A confirmação da nova senha não confere.",
      });
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordFeedback({
        type: "error",
        message: "A nova senha deve ser diferente da senha atual.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      await fetchApi("/users/me/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "success",
        message: "Sua senha de acesso foi alterada com segurança.",
      });
    } catch (err: unknown) {
      setPasswordFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Não foi possível alterar a senha. Verifique sua senha atual.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 p-6">
        <div className="w-14 h-14 rounded-2xl bg-navy text-[#EA731A] flex items-center justify-center shadow-md">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Carregando perfil e preferências de estudo...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto my-10 p-6 rounded-2xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Falha ao carregar configurações da conta
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {loadError}
            </p>
            <button
              type="button"
              onClick={loadProfileAndPreferences}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy text-white text-sm font-semibold hover:opacity-95 transition"
            >
              <RefreshCw className="w-4 h-4" />
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full space-y-5 pb-10`}>
      {/* Cabeçalho Navy & Gold */}
      <section className="rounded-2xl bg-white text-[#082446] border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 text-xs font-semibold uppercase tracking-wider mb-3">
          <User className="w-3.5 h-3.5" />
          Conta &amp; Personalização • MOY
        </div>
        <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight text-[#082446]">
          Perfil e Metas
        </h1>
        <p className="text-xs sm:text-sm text-[#082446]/70 mt-1.5 max-w-2xl leading-relaxed">
          Configure seus dados cadastrais, metas diárias de resolução, ritmo de
          estudo, aparência da plataforma e credenciais de segurança.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Dados do Candidato + Segurança */}
        <div className="lg:col-span-5 space-y-6">
          {/* 1. Dados do Candidato */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="w-9 h-9 rounded-xl bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Dados do Candidato
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Identificação exibida nos relatórios e rankings.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="full_name"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Nome Completo
              </label>
              <input
                id="full_name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Seu nome completo"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div>
              <label
                htmlFor="email_readonly"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                E-mail da Conta
              </label>
              <input
                id="email_readonly"
                type="email"
                value={email}
                disabled
                readOnly
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span>Perfil de acesso:</span>
              <span className="px-2.5 py-0.5 rounded-full font-bold uppercase bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A]">
                {role === "admin" ? "Administrador" : "Estudante"}
              </span>
            </div>

            {profileFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                  profileFeedback.type === "success"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60"
                    : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60"
                }`}
              >
                {profileFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{profileFeedback.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Salvar Dados do Candidato
            </button>
          </form>

          {/* 4. Segurança (Alteração de Senha) */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#082446]/10 dark:bg-emerald-950/40 text-[#1CA45D] dark:text-emerald-400 flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Segurança &amp; Senha
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Proteja sua conta com uma senha forte.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 inline-flex items-center gap-1"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Ocultar
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Mostrar
                  </>
                )}
              </button>
            </div>

            <div>
              <label
                htmlFor="current_password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Senha Atual
              </label>
              <input
                id="current_password"
                type={showPasswords ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Digite sua senha atual"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div>
              <label
                htmlFor="new_password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Nova Senha (mínimo 8 caracteres)
              </label>
              <input
                id="new_password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo de 8 caracteres"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div>
              <label
                htmlFor="confirm_password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Confirmar Nova Senha
              </label>
              <input
                id="confirm_password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            {passwordFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                  passwordFeedback.type === "success"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60"
                    : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60"
                }`}
              >
                {passwordFeedback.type === "success" ? (
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{passwordFeedback.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#082446] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition"
            >
              {savingPassword ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              Atualizar Senha de Acesso
            </button>
          </form>
        </div>

        {/* Coluna Direita: Metas Individuais Diárias, Ritmo e Preferência de Tema */}
        <form
          onSubmit={(e) => handleSavePreferences(e)}
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6 flex flex-col justify-between"
        >
          <div className="space-y-6">
            {/* 2. Metas Individuais Diárias & Ritmo de Estudo */}
            <div>
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="w-9 h-9 rounded-xl bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] flex items-center justify-center">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Metas Individuais Diárias &amp; Ritmo de Estudo
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Suas metas atualizam automaticamente o Painel de Desempenho e o
                    Cronograma de Estudos.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <label
                    htmlFor="daily_questions_goal"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Meta Diária de Questões
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                    Quantidade de questões que você deseja resolver por dia.
                  </p>
                  <input
                    id="daily_questions_goal"
                    type="number"
                    min={1}
                    max={500}
                    value={dailyQuestionsGoal}
                    onChange={(e) =>
                      setDailyQuestionsGoal(Number(e.target.value))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-base font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <label
                    htmlFor="daily_flashcards_goal"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Meta Diária de Flashcards
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                    Quantidade de flashcards para revisar por dia.
                  </p>
                  <input
                    id="daily_flashcards_goal"
                    type="number"
                    min={1}
                    max={500}
                    value={dailyFlashcardsGoal}
                    onChange={(e) =>
                      setDailyFlashcardsGoal(Number(e.target.value))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-base font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <label
                    htmlFor="hours_per_day"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Disponibilidade Diária (Horas/dia)
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                    Carga horária média dedicada aos estudos ({hoursPerDay}h/dia).
                  </p>
                  <input
                    id="hours_per_day"
                    type="number"
                    min={1}
                    max={16}
                    step={1}
                    value={hoursPerDay}
                    onChange={(e) => setHoursPerDay(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-base font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <label
                    htmlFor="target_exam_date"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Data Prevista da Prova (Opcional)
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                    Usada para organizar o ritmo das revisões até a prova.
                  </p>
                  <input
                    id="target_exam_date"
                    type="date"
                    value={targetExamDate}
                    onChange={(e) => setTargetExamDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="preferred_study_mode"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Estilo de Estudo Preferido
                </label>
                <div className="relative">
                  <Sliders className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                  <select
                    id="preferred_study_mode"
                    value={preferredStudyMode}
                    onChange={(e) => setPreferredStudyMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                  >
                    <option value="balanced">
                      Ciclo Equilibrado (Teoria + Questões + Flashcards + Vade Mecum)
                    </option>
                    <option value="active_recall">
                      Estudo Reverso / Ativo (Foco Intensivo em Questões &amp; Erros)
                    </option>
                    <option value="pomodoro">
                      Blocos Pomodoro Focados (25–50 min com pausas curtas)
                    </option>
                    <option value="intensive">
                      Reta Final Pós-Edital (Simulados Adaptativos + Revisão Inteligente)
                    </option>
                  </select>
                </div>
              </div>
            </div>

            {/* 3. Preferência de Tema */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                Preferência de Tema Visual
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Alterne entre o modo claro institucional (Cream &amp; Navy), modo
                noturno para leitura prolongada ou sincronização com o sistema.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => handleThemeSelect("light")}
                  className={`p-3.5 rounded-xl border text-left transition flex items-center gap-3 ${
                    theme === "light"
                      ? "border-navy dark:border-[#082446]/12 bg-cream/70 dark:bg-slate-800 ring-2 ring-navy/20 dark:ring-gold/30"
                      : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Sun className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Claro
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Navy &amp; Cream
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeSelect("dark")}
                  className={`p-3.5 rounded-xl border text-left transition flex items-center gap-3 ${
                    theme === "dark"
                      ? "border-navy dark:border-[#082446]/12 bg-cream/70 dark:bg-slate-800 ring-2 ring-navy/20 dark:ring-gold/30"
                      : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-800 text-[#EA731A] flex items-center justify-center shrink-0">
                    <Moon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Escuro
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Conforto noturno
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeSelect("system")}
                  className={`p-3.5 rounded-xl border text-left transition flex items-center gap-3 ${
                    theme === "system"
                      ? "border-navy dark:border-[#082446]/12 bg-cream/70 dark:bg-slate-800 ring-2 ring-navy/20 dark:ring-gold/30"
                      : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                    <Monitor className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Sistema
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Automático
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            {prefsFeedback && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium flex items-start gap-2 ${
                  prefsFeedback.type === "success"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60"
                    : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60"
                }`}
              >
                {prefsFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{prefsFeedback.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingPreferences}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#EA731A] hover:bg-[#caa558] text-[#082446] text-sm font-extrabold shadow-sm disabled:opacity-60 transition"
            >
              {savingPreferences ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Salvar Metas, Ritmo &amp; Preferências
            </button>
          </div>
        </form>
      </div>

      {/* Central de Privacidade e Meus Dados (LGPD) */}
      <UserPrivacyCenter />
    </div>
  );
}
