/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail
} from "../firebase";
import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sparkles, CheckCircle, Compass, LogIn, Volume2, VolumeX, Flame, User, Mail, Calendar, Clock, MapPin, Lock, Eye, EyeOff, ShieldCheck, FileText } from "lucide-react";
import { AudioEngine } from "./AudioEngine";
import { UserProfile } from "../types";
import { parseApiResponse, apiFetch } from "../api";
import { CampoDeData, PrimeiraPalavra } from "./PrimeiraPalavra";
import LegalModal, { LegalTab } from "./LegalModal";

interface PortalEntranceProps {
  onLoginSuccess: (user: UserProfile) => void;
  /** Dia de nascimento que a pessoa já contou a Exu. */
  nascimento?: string;
}

export default function PortalEntrance({ onLoginSuccess, nascimento = "" }: PortalEntranceProps) {
  const [viewState, setViewState] = useState<"splash" | "register" | "verify" | "login">(nascimento ? "register" : "splash");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Legal Modal states
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab>("termos");

  // Cada passo da entrada começa pelo alto, sem herdar a rolagem do passo anterior.
  const entrada = useRef<HTMLDivElement>(null);
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) { primeiro.current = false; return; }
    entrada.current?.scrollIntoView({ block: "start" });
  }, [viewState]);

  const openLegal = (tab: LegalTab) => {
    setLegalModalTab(tab);
    setLegalModalOpen(true);
  };

  // Form states
  const [birthName, setBirthName] = useState("");
  const [birthDate, setBirthDate] = useState(nascimento);
  const [birthTime, setBirthTime] = useState("");
  const [birthPlace, setBirthPlace] = useState("Não informada");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Consent states
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  // Anti-abuse security & verification states
  const [honeypot, setHoneypot] = useState("");
  const [sessionSign, setSessionSign] = useState("");

  // Generate device Fingerprint tracking
  const getDeviceFingerprint = () => {
    let devId = localStorage.getItem("exu_device_id");
    if (!devId) {
      devId = "dev_" + Math.random().toString(36).substring(2, 11) + "_" + Date.now().toString().slice(-4);
      localStorage.setItem("exu_device_id", devId);
    }
    return devId;
  };

  useEffect(() => {
    setSessionSign("sess_" + Math.random().toString(36).substring(2, 11));
  }, []);

  const toggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    if (nextState) {
      AudioEngine.playDrone();
      AudioEngine.playCrystalBell();
    } else {
      AudioEngine.stopDrone();
    }
  };

  // Cleanup drone on unmount
  useEffect(() => {
    return () => {
      AudioEngine.stopDrone();
    };
  }, []);

  


  // First step of registration: create real Firebase identity and backend profile
  const handleInitiateRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (honeypot) {
      setError("Atividade suspeita bloqueada.");
      return;
    }

    if (birthName && !birthDate) {
      setError("Confira a data de nascimento: dia, mês e ano com quatro números.");
      return;
    }
    if (!birthName || !birthDate || !email || !password) {
      setError(
        "Todos os campos de cadastro são obrigatórios para traçar os caminhos cósmicos."
      );
      return;
    }

    if (!termsAccepted || !privacyAccepted || !ageConfirmed) {
      setError(
        "É obrigatório confirmar ser maior de 18 anos e aceitar expressamente os Termos de Uso e a Política de Privacidade."
      );
      return;
    }

    setLoading(true);

    if (soundEnabled) {
      AudioEngine.playPortalSwoosh();
      AudioEngine.playThunderStrike();
    }

    try {
      const firebaseCredential = await createUserWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );

      const firebaseUser = firebaseCredential.user;
      const token = await firebaseUser.getIdToken();

      const backendRes = await apiFetch("/api/auth/register", {
        method: "POST",
        token,
        body: JSON.stringify({
          birthName,
          birthDate,
          birthTime,
          birthPlace,
          email: email.trim().toLowerCase(),
          deviceId: getDeviceFingerprint(),
          browser: navigator.userAgent,
          session: sessionSign,
          honeypot,
          termsAccepted: true,
          privacyAccepted: true,
          termsVersion: "1.0",
          privacyVersion: "1.0",
        }),
      });

            const backendData = await parseApiResponse<{
        user?: UserProfile;
        error?: string;
      }>(backendRes);

      if (!backendRes.ok) {
        try {
          await firebaseUser.delete();
        } catch (deleteError) {
          console.error(
            "Não foi possível desfazer a conta Firebase:",
            deleteError
          );
        }

        throw new Error(
          backendData.error || "Erro ao concluir cadastro."
        );
      }

      auth.languageCode = "pt-BR";

      try {
        await sendEmailVerification(firebaseUser);
      } catch (verificationError) {
        console.error(
          "Falha ao enviar e-mail de verificação:",
          verificationError
        );
      }

      setViewState("verify");
      AudioEngine.playCrystalBell();

    } catch (err: any) {
      console.error("Erro no cadastro:", err);

      if (err?.code === "auth/email-already-in-use") {
        setError(
          "Este e-mail já possui uma conta. Entre pela opção MINHA CONTA."
        );
      } else if (err?.code === "auth/weak-password") {
        setError(
          "A senha escolhida é muito fraca. Crie uma senha mais segura."
        );
      } else if (err?.code === "auth/invalid-email") {
        setError(
          "O endereço de e-mail informado não é válido."
        );
      } else {
        setError(
          err?.message || "Não foi possível concluir seu cadastro."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Second step: confirm real Firebase e-mail verification
  const handleConfirmVerifiedEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const firebaseUser = auth.currentUser;

      if (!firebaseUser) {
        setViewState("login");
        throw new Error("Sua sessão de cadastro expirou. Entre novamente.");
      }

      await firebaseUser.reload();

      if (!firebaseUser.emailVerified) {
        setError(
          "Seu e-mail ainda não foi confirmado. Abra o e-mail enviado pelo Exu Responde, clique no link de confirmação e depois volte aqui."
        );
        return;
      }

      const token = await firebaseUser.getIdToken(true);

      const backendRes = await apiFetch("/api/auth/login", {
        method: "POST",
        token,
        body: JSON.stringify({
          email: firebaseUser.email
        })
      });

            const backendData = await parseApiResponse<{
        user?: UserProfile;
        error?: string;
      }>(backendRes);

      if (!backendRes.ok || !backendData.user) {
        throw new Error(
          backendData.error || "Não foi possível carregar sua conta."
        );
      }

      onLoginSuccess(backendData.user);
    } catch (err: any) {
      setError(
        err?.message || "Não foi possível confirmar sua conta."
      );
    } finally {
      setLoading(false);
    }
  };

 


  const handleForgotPassword = async () => {
    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError(
        "Digite seu e-mail no campo acima para receber o link de recuperação de senha."
      );
      return;
    }

    setLoading(true);

    try {
      auth.languageCode = "pt-BR";

      await sendPasswordResetEmail(
        auth,
        normalizedEmail
      );

      alert(
        "Enviamos as instruções para redefinir sua senha. Verifique sua caixa de entrada e também a pasta de spam."
      );
    } catch (err: any) {
      console.error(
        "Erro ao solicitar recuperação de senha:",
        err
      );

      if (err?.code === "auth/invalid-email") {
        setError(
          "Digite um endereço de e-mail válido."
        );
      } else {
        setError(
          "Não foi possível enviar o e-mail de recuperação neste momento. Tente novamente."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      setError("Insira seu e-mail e sua senha de acesso.");
      return;
    }

    setLoading(true);

    if (soundEnabled) {
      AudioEngine.playPortalSwoosh();
      AudioEngine.playCrystalBell();
    }

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );

      const firebaseUser = credential.user;

      if (!firebaseUser.emailVerified) {
        auth.languageCode = "pt-BR";

        try {
          await sendEmailVerification(firebaseUser);
        } catch (verificationError) {
          console.error(
            "Falha ao reenviar verificação:",
            verificationError
          );
        }

        setViewState("verify");
        setError(
          "Seu e-mail ainda não foi confirmado. Enviamos novamente o link de verificação."
        );
        return;
      }

      const token = await firebaseUser.getIdToken(true);

      const backendRes = await apiFetch("/api/auth/login", {
        method: "POST",
        token,
        body: JSON.stringify({
          email: firebaseUser.email
        })
      });

            const backendData = await parseApiResponse<{
        user?: UserProfile;
        error?: string;
      }>(backendRes);

      if (!backendRes.ok || !backendData.user) {
        throw new Error(
          backendData.error || "Erro ao carregar usuário."
        );
      }

      onLoginSuccess(backendData.user);
    } catch (err: any) {
      console.error("Erro no login:", err);

      if (err?.code === "auth/invalid-credential") {
        setError("E-mail ou senha incorretos.");
      } else if (err?.code === "auth/invalid-email") {
        setError("O endereço de e-mail informado não é válido.");
      } else if (err?.code === "auth/too-many-requests") {
        setError("Muitas tentativas de acesso. Aguarde um momento e tente novamente.");
      } else {
        setError(err?.message || "Erro de conexão astral.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="portal_view" ref={entrada} className="relative w-full min-h-[90vh] lg:min-h-0 bg-black lg:bg-zinc-950/95 border-0 lg:border lg:border-yellow-500/20 rounded-none lg:rounded-3xl overflow-hidden flex flex-col items-center justify-center font-sans px-4 sm:px-10 py-10 select-none shadow-none lg:shadow-[0_25px_60px_rgba(0,0,0,0.95)]">
      
      {/* Immersive Full Screen Background Video */}
      <div className="absolute inset-0 z-0 overflow-hidden select-none pointer-events-none bg-zinc-950 bg-[radial-gradient(circle_at_center,rgba(115,10,10,0.45)_0%,rgba(0,0,0,1)_100%)] animate-pulse duration-[10000ms]">
       <img
  id="main_portal_bg_video"
  src="/images/fundo.webp"
  alt=""
  className={`w-full h-full object-cover ${viewState === "splash" ? "brightness-[0.55]" : "brightness-[0.35]"}`}
/>

<div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/50 z-1" />
<div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(115,10,10,0.10)_0%,transparent_100%)] z-1" />
</div>

      {/* Volumetric Smoke Particles Sim */}
      <div className="absolute inset-0 pointer-events-none z-1 mix-blend-screen opacity-20">
        <div className="absolute -top-[10%] left-[20%] w-[60%] h-[50%] rounded-full bg-red-950/25 blur-[130px] animate-pulse" />
        <div className="absolute -bottom-[10%] right-[10%] w-[50%] h-[60%] rounded-full bg-amber-950/20 blur-[120px] animate-pulse duration-[8000ms]" />
      </div>

      {/* Main Container */}
      <div className="w-full max-w-lg flex flex-col items-center z-10 text-center space-y-6">
        
        <AnimatePresence mode="wait">
          {viewState === "splash" ? (
            /* ========================================================= */
            /* SPLASH VIEW - IMMERSIVE CINEMATIC INTRODUCTION            */
            /* ========================================================= */
            <motion.div
              key="splash_view"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -40 }}
              transition={{ duration: 0.8 }}
              className="flex w-full flex-col items-center"
            >
              <img
                src="/images/logo.webp"
                alt="Exu"
                width={512}
                height={512}
                className="h-28 w-28 rounded-full min-[360px]:h-44 min-[360px]:w-44 border-2 border-yellow-500 object-cover shadow-[0_0_70px_rgba(220,38,38,0.75)] sm:h-52 sm:w-52"
              />
              <h1 className="mt-4 text-4xl font-black uppercase tracking-wide text-yellow-400 drop-shadow-[0_3px_8px_#000] sm:text-5xl">
                Exu Responde
              </h1>
              <p className="mt-2 text-base font-bold leading-snug text-zinc-100 drop-shadow-[0_2px_6px_#000]">
                Conselho Estratégico &amp; Sabedoria Ancestral
              </p>

              <div className="mt-5 w-full rounded-2xl border border-red-900 bg-black/85 p-4 text-left shadow-[0_20px_50px_rgba(0,0,0,0.9)] sm:p-6">
                <PrimeiraPalavra onSeguir={(dia) => { setBirthDate(dia); setViewState("register"); }} />
              </div>

              <div className="mt-5 grid w-full grid-cols-2 gap-3">
                <button
                  id="entrar_caminhos_btn"
                  type="button"
                  onClick={() => {
                    setViewState("register");
                    if (soundEnabled) AudioEngine.playCrystalBell();
                  }}
                  className="min-h-[52px] rounded-xl border border-yellow-500 bg-black/80 px-3 text-base font-bold text-yellow-300 hover:bg-red-950 cursor-pointer"
                >
                  CADASTRAR-SE AGORA 🔱
                </button>
                <button
                  type="button"
                  onClick={() => setViewState("login")}
                  className="min-h-[52px] rounded-xl border border-zinc-500 bg-black/80 px-3 text-base font-bold text-white hover:bg-zinc-900 cursor-pointer"
                >
                  MINHA CONTA
                </button>
              </div>

              <p className="mt-5 max-w-md rounded-xl bg-black/70 px-4 py-2 text-base italic leading-relaxed text-zinc-100">
                “Ele não julga quem errou ou acertou. Ele abre caminhos para quem tem coragem de questionar e estratégia para caminhar.”
              </p>
              <p className="mt-3 max-w-md rounded-xl bg-black/70 px-4 py-2 text-base leading-snug text-zinc-100">
                Portal místico de sabedoria ancestral, numerologia sagrada &amp; Ifá diaspórico.
              </p>
            </motion.div>
          ) : viewState === "register" ? (
            /* ========================================================= */
            /* MANDATORY DETAILED REGISTRATION CARD                      */
            /* ========================================================= */
            <motion.div
              key="register_view"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.6 }}
              className="w-full relative mt-2 bg-black/85 border border-yellow-500/40 p-4 sm:p-8 rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.98)] backdrop-blur-md transition-all duration-500"
            >
              {/* Corner Symbols */}
              <div className="hidden sm:block absolute top-4 left-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute top-4 right-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute bottom-4 left-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute bottom-4 right-4 text-sm text-yellow-500/70 font-bold">🔱</div>

              <div className="text-center mb-6">
                <h2 className="text-xl font-extrabold uppercase tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-amber-500">
                  Cadastrar Identidade Sagrada
                </h2>
                <p className="text-base text-zinc-300 mt-1">
                  Cadastre-se para receber sua leitura inicial: signo, Lua e números. Confirme o e-mail e a primeira consulta é por conta da casa.
                </p>
              </div>

              {error && (
                <div className="mb-4 text-red-300 text-base bg-red-950/60 py-2.5 px-4 border border-red-900/60 rounded-xl text-center">
                  ⚠️ {error}
                </div>
              )}

              <form onSubmit={handleInitiateRegister} className="space-y-4 text-left">
                {/* Nome completo de solteiro */}
                <div>
                  <label className="text-base font-bold text-zinc-100 mb-1.5 flex items-center gap-1.5">
                    <User className="w-3 h-3 text-red-500" /> Nome Completo de Solteiro
                  </label>
                  <input
                    type="text"
                    required
                    value={birthName}
                    disabled={loading}
                    onChange={(e) => setBirthName(e.target.value)}
                    placeholder="Seu nome sem alterações de casamento"
                    className="w-full px-3.5 min-h-[50px] py-2.5 rounded-lg border border-zinc-600 bg-black/70 text-amber-100 placeholder-zinc-400 placeholder:text-sm focus:outline-none focus:border-yellow-500/70 transition-all text-base"
                  />
                </div>

                {/* Birthday Grid row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Data de nascimento */}
                  <div>
                    <label className="text-base font-bold text-zinc-100 mb-1.5 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-red-500" /> Data de Nascimento
                    </label>
                    <CampoDeData
                      value={birthDate}
                      disabled={loading}
                      onChange={setBirthDate}
                      className="w-full px-3.5 min-h-[50px] py-2.5 rounded-lg border border-zinc-600 bg-black/70 text-amber-100 focus:outline-none focus:border-yellow-500/70 transition-all text-base"
                    />
                  </div>

                  {/* Horário de nascimento */}
                  <div>
                    <label className="text-base font-bold text-zinc-100 mb-1.5 flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-zinc-300" /> Hora de seu nascimento (Opcional)
                    </label>
                    <input
                      type="time"
                      value={birthTime}
                      disabled={loading}
                      onChange={(e) => setBirthTime(e.target.value)}
                      className="w-full px-3.5 min-h-[50px] py-2.5 rounded-lg border border-zinc-600 bg-black/70 text-amber-100 focus:outline-none focus:border-yellow-500/70 transition-all text-base"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="text-base font-bold text-zinc-100 mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-red-500" /> E-mail de Contato
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    disabled={loading}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu.email@exemplo.com"
                    className="w-full px-3.5 min-h-[50px] py-2.5 rounded-lg border border-zinc-600 bg-black/70 text-amber-100 placeholder-zinc-400 placeholder:text-sm focus:outline-none focus:border-yellow-500/70 transition-all text-base"
                  />
                </div>

                {/* Senha */}
                <div>
                  <label className="text-base font-bold text-zinc-100 mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-red-500" /> Senha Segura
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      disabled={loading}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Crie sua senha sagrada"
                      className="w-full px-3.5 min-h-[50px] py-2.5 rounded-lg border border-zinc-600 bg-black/70 text-amber-100 placeholder-zinc-400 placeholder:text-sm focus:outline-none focus:border-yellow-500/70 transition-all text-base"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3 text-zinc-300 hover:text-zinc-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Invisible Honeypot anti-spam protection */}
                <div className="hidden absolute left-[-9999px] top-[-9999px] h-0 w-0 opacity-0 overflow-hidden" aria-hidden="true">
                  <input
                    type="text"
                    name="honeypot"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                {/* Consentimento Legal Obrigatório e Confirmação 18+ */}
                <div className="space-y-3 pt-3 pb-1 border-t border-zinc-800/80 text-left">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none group">
                    <input
                      type="checkbox"
                      required
                      checked={ageConfirmed}
                      disabled={loading}
                      onChange={(e) => setAgeConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-zinc-700 bg-black text-yellow-500 focus:ring-0 cursor-pointer accent-yellow-500 shrink-0"
                    />
                    <span className="text-base text-zinc-100 group-hover:text-amber-100 leading-snug">
                      Declaro expressamente ter <strong className="text-yellow-400">18 anos de idade ou mais</strong> e plena capacidade civil.
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer select-none group">
                    <input
                      type="checkbox"
                      required
                      checked={termsAccepted}
                      disabled={loading}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-zinc-700 bg-black text-yellow-500 focus:ring-0 cursor-pointer accent-yellow-500 shrink-0"
                    />
                    <span className="text-base text-zinc-100 group-hover:text-amber-100 leading-snug">
                      Li e concordo com os{" "}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          openLegal("termos");
                        }}
                        className="text-yellow-400 underline hover:text-yellow-300 font-bold cursor-pointer"
                      >
                        Termos de Uso
                      </button>{" "}
                      (versão 1.0).
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer select-none group">
                    <input
                      type="checkbox"
                      required
                      checked={privacyAccepted}
                      disabled={loading}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-zinc-700 bg-black text-yellow-500 focus:ring-0 cursor-pointer accent-yellow-500 shrink-0"
                    />
                    <span className="text-base text-zinc-100 group-hover:text-amber-100 leading-snug">
                      Li e concordo com a{" "}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          openLegal("privacidade");
                        }}
                        className="text-yellow-400 underline hover:text-yellow-300 font-bold cursor-pointer"
                      >
                        Política de Privacidade & LGPD
                      </button>{" "}
                      (versão 1.0), autorizando o tratamento oracular dos meus dados.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full relative flex items-center justify-center gap-3 py-4 mt-2 font-extrabold tracking-wider text-black bg-gradient-to-r from-yellow-300 via-amber-400 to-amber-600 hover:from-yellow-250 hover:to-amber-500 rounded-xl shadow-[0_4px_30px_rgba(234,179,8,0.35)] active:scale-[0.98] transition-all duration-300 cursor-pointer disabled:opacity-50 overflow-hidden"
                >
                  <Sparkles className="w-4 h-4 text-black stroke-[2.5]" />
                  <span className="text-base uppercase">TRAÇAR MEUS CAMINHOS 🔱</span>
                  <div className="absolute inset-x-0 bottom-0 h-[2px] bg-red-600 animate-pulse" />
                </button>
              </form>

              <div className="mt-5 text-center pt-3 border-t border-zinc-900">
                <button
                  onClick={() => setViewState("login")}
                  className="text-base text-zinc-300 hover:text-yellow-500 transition cursor-pointer"
                >
                  Já tem uma conta? <span className="underline font-bold text-yellow-500">Conecte-se</span>
                </button>
              </div>
            </motion.div>
          ) : viewState === "verify" ? (
            /* ========================================================= */
            /* INTERACTIVE EMAIL VERIFICATION CARD                       */
            /* ========================================================= */
            <motion.div
              key="verify_view"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.6 }}
              className="w-full relative mt-2 bg-black/85 border border-yellow-500/40 p-4 sm:p-8 rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.98)] backdrop-blur-md transition-all duration-500"
            >
              {/* Corner Symbols */}
              <div className="hidden sm:block absolute top-4 left-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute top-4 right-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute bottom-4 left-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute bottom-4 right-4 text-sm text-yellow-500/70 font-bold">🔱</div>

              <div className="text-center mb-6">
                <h2 className="text-xl font-extrabold uppercase tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-amber-500">
                  Verificação de E-mail
                </h2>
                <p className="text-base text-zinc-300 mt-1">
                  Ativação segura e anti-fraude de novo buscador.
                </p>
              </div>

              


<div className="mb-4 bg-amber-950/45 border border-amber-500/35 p-4 rounded-xl text-left">
  <div className="flex items-center gap-2 text-yellow-500 text-base font-bold uppercase mb-2">
    <Mail className="w-4 h-4" />
    VERIFICAÇÃO REAL DE E-MAIL
  </div>

  <p className="text-base text-zinc-300 leading-relaxed">
    Enviamos um link de confirmação para{" "}
    <span className="text-yellow-400 underline font-semibold">
      {email}
    </span>.
  </p>

  <p className="text-base text-zinc-300 leading-relaxed mt-2">
    Abra seu e-mail, clique no link de confirmação e depois volte
    para esta tela para concluir sua entrada no portal.
  </p>
</div>


              {error && (
                <div className="mb-4 text-red-300 text-base bg-red-950/60 py-2.5 px-4 border border-red-900/60 rounded-xl text-center">
                  ⚠️ {error}
                </div>
              )}

              


<form
  onSubmit={handleConfirmVerifiedEmail}
  className="space-y-4 text-left"
>
  <button
    type="submit"
    disabled={loading}
    className="w-full relative flex items-center justify-center gap-3 py-4 mt-2 font-extrabold tracking-wider text-black bg-gradient-to-r from-yellow-300 via-amber-400 to-amber-600 hover:from-yellow-250 hover:to-amber-500 rounded-xl shadow-[0_4px_30px_rgba(234,179,8,0.35)] active:scale-[0.98] transition-all duration-300 cursor-pointer disabled:opacity-50 overflow-hidden"
  >
    {loading ? (
      <>
        <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
        <span className="text-base">
          CONFIRMANDO IDENTIDADE...
        </span>
      </>
    ) : (
      <>
        <CheckCircle className="w-4 h-4 text-black stroke-[2.5]" />
        <span className="text-base uppercase">
          JÁ CONFIRMEI MEU E-MAIL
        </span>
      </>
    )}

    <div className="absolute inset-x-0 bottom-0 h-[2px] bg-red-600 animate-pulse" />
  </button>
</form>

              <div className="mt-5 text-center pt-3 border-t border-zinc-900 flex flex-col gap-2">
                <button
                  onClick={() => setViewState("register")}
                  className="text-base text-zinc-300 hover:text-zinc-300 transition cursor-pointer"
                >
                  ← Voltar e Corrigir Cadastro
                </button>
              </div>
            </motion.div>
          ) : (
            /* ========================================================= */
            /* RETURNING USER LOGIN CARD                                 */
            /* ========================================================= */
            <motion.div
              key="login_view"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.6 }}
              className="w-full relative mt-2 bg-black/85 border border-yellow-500/40 p-4 sm:p-8 rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.98)] backdrop-blur-md transition-all duration-500"
            >
              {/* Corner Symbols */}
              <div className="hidden sm:block absolute top-4 left-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute top-4 right-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute bottom-4 left-4 text-sm text-yellow-500/70 font-bold">🔱</div>
              <div className="hidden sm:block absolute bottom-4 right-4 text-sm text-yellow-500/70 font-bold">🔱</div>

              <div className="text-center mb-6">
                <h2 className="text-xl font-extrabold uppercase tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-amber-500">
                  Minha Conta
                </h2>
                <p className="text-base text-zinc-300 mt-1">
                  Identifique suas correntes para entrar em seu painel espiritual.
                </p>
              </div>

              {error && (
                <div className="mb-4 text-red-300 text-base bg-red-950/60 py-2.5 px-4 border border-red-900/60 rounded-xl text-center">
                  ⚠️ {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4 text-left">
                {/* Email */}
                <div>
                  <label className="text-base font-bold text-zinc-100 mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-red-500" /> E-mail Registrado
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    disabled={loading}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu.email@exemplo.com"
                    className="w-full px-3.5 min-h-[50px] py-2.5 rounded-lg border border-zinc-600 bg-black/70 text-amber-100 placeholder-zinc-300 focus:outline-none focus:border-yellow-500/70 transition-all text-base"
                  />
                </div>

                {/* Senha */}
                <div>
                  <label className="text-base font-bold text-zinc-100 mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-red-500" /> Senha Espiritual
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      disabled={loading}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Sua senha de segurança"
                      className="w-full px-3.5 min-h-[50px] py-2.5 rounded-lg border border-zinc-600 bg-black/70 text-amber-100 placeholder-zinc-400 placeholder:text-sm focus:outline-none focus:border-yellow-500/70 transition-all text-base"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3 text-zinc-300 hover:text-zinc-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

               


                <button
                  type="submit"
                  disabled={loading}
                  className="w-full relative flex items-center justify-center gap-3 py-4 mt-2 font-extrabold tracking-wider text-black bg-gradient-to-r from-yellow-300 via-amber-400 to-amber-600 hover:from-yellow-250 hover:to-amber-500 rounded-xl shadow-[0_4px_30px_rgba(234,179,8,0.35)] active:scale-[0.98] transition-all duration-300 cursor-pointer disabled:opacity-50 overflow-hidden"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      <span className="text-base">CONECTANDO AO ORÁCULO...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4 text-black stroke-[2.5]" />
                      <span className="text-base uppercase">ENTRAR NO PORTAL</span>
                    </>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-[2px] bg-red-600 animate-pulse" />
                </button>

                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={loading}
                  className="w-full text-center text-base font-bold tracking-wide text-zinc-300 hover:text-yellow-500 transition cursor-pointer disabled:opacity-50"
                >
                  ESQUECI MINHA SENHA
                </button>


              </form>

              <div className="mt-5 text-center pt-3 border-t border-zinc-900 flex flex-col gap-2">
                <button
                  onClick={() => setViewState("register")}
                  className="text-base text-zinc-300 hover:text-yellow-500 transition cursor-pointer"
                >
                  Novo peregrino? <span className="underline font-bold text-yellow-500">Faça o Cadastro Obrigatório</span>
                </button>
                <button
                  onClick={() => setViewState("splash")}
                  className="text-base text-zinc-300 hover:text-zinc-300 transition cursor-pointer font-bold mt-2"
                >
                  ← Voltar para a Tela Principal
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Traditional Ethos Disclosure */}
        <div className="mt-4 text-sm text-zinc-100 space-y-2.5 leading-relaxed max-w-sm px-4 bg-black/75 p-3.5 rounded-2xl backdrop-blur-md border border-zinc-900/60 text-center">
          <p className="text-zinc-300">
            O oráculo de Exu oferece consultas e orientações ancestrais voltadas ao autoconhecimento, à tradição de terreiro e aos caminhos da vida.
          </p>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-sm min-[360px]:text-base text-zinc-300">
            <span>🛡️ SEGURO</span>
            <span>✨ ANCESTRAL</span>
            <span>⚖️ EQUILIBRADO</span>
          </div>

          {/* Legal Compliance and LGPD Links */}
          <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap justify-center gap-x-3 gap-y-1 text-base text-zinc-300">
            <button
              type="button"
              onClick={() => openLegal("termos")}
              className="hover:text-yellow-400 underline cursor-pointer transition"
            >
              Termos de Uso
            </button>
            <span className="text-zinc-300">•</span>
            <button
              type="button"
              onClick={() => openLegal("privacidade")}
              className="hover:text-yellow-400 underline cursor-pointer transition"
            >
              Privacidade & LGPD
            </button>
            <span className="text-zinc-300">•</span>
            <button
              type="button"
              onClick={() => openLegal("responsabilidade")}
              className="hover:text-yellow-400 underline cursor-pointer transition"
            >
              Responsabilidade
            </button>
          </div>
        </div>

        {/* Global Legal Modal */}
        <LegalModal
          isOpen={legalModalOpen}
          initialTab={legalModalTab}
          onClose={() => setLegalModalOpen(false)}
        />
      </div>
    </div>
  );
}