/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { auth, onAuthStateChanged, signOut } from "./firebase";
import { 
  Sparkles, LogIn, LogOut, Flame, Volume2, VolumeX, Send,
  BookOpen, User, Coins, Award, ShieldCheck, Terminal, HelpCircle, 
  RotateCcw, Trash2, Bookmark, Star, ChevronDown, CheckCircle, MessageCircle, Gift
} from "lucide-react";
import { AudioEngine } from "./components/AudioEngine";
import { UserProfile, ChatMessage } from "./types";
import { parseApiResponse, apiFetch, generateIdempotencyKey } from "./api";

// Import custom built components
import PortalEntrance from "./components/PortalEntrance";
import UserProfilePanel from "./components/UserProfile";
import PremiumCredits from "./components/PremiumCredits";
import VoltaDaCompra from "./components/VoltaDaCompra";
import { SpecialOrderReturn } from "./components/SpecialTarotPlan";
import AdminPanel from "./components/AdminPanel";
import { TextoDeExu } from "./components/TextoDeExu";
import { BookOffer } from "./components/BookOffer";
import { ExcluirConversas, type QuaisConversas } from "./components/ExcluirConversas";
import { JanelaAgrado } from "./components/JanelaAgrado";
import { PrimeiraPalavra } from "./components/PrimeiraPalavra";
import { CaminhosDaConversa } from "./components/CaminhosDaConversa";
import { EsperaDeExu, prepararEspera } from "./components/EsperaDeExu";
import { conversasDe, primeiroNome, saudacaoDeExu, temaDe, ultimaPergunta, horaDeAcolher } from "./data/caminhos";
import { RecadosDeExu } from "./components/RecadosDeExu";
import LegalModal, { LegalTab } from "./components/LegalModal";

type PendingConsultation = {
  key: string;
  userId: string;
  firebaseUid: string;
  text: string;
  type: "comum" | "outros" | "completa";
  createdAt: string;
};

type ChatApiResult = {
  success?: boolean;
  error?: string;
  code?: string;
  refunded?: boolean;
  alreadyProcessed?: boolean;
  userMessage?: ChatMessage;
  exuMessage?: ChatMessage;
  xpAwarded?: number;
};

const pendingStorageKey = (uid: string) => `exu_pending_consultation_v1:${uid}`;

function readPendingConsultation(uid: string, userId: string): PendingConsultation | null {
  const saved = sessionStorage.getItem(pendingStorageKey(uid));
  if (!saved) return null;
  const value = JSON.parse(saved) as PendingConsultation;
  if (
    !value || value.firebaseUid !== uid || value.userId !== userId ||
    typeof value.key !== "string" || !/^[a-zA-Z0-9_-]{8,128}$/.test(value.key) ||
    typeof value.text !== "string" || !value.text.trim() ||
    !["comum", "outros", "completa"].includes(value.type) ||
    typeof value.createdAt !== "string"
  ) {
    throw new Error("Não foi possível recuperar a consulta pendente. Entre em contato com o suporte antes de reenviar a pergunta.");
  }
  return value;
}

// Duas telas: a conversa, onde Exu fala e joga, e o livro. O agrado abre por cima da conversa.
type Tela = "conversa" | "livro";
const TELAS: Array<{ id: Tela; nome: string; icone: typeof Gift }> = [
  { id: "conversa", nome: "Conversa", icone: MessageCircle },
  { id: "livro", nome: "O livro", icone: BookOpen },
];
const telaDoEndereco = (): Tela => (window.location.hash === "#livro" ? "livro" : "conversa");
const pediuAgrado = () => window.location.hash === "#agrado";
/** Sem conversa há este tempo, Exu recebe a pessoa de novo. */
const NOVA_VISITA_MS = 3 * 60 * 60 * 1000;

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
/** Janela de excluir: vazia escolhe entre novas, antigas e todas; com chave, é uma conversa só. */
const [excluir, setExcluir] = useState<{ uma?: string } | null>(null);
const [temMais, setTemMais] = useState(false);
const [favorites, setFavorites] = useState<string[]>([]);
const [consultationType, setConsultationType] = useState<"comum" | "outros" | "completa">("comum");

const SESSION_KEY = "exu_responde_chat_session";
 
  // Modal controllers
  const [showEntranceModal, setShowEntranceModal] = useState(() => telaDoEndereco() === "conversa" && !pediuAgrado());
  const [activeModal, setActiveModal] = useState<"profile" | "library" | "credits" | "admin" | null>(null);
  const [tela, setTela] = useState<Tela>(telaDoEndereco);
  const [agradoAberto, setAgradoAberto] = useState(pediuAgrado);
  const abrirAgrado = () => { window.location.hash = "agrado"; };
  const fecharAgrado = React.useCallback(() => { window.location.hash = ""; }, []);
  /** Respostas que chegaram nesta visita: a última aparece aos poucos e os recados falam do assunto dela. */
  const [respostas, setRespostas] = useState<{ quantas: number; ultima?: string; pergunta?: string }>({ quantas: 0 });
  useEffect(() => {
    const mudou = () => { setTela(telaDoEndereco()); setAgradoAberto(pediuAgrado()); requestAnimationFrame(() => window.scrollTo(0, 0)); };
    window.addEventListener("hashchange", mudou);
    return () => window.removeEventListener("hashchange", mudou);
  }, []);
  // O Plano Especial pede login com o mesmo portal de entrada do site
  useEffect(() => {
    const abrir = () => { setActiveModal(null); setShowEntranceModal(true); };
    window.addEventListener("exu:abrir-entrada", abrir);
    return () => window.removeEventListener("exu:abrir-entrada", abrir);
  }, []);
  /** O dia que o visitante contou a Exu na porta: já vai preenchido no cadastro. */
  const [nascimento, setNascimento] = useState("");
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab>("termos");
  const [libraryTab, setLibraryTab] = useState<"odus" | "exus" | "arcades">("odus");

  // Com janela aberta só ela rola; a página de trás fica parada.
  const janelaAberta = agradoAberto || showEntranceModal || activeModal !== null || showSupportModal || legalModalOpen;
  useEffect(() => {
    document.documentElement.style.overflow = janelaAberta ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [janelaAberta]);

  const openLegalModal = (tab: LegalTab = "termos") => {
    setLegalModalTab(tab);
    setLegalModalOpen(true);
  };

  const chatContainerRef = useRef<HTMLDivElement>(null);
  /** Excluir uma conversa do meio não leva a tela para o fim. */
  const semRolar = useRef(false);
  const lastMessageRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);
  const requestRef = useRef<AbortController | null>(null);
  const currentUserRef = useRef(user);
  currentUserRef.current = user;
  const [pendingConsultation, setPendingConsultation] = useState<PendingConsultation | null>(null);
  const [pendingStorageError, setPendingStorageError] = useState("");

  useEffect(() => {
    setPendingConsultation(null);
    setPendingStorageError("");
    const uid = auth.currentUser?.uid;
    if (uid && user?.id) {
      try {
        setPendingConsultation(readPendingConsultation(uid, user.id));
      } catch (error) {
        setPendingStorageError(error instanceof Error ? error.message : "Não foi possível acessar a consulta pendente.");
      }
    }
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
      sendingRef.current = false;
    };
  }, [user?.id]);

  useEffect(() => {
    setLoading(false);
    if (user?.id) prepararEspera();
  }, [user?.id]);

  // Load user session









   useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser || !firebaseUser.email) {
        setUser(null);
        setMessages([]);
        setInputText("");
        setConsultationType("comum");
        setShowEntranceModal(telaDoEndereco() === "conversa" && !pediuAgrado());
        setCheckedAuth(true);
        return;
      }

      if (!firebaseUser.emailVerified) {
        setUser(null);
        setShowEntranceModal(true);
        setCheckedAuth(true);
        return;
      }

      try {
        const token = await firebaseUser.getIdToken();

        const loginRes = await apiFetch("/api/auth/login", {
          method: "POST",
          token,
          body: JSON.stringify({
            email: firebaseUser.email
          })
        });

        const loginData = await parseApiResponse<{
          user?: UserProfile;
          error?: string;
        }>(loginRes);

        if (!loginRes.ok || !loginData.user) {
          throw new Error(
            loginData.error || "Não foi possível restaurar a sessão."
          );
        }

        const restoredUser = loginData.user as UserProfile;

        setUser(restoredUser);
        setShowEntranceModal(false);

        const profileRes = await apiFetch("/api/user/profile", {
          token
        });

        const profileData = await parseApiResponse<{
          chats?: ChatMessage[];
          error?: string;
        }>(profileRes);

        if (
          profileRes.ok &&
          Array.isArray(profileData.chats) &&
          profileData.chats.length > 0
        ) {
          // O número da mensagem é o do banco: é por ele que a pessoa exclui uma conversa.
          const sanitized = profileData.chats.map((c, i) => ({ ...c, id: c.id || `chat_${Date.now()}_${i}` }));
          receber(restoredUser, sanitized);
        } else {
          receber(restoredUser);
        }
      } catch (error) {
        console.error("Erro ao restaurar sessão:", error);

        setUser(null);
        setMessages([]);
        setShowEntranceModal(true);
      } finally {
        setCheckedAuth(true);
      }
    });

    return () => unsubscribe();
  }, []);










  // Set default initial greeting if chat is fresh
  const receber = (currentUser: UserProfile, conversa: ChatMessage[] = []) => {
    setTemMais(conversa.length >= 200);
    const ultima = conversa[conversa.length - 1];
    if (ultima && Date.now() - new Date(ultima.timestamp).getTime() < NOVA_VISITA_MS) { setMessages(conversa); return; }
    setMessages([
      ...conversa,
      {
        id: "exu_welcome_" + Date.now(),
        userId: currentUser.id,
        sender: "exu",
        text: saudacaoDeExu(currentUser, conversa),
        timestamp: new Date().toISOString()
      }
    ]);
  };

  // Move somente a conversa. A resposta começa pelo início, sem seguir a rolagem do leitor.
  useEffect(() => {
    const container = chatContainerRef.current;
    const lastMessage = messages[messages.length - 1];
    if (semRolar.current) { semRolar.current = false; return; }
    if (!container || !lastMessage) return;
    const frame = requestAnimationFrame(() => {
      if (lastMessage.sender === "exu" && lastMessageRef.current) {
        container.scrollTo({ top: Math.max(0, lastMessageRef.current.offsetTop - 12), behavior: "auto" });
      } else {
        container.scrollTo({ top: container.scrollHeight, behavior: "auto" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, tela]);

  // Handle continuous Sound toggling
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

  



  const handleLoginSuccess = async (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    setShowEntranceModal(false);

    AudioEngine.playPortalSwoosh();

    if (soundEnabled) {
      AudioEngine.playDrone();
    }

    try {
      const firebaseUser = auth.currentUser;

      if (!firebaseUser) {
        receber(loggedInUser);
        return;
      }

      const token = await firebaseUser.getIdToken();

      const profileRes = await apiFetch("/api/user/profile", {
        token
      });

      const profileData = await profileRes.json();

      if (
        profileRes.ok &&
        Array.isArray(profileData.chats) &&
        profileData.chats.length > 0
      ) {
        const sanitized = profileData.chats.map((c, i) => ({
          ...c,
          id: c.id || `chat_${Date.now()}_${i}`
        }));
        receber(loggedInUser, sanitized);
      } else {
        receber(loggedInUser);
      }
    } catch (error) {
      console.error("Erro ao carregar histórico:", error);
      receber(loggedInUser);
    }
  };

  const handleLogout = async () => {
    AudioEngine.playPortalSwoosh();
    AudioEngine.stopDrone();

    try {
      await signOut(auth);
    } catch (error) {
      console.error("Erro ao encerrar sessão Firebase:", error);
    }

    setUser(null);
    setMessages([]);
    setInputText("");
    setConsultationType("comum");
    setShowEntranceModal(true);
    setActiveModal(null);

    localStorage.removeItem(SESSION_KEY);
  };







  const syncUpdatedUser = (updatedUser: UserProfile) => {
    setUser(updatedUser);
  };

  // Uma chave por consulta: a recuperação reutiliza pergunta, modalidade e chave originais.
  /** Põe a frase no campo para a pessoa completar: nada é enviado sozinho. */
  const escreverNoCampo = (texto: string) => {
    if (!user) { setShowEntranceModal(true); return; }
    window.location.hash = "";
    setInputText(texto);
    requestAnimationFrame(() => {
      const campo = document.getElementById("campo_pergunta_gpt") as HTMLTextAreaElement | null;
      campo?.focus();
      campo?.setSelectionRange(texto.length, texto.length);
    });
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sendingRef.current || loading) return;
    const account = user;
    const firebaseUser = auth.currentUser;
    if (!account || !firebaseUser) {
      setShowEntranceModal(true);
      return;
    }

    let consultation: PendingConsultation;
    let recovering = false;
    try {
      const saved = readPendingConsultation(firebaseUser.uid, account.id);
      recovering = Boolean(saved);
      if (saved) {
        consultation = saved;
      } else {
        const question = inputText.trim();
        if (!question) return;
        if (question.length > 2000) {
          setPendingStorageError("A pergunta deve ter no máximo 2.000 caracteres.");
          return;
        }
        if (account.credits < 5) {
          setActiveModal("credits");
          return;
        }
        consultation = {
          key: generateIdempotencyKey(),
          userId: account.id,
          firebaseUid: firebaseUser.uid,
          text: question,
          type: consultationType,
          createdAt: new Date().toISOString(),
        };
        // Salva antes do envio para preservar a chave mesmo após atualizar esta aba.
        sessionStorage.setItem(pendingStorageKey(firebaseUser.uid), JSON.stringify(consultation));
      }
    } catch (error) {
      setPendingStorageError(error instanceof Error ? error.message : "O navegador não permitiu guardar a consulta. Nenhuma nova pergunta foi enviada.");
      return;
    }

    sendingRef.current = true;
    setLoading(true);
    setPendingStorageError("");
    setPendingConsultation(consultation);
    setInputText("");
    const controller = new AbortController();
    requestRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), 70_000);
    const isCurrentAccount = () =>
      auth.currentUser?.uid === consultation.firebaseUid &&
      currentUserRef.current?.id === consultation.userId &&
      requestRef.current === controller;

    const clearPending = () => {
      sessionStorage.removeItem(pendingStorageKey(consultation.firebaseUid));
      if (isCurrentAccount()) setPendingConsultation(null);
    };

    const showMessage = (text: string, id: string) => {
      if (!isCurrentAccount()) return;
      const message: ChatMessage = {
        id, userId: account.id, sender: "exu", text,
        timestamp: new Date().toISOString(),
      };
      setMessages(previous => [...previous.filter(item => item.id !== id), message]);
    };

    if (!recovering) {
      setMessages(previous => [...previous, {
        id: `usr_${consultation.key}`,
        userId: account.id,
        sender: "user",
        text: consultation.text,
        timestamp: consultation.createdAt,
      }]);
    }

    try {
      const token = await firebaseUser.getIdToken();
      if (!isCurrentAccount() || controller.signal.aborted) return;
      const response = await apiFetch("/api/exu/chat", {
        method: "POST",
        token,
        idempotencyKey: consultation.key,
        signal: controller.signal,
        body: JSON.stringify({
          text: consultation.text,
          type: consultation.type,
          idempotencyKey: consultation.key,
        }),
      });
      const data = await parseApiResponse<ChatApiResult>(response);
      if (!isCurrentAccount()) return;

      if (!response.ok) {
        const terminalRefund = data.code === "KEY_ALREADY_REFUNDED";
        // Esses status, na primeira tentativa, correspondem à rejeição antes do débito.
        const rejectedBeforeDebit = !recovering && [401, 402, 403, 413, 422, 429].includes(response.status);
        if (data.refunded === true || terminalRefund || rejectedBeforeDebit) {
          clearPending();
          setInputText(consultation.text);
          showMessage(
            data.error || "A solicitação não foi concluída. Confira sua conta antes de tentar novamente.",
            `err_${consultation.key}`,
          );
        } else {
          showMessage(
            `${data.error || "Ainda não foi possível confirmar o resultado da consulta."} Use “Verificar consulta pendente” para consultar novamente com a mesma identificação.`,
            `err_${consultation.key}`,
          );
        }
      } else if (
        data.success === false || !data.exuMessage ||
        typeof data.exuMessage.text !== "string" || !data.exuMessage.text.trim()
      ) {
        throw new Error("O servidor não retornou uma resposta válida. A consulta foi mantida para verificação.");
      } else {
        const reply = data.exuMessage;
        const answer: ChatMessage = {
          ...reply,
          id: reply.id || `exu_${consultation.key}`,
          userId: account.id,
          sender: "exu",
          timestamp: reply.timestamp || new Date().toISOString(),
          xpAwarded: Number.isFinite(data.xpAwarded) ? data.xpAwarded : 0,
        };
        setMessages(previous => [
          ...previous.filter(item =>
            item.id !== `err_${consultation.key}` &&
            item.id !== answer.id &&
            !(item.sender === "exu" && item.timestamp === answer.timestamp && item.text === answer.text)
          ).map(item => item.id === `usr_${consultation.key}` && data.userMessage?.id ? { ...item, id: data.userMessage.id } : item),
          answer,
        ]);
        clearPending();
        setRespostas(antes => ({ quantas: antes.quantas + 1, ultima: answer.id, pergunta: consultation.text }));
      }

      // Busca a conta atual: não reaplica saldo histórico nem soma XP de resposta repetida.
      try {
        const profileResponse = await apiFetch("/api/user/profile", { token, signal: controller.signal });
        const profile = await parseApiResponse<{ user?: UserProfile }>(profileResponse);
        if (profileResponse.ok && profile.user?.id === account.id && isCurrentAccount()) {
          setUser(profile.user);
        }
      } catch {
        // A falha ao atualizar o perfil não descarta a resposta nem reenvia a consulta.
      }
    } catch (error) {
      showMessage(
        controller.signal.aborted
          ? "O tempo de espera terminou, mas isso não confirma se a consulta foi concluída. Use “Verificar consulta pendente” para recuperar o resultado com a mesma identificação."
          : `${error instanceof Error ? error.message : "A conexão foi interrompida."} Use “Verificar consulta pendente” antes de iniciar outra consulta.`,
        `err_${consultation.key}`,
      );
    } finally {
      clearTimeout(timeout);
      if (requestRef.current === controller) {
        requestRef.current = null;
        sendingRef.current = false;
        setLoading(false);
      }
    }
  };

  // Na dor não se vende: quem falou de saúde, luto ou desespero não recebe oferta.
  const assunto = respostas.pergunta ? (horaDeAcolher(respostas.pergunta) ? "saude" : temaDe(respostas.pergunta)) : undefined;

  const vocalizeMessage = (text: string) => {
    AudioEngine.playPortalSwoosh();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/[*#🔱🔥]/g, "");
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = "pt-BR";
      utterance.rate = 0.95;
      utterance.pitch = 0.8; // Deep authoritative tone representing destiny
      window.speechSynthesis.speak(utterance);
    }
  };

  const conversas = conversasDe(messages);
  const excluirConversas = async (chaves: string[], quais: QuaisConversas) => {
    const ids = conversas.filter((c) => chaves.includes(c.chave)).flatMap((c) => c.ids);
    const guardadas = ids.filter((id) => !/^(usr|err|exu|chat)_/.test(id));
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const pedidos = quais === "todas" ? [{ todas: true }] : quais === "antigas" ? [{ antesDe: hoje.toISOString() }]
      : Array.from({ length: Math.ceil(guardadas.length / 400) }, (_, i) => ({ ids: guardadas.slice(i * 400, i * 400 + 400) }));
    const token = await auth.currentUser?.getIdToken();
    for (const pedido of pedidos) {
      const resposta = await apiFetch("/api/user/messages/delete", { method: "POST", token, body: JSON.stringify(pedido) });
      const dados = await parseApiResponse<{ success?: boolean; error?: string }>(resposta);
      if (!resposta.ok || !dados.success) throw new Error(dados.error || "Não foi possível excluir agora. Tente de novo.");
    }
    const ficam = messages.filter((m) => !ids.includes(m.id) && !m.id.startsWith("exu_welcome"));
    const saudacao = messages.find((m) => m.id.startsWith("exu_welcome"));
    if (!user) return;
    semRolar.current = ficam.length > 0;
    // A saudação que citava a conversa excluída é refeita no lugar.
    if (saudacao) setMessages(messages.filter((m) => !ids.includes(m.id)).map((m) => (m === saudacao ? { ...m, text: saudacaoDeExu(user, ficam) } : m)));
    else receber(user, ficam);
    if (quais === "antigas" || quais === "todas") setTemMais(false);
  };

  // A estrela fica guardada neste aparelho, por conta. A hora da resposta é a marca: não muda ao recarregar.
  useEffect(() => {
    if (!user?.id) { setFavorites([]); return; }
    try { setFavorites(JSON.parse(localStorage.getItem(`exu_marcados:${user.id}`) || "[]")); } catch { setFavorites([]); }
  }, [user?.id]);
  const handleFavorite = (marca: string) => {
    const nova = favorites.includes(marca) ? favorites.filter(f => f !== marca) : [...favorites, marca].slice(-300);
    setFavorites(nova);
    if (nova.length > favorites.length) AudioEngine.playCrystalBell();
    try { localStorage.setItem(`exu_marcados:${user?.id}`, JSON.stringify(nova)); } catch { /* sem armazenamento */ }
  };

  if (!checkedAuth) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center font-sans select-none">
        <div className="relative flex flex-col items-center">
          <div className="w-14 h-14 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-yellow-500/80 font-mono text-sm uppercase tracking-wider mt-5 animate-pulse">
            Invocando Caminhos Ocultos...
          </span>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-dvh bg-black pb-16 lg:pb-0 text-white relative overflow-x-clip font-sans select-none flex flex-col">

      {/* ========================================== */}
      {/* INDEPENDENT DE INSTALLED PORTAL EMBELLISHMENTS */}
      {/* ========================================== */}
      <style>{`
        @keyframes floatUpParticle {
          0% { transform: translateY(105vh) scale(0.6) rotate(0deg); opacity: 0; }
          20% { opacity: 0.8; }
          80% { opacity: 0.6; }
          100% { transform: translateY(-10vh) scale(1.3) rotate(360deg); opacity: 0; }
        }
        .energy-ember {
          position: absolute;
          background: radial-gradient(circle, #f59e0b 0%, #dc2626 50%, rgba(0,0,0,0) 100%);
          border-radius: 50%;
          pointer-events: none;
          animation: floatUpParticle linear infinite;
        }
        /* Custom horizontal grid masks */
        .mystic-ray {
          position: fixed;
          top: 0;
          bottom: 0;
          width: 2px;
          background: linear-gradient(to bottom, transparent, rgba(239, 68, 68, 0.4), transparent);
          box-shadow: 0 0 15px rgba(239, 68, 68, 0.6);
          pointer-events: none;
        }
        #chat_container {
          scrollbar-width: auto;
          scrollbar-color: #b45309 #18181b;
        }
        @keyframes exu-surge { from { opacity: 0; transform: translateY(6px); filter: blur(3px); } }
        .exu-surge { animation: exu-surge 1.1s ease-out backwards; }
        @keyframes exu-fumaca { to { transform: scale(1.18) translateY(-4%); } }
        .exu-fumaca { animation: exu-fumaca 16s ease-out forwards; }
        @media (prefers-reduced-motion: reduce) { .exu-surge, .exu-fumaca { animation: none; } }
        #chat_container::-webkit-scrollbar { width: 12px; }
        #chat_container::-webkit-scrollbar-track { background: #18181b; }
        #chat_container::-webkit-scrollbar-thumb { background: #b45309; border-radius: 9px; }
        /* Custom styled scrolls */
        .scrolling-pane::-webkit-scrollbar {
          width: 5px;
        }
        .scrolling-pane::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.3);
        }
        .scrolling-pane::-webkit-scrollbar-thumb {
          background: rgba(185, 28, 28, 0.4);
          border-radius: 9px;
        }



      `}</style>

     {/* FUNDO DA VINHETA */}
<div
  id="portal_espiritual"
  className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
>
  <img
  id="vinhete_video"
  src="/images/fundo.webp"
  alt=""
  className="w-full h-full object-cover"
/>
</div>

{/* PARTICULAS ENERGETICAS */}
<div id="particulas_energeticas" className="fixed inset-0 z-1 pointer-events-none overflow-hidden select-none">
  {Array.from({ length: 18 }).map((_, i) => {
    const randWidth = 4 + Math.random() * 8;
    const randLeft = Math.random() * 100;
    const randDuration = 10 + Math.random() * 15;
    const randDelay = Math.random() * 12;
    return (
      <div
        key={`energy_ember_${i}`}
        className="energy-ember"
        style={{
          width: `${randWidth}px`,
          height: `${randWidth}px`,
          left: `${randLeft}%`,
          animationDuration: `${randDuration}s`,
          animationDelay: `-${randDelay}s`,
        }}
      />
    );
  })}
</div>

      {/* NEVOA MISTICA */}
      <div id="nevoa_mistica" className="fixed inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black via-black/85 to-transparent pointer-events-none z-2 select-none" />
      <div className="fixed -bottom-10 left-10 w-96 h-96 bg-red-950/20 rounded-full blur-[120px] pointer-events-none z-1 animate-pulse" />
      <div className="fixed -bottom-10 right-10 w-96 h-96 bg-orange-950/15 rounded-full blur-[130px] pointer-events-none z-1 animate-pulse" style={{ animationDuration: "9000ms" }} />

      {/* RAIOS VERMELHOS  */}
      <div id="raios_vermelhos_left" className="mystic-ray left-[2%] opacity-45 sm:opacity-85 z-1" />
      <div id="raios_vermelhos_right" className="mystic-ray right-[2%] opacity-45 sm:opacity-85 z-1" />


      {/* ========================================== */}
      {/* TOPO                                       */}
      {/* ========================================== */}
      <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-red-950 bg-black/95 px-3 sm:px-6 select-none">

        {/* LOGO EXU RESPONDE */}
        <div 
          className="flex items-center gap-2 sm:gap-3 cursor-pointer group"
          onClick={() => {
            AudioEngine.playCrystalBell();
            window.location.hash = "";
          }}
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/60 border border-yellow-500/30 flex items-center justify-center shadow-[0_0_15px_rgba(245,158,11,0.25)] group-hover:border-yellow-400 group-hover:shadow-[0_0_20px_rgba(245,158,11,0.4)] transition-all">
            <span className="text-sm sm:text-xl animate-pulse text-yellow-500">🔱</span>
          </div>
          <div className="flex flex-col text-left">
            <span className="text-sm sm:text-base md:text-lg font-black tracking-[0.1em] sm:tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-amber-600 uppercase">
              EXU RESPONDE
            </span>
          </div>
        </div>

        <nav aria-label="Páginas" className="hidden items-center gap-1 lg:flex">
          {TELAS.map(({ id, nome, icone: Icone }) => (
            <a key={id} href={`#${id}`} aria-current={tela === id ? "page" : undefined} className={`flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-base font-bold ${tela === id ? "bg-red-900 text-yellow-300" : "text-zinc-100 hover:bg-zinc-900"}`}>
              <Icone className="h-5 w-5" /> {nome}
            </a>
          ))}
        </nav>

        {/* BOTAO LOGIN / USER PROFILE HUB */}
        <div className="flex items-center gap-2 sm:gap-4.5">
          {user && (
            <>
              {/* Wallet indicator */}
              <button
                type="button"
                onClick={() => {
                  AudioEngine.playCrystalBell();
                  setActiveModal("credits");
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-red-650/10 to-amber-700/15 border border-yellow-500/25 text-yellow-400 font-bold hover:border-yellow-400 transition cursor-pointer shadow-[0_0_8px_rgba(234,179,8,0.1)]"
              >
                <Coins className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '10s' }} />
                <span className="whitespace-nowrap text-sm font-black">{user.credits} <span className="text-xs text-amber-500">AXÉ</span></span>
              </button>
            </>
          )}

          {/* BOTÃO LOGIN/ENTRAR CONTROL */}
          {!user ? (
            <button
              id="botao_login_logged_out"
              onClick={() => {
                AudioEngine.playCrystalBell();
                setShowEntranceModal(true);
              }}
              className="min-h-[44px] px-6 rounded-full bg-yellow-500 hover:bg-yellow-400 text-black text-base font-extrabold tracking-wide transition-all duration-300 shadow-[0_0_15px_rgba(234,179,8,0.2)] cursor-pointer"
            >
              ENTRAR
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                id="botao_profile_logged_in"
                onClick={() => {
                  AudioEngine.playCrystalBell();
                  setActiveModal("profile");
                }}
                className="flex max-[359px]:hidden items-center gap-2 px-3 py-1 rounded-full border border-zinc-800 bg-zinc-950/80 hover:border-yellow-500/30 transition-all cursor-pointer text-left"
              >
                <div className="w-6.5 h-6.5 rounded-full overflow-hidden border border-yellow-500/30">
  <img
    src="/images/logo.webp"
    alt="Exu Responde"
    className="w-full h-full object-cover"
  />
</div>
                <div className="hidden md:block leading-none pr-1">
                  <div className="text-xs font-bold text-yellow-400 uppercase truncate max-w-[85px]">
                    {user.name}
                  </div>
                  <div className="text-xs font-mono text-zinc-300 uppercase tracking-wide font-black">
                    {user.level}
                  </div>
                </div>
              </button>

              <button
                onClick={handleLogout}
                title="Desconectar do Templo"
                className="p-2 rounded-full hover:bg-zinc-900/80 text-zinc-300 hover:text-red-500 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

      </header>


      {/* ========================================== */}
      {/* ÁREA PRINCIPAL                             */}
      {/* ========================================== */}


      {tela === "conversa" && (
      <section className="relative z-20 mx-auto flex h-[calc(100dvh-128px)] min-h-[400px] w-full max-w-7xl flex-col gap-2.5 px-2.5 py-2.5 sm:px-6 lg:grid lg:h-[calc(100dvh-64px)] lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-8 lg:py-5">
        <div className="flex shrink-0 items-center gap-3 max-lg:[@media(max-height:720px)]:hidden lg:flex-col lg:justify-center lg:gap-6 lg:pb-10 lg:text-center">
{/* AVATAR EXU CINEMATOGRAFICO */}
        <div id="avatar_exu_cinematografico" className="relative shrink-0 flex items-center justify-center select-none w-14 h-14 sm:w-20 sm:h-20 lg:w-[270px] lg:h-[270px]  transition-all origin-center">
          
          {/* External decorative spinning map rings */}
          <div className="absolute hidden lg:block lg:w-[292px] lg:h-[292px] rounded-full border border-yellow-500/15 animate-spin duration-[24s]" />
          <div className="absolute hidden lg:block lg:w-[310px] lg:h-[310px] rounded-full border border-dashed border-red-500/10 animate-reverse duration-[30s]" />
          
          {/* Thinking glow aura */}
          <div className={`absolute hidden lg:block lg:w-[280px] lg:h-[280px] rounded-full bg-gradient-to-tr from-red-650 to-yellow-500 filter blur-2xl lg:blur-3xl transition-all duration-700 ${
            loading ? "opacity-40 scale-110" : "opacity-15 scale-95"
          }`} />

          {/* Core high-end video frame */}
          <div className={`relative w-14 h-14 sm:w-20 sm:h-20 lg:w-[270px] lg:h-[270px] rounded-full p-[3px] lg:p-[4px] bg-gradient-to-b from-yellow-300 via-amber-500 to-yellow-600 shadow-[0_0_35px_rgba(245,158,11,0.35)] lg:shadow-[0_0_55px_rgba(245,158,11,0.45)] transition-all duration-500 ${
            loading ? "scale-95 shadow-[0_0_75px_rgba(220,38,38,0.6)] bg-gradient-to-b from-red-500 to-amber-600" : "hover:scale-105"
          }`}>
            <div className="w-full h-full rounded-full overflow-hidden bg-zinc-950 border border-black relative">
 <img
  src="/images/logo.webp"
  alt="Exu Responde"
  className="relative z-10 w-full h-full object-cover"
/>


              {/* Volumetric red smoke flare overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-red-950/40 via-transparent to-transparent pointer-events-none" />
              
              {/* Interactive Oracle computing ring indicator */}
              {loading && (
                <div className="absolute inset-0 border-2 border-red-500 rounded-full animate-ping" />
              )}
            </div>
          </div>

          {/* Floating trident icon emblem tag */}
          <div className="absolute hidden lg:flex lg:right-4 lg:bottom-4 lg:w-11 lg:h-11 rounded-full bg-black border border-red-500/50 items-center justify-center shadow-2xl z-10 transition-all group-hover:scale-110">
            <span className="text-sm sm:text-base text-yellow-500">🔱</span>
          </div>
        </div>

          <div className="min-w-0 rounded-2xl lg:bg-black/80 lg:p-4">
            <h1 className="text-xl max-[375px]:text-lg font-extrabold leading-tight text-white drop-shadow-[0_2px_4px_#000] lg:text-3xl">Salve sua banda, filho de fé.</h1>
            <p className="mt-1 text-base text-zinc-100 drop-shadow-[0_2px_3px_#000] lg:text-lg">Em que posso ajudar?</p>
          </div>
          <button type="button" onClick={abrirAgrado} className="hidden min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-red-700 bg-black/80 px-4 text-lg font-bold text-white hover:bg-red-950 cursor-pointer lg:flex">
            <Gift className="h-5 w-5 text-yellow-400" /> Deixar um agrado
          </button>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-red-900 bg-[#0b0706] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.92)] sm:p-5 lg:h-full lg:min-h-0">

          <div id="chat_container" ref={chatContainerRef} className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain pr-2 space-y-5 select-text" tabIndex={0} aria-label="Conversa com Exu" style={{ scrollbarGutter: "stable", overflowAnchor: "none" }}>
            
            {/* Standard Welcome layout fallback or Message Logs */}
            {messages.length === 0 ? (
              <div className="max-w-2xl rounded-2xl rounded-tl-none border border-[#4a2b22] bg-[#1d1614] p-4 sm:p-6">
                <PrimeiraPalavra onSeguir={(dia) => { setNascimento(dia); setShowEntranceModal(true); }} />
              </div>
            ) : (
              messages.map((msg, index) => {
                const isExu = msg.sender === "exu";
                const isFav = favorites.includes(msg.timestamp);
                const uniqueKey = `${msg.id || "msg"}-${msg.timestamp || ""}-${index}`;

                return (
                  <div
                    key={uniqueKey}
                    ref={index === messages.length - 1 ? lastMessageRef : null}
                    className={`flex gap-3 max-w-full sm:max-w-[92%] pb-1 ${isExu ? "mr-auto text-left" : "ml-auto flex-row-reverse text-right"}`}
                  >
                    {/* Small avatar circle */}
                    <div className={`w-8 h-8 rounded-full border hidden sm:flex items-center justify-center shrink-0 overflow-hidden font-mono text-sm select-none ${
                      isExu ? "bg-black border-red-900 text-yellow-500" : "bg-red-950/20 border-red-500/10 text-red-400"
                    }`}>
                      {isExu ? (
                        <img 
                          src="/images/logo.webp" 
                          alt="Exu Responde" 
                          className="w-full h-full object-cover" 
                        />
                      ) : (
                        "🕊️"
                      )}
                    </div>

                    {/* Chat Bubble card */}
                    <div className={`p-4 sm:p-5 rounded-2xl text-[17px] leading-7 sm:text-lg sm:leading-8 font-sans relative group select-text transition-all ${
                      isExu 
                        ? "bg-[#1d1614] border border-[#4a2b22] text-white rounded-tl-none shadow-md" 
                        : "bg-red-900 border border-red-700 text-white rounded-tr-none"
                    }`}>
                      {/* Action buttons drawer inside bot bubble */}
                      {isExu && !msg.id.startsWith("exu_welcome") && (
                        <div className="absolute top-2.5 right-2 px-1 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            title="Marcar este conselho"
                            aria-label="Marcar este conselho"
                            aria-pressed={isFav}
                            onClick={() => handleFavorite(msg.timestamp)}
                            className={`grid h-10 w-10 place-items-center rounded text-lg hover:bg-black/40 transition cursor-pointer ${isFav ? "text-yellow-500" : "text-zinc-300"}`}
                          >
                            ★
                          </button>
                        </div>
                      )}

                      {/* Content block */}
                      {isExu
                        ? <div className="tracking-wide pr-7 sm:pr-8 select-text">
                            {msg.mesa && msg.mesa.length > 0 && (
                              <div className="mb-4 border-l-4 border-yellow-500 bg-black/50 py-2 pl-3 pr-2" data-testid="mesa-do-jogo">
                                <p className="text-base font-bold text-yellow-400">O que saiu na mesa</p>
                                <ul className="mt-1">{msg.mesa.map((p) => <li key={p} className="text-base leading-snug text-white">{p}</li>)}</ul>
                              </div>
                            )}
                            <TextoDeExu texto={msg.text} chegando={msg.id === respostas.ultima} />
                          </div>
                        : <p className="whitespace-pre-line tracking-wide pr-7 sm:pr-8 select-text">{msg.text}</p>}

                      {/* Info line */}
                      <div className="mt-2 text-sm font-mono text-zinc-300 uppercase tracking-wide flex items-center justify-end gap-1.5 selection:bg-transparent">
                        <span>{new Date(msg.timestamp).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                        

{!loading && !pendingConsultation && conversas.some((c) => c.ids[c.ids.length - 1] === msg.id) && (
  <button type="button" onClick={() => setExcluir({ uma: conversas.find((c) => c.ids.includes(msg.id))!.chave })} className="order-last inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 font-sans text-base font-bold normal-case tracking-normal text-white underline decoration-white/40 underline-offset-4 hover:bg-black/40 cursor-pointer">
    <Trash2 className="h-4 w-4" /> Excluir
  </button>
)}

{msg.id !== "exu_welcome" && isExu && (
  <>
    {Number(msg.xpAwarded || 0) > 0 && (
      <>
        <span>•</span>
        <span className="text-yellow-500 font-bold">
          +{msg.xpAwarded} XP
        </span>
      </>
    )}

    {Number(msg.creditCharged || 0) > 0 && (
      <>
        <span>•</span>
        <span className="text-yellow-500 font-bold">
          -{msg.creditCharged} CRÉDITOS AXÉ
        </span>
      </>
    )}
  </>
)}


                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {loading && <EsperaDeExu pergunta={pendingConsultation?.text ?? ""} />}

            {!loading && !pendingConsultation && user && messages[messages.length - 1]?.sender === "exu" && (
              <CaminhosDaConversa
                key={messages[messages.length - 1].id}
                pergunta={ultimaPergunta(messages)?.text}
                onEscrever={escreverNoCampo}
                onAgrado={abrirAgrado}
              />
            )}

            <div aria-hidden="true" />
          </div>

          {/* BARRA DE CAMINHOS - FLOATING KEY CONTROLLERS */}
          {user && (
            <div className="flex gap-1 sm:gap-2 pb-2 pt-3 border-t border-zinc-900 select-none w-full">
              <button
                type="button"
                onClick={() => {
                  AudioEngine.playCrystalBell();
                  setActiveModal("profile");
                }}
                className="min-w-0 flex-auto sm:flex-1 min-h-[44px] px-1 sm:px-2 rounded-xl bg-zinc-950 hover:bg-red-950/20 border border-zinc-700 hover:border-yellow-500/20 text-xs min-[375px]:text-[13px] sm:text-base font-bold text-zinc-300 inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-all"
              >
                <User className="hidden sm:block w-4 h-4 shrink-0" />
                <span className="truncate">Perfil</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  AudioEngine.playCrystalBell();
                  setActiveModal("credits");
                }}
                className="min-w-0 flex-auto sm:flex-1 min-h-[44px] px-1 sm:px-2 rounded-xl bg-zinc-950 hover:bg-red-950/20 border border-zinc-700 hover:border-yellow-500/20 text-xs min-[375px]:text-[13px] sm:text-base font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer text-amber-500 transition-all"
              >
                <Coins className="hidden sm:block w-4 h-4 shrink-0" />
                <span className="truncate">Recarga</span>
              </button>




<button
  type="button"
  onClick={() => {
    AudioEngine.playCrystalBell();
    setShowSupportModal(true);
  }}
  className="min-w-0 flex-auto sm:flex-1 min-h-[44px] px-1 sm:px-2 rounded-xl bg-zinc-950 hover:bg-green-950/20 border border-zinc-700 hover:border-green-500/30 text-xs min-[375px]:text-[13px] sm:text-base font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer text-green-400 transition-all"
>
  <HelpCircle className="hidden sm:block w-4 h-4 shrink-0" />
  <span className="truncate">Suporte</span>
</button>

<button
  type="button"
  onClick={() => {
    AudioEngine.playCrystalBell();
    openLegalModal("termos");
  }}
  className="min-w-0 flex-auto sm:flex-1 min-h-[44px] px-1 sm:px-2 rounded-xl bg-zinc-950 hover:bg-yellow-950/20 border border-zinc-700 hover:border-yellow-500/30 text-xs min-[375px]:text-[13px] sm:text-base font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer text-yellow-500/90 transition-all"
>
  <ShieldCheck className="hidden sm:block w-4 h-4 shrink-0" />
  <span className="truncate">Legal</span>
</button>




              {user.role === "admin" && (
                <button
                  type="button"
                  onClick={() => {
                    AudioEngine.playCrystalBell();
                    setActiveModal("admin");
                  }}
                  className="min-w-0 flex-auto sm:flex-1 min-h-[44px] px-1 sm:px-2 rounded-xl bg-red-950/20 border border-red-500/20 hover:border-red-500 text-xs min-[375px]:text-[13px] sm:text-base font-bold text-red-100 inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-all"
                >
                  <Terminal className="hidden sm:block w-4 h-4 shrink-0" />
                  <span className="truncate">Painel</span>
                </button>
              )}
            </div>
          )}

          {/* CAMPO DE PERGUNTA GPT */}
          <div className="pt-2 border-t border-zinc-900">
            {pendingStorageError && (
              <p role="alert" className="mb-2 text-sm text-amber-200">{pendingStorageError}</p>
            )}
            {!loading && pendingConsultation?.userId === user?.id && pendingConsultation && (
              <div className="mb-2 rounded-xl border border-amber-500/40 bg-black/80 p-3">
                <p className="text-sm text-amber-100 mb-2">
                  Há uma consulta aguardando confirmação. Verifique o resultado antes de enviar outra pergunta.
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => { void handleSendMessage(); }}
                  className="rounded-lg border border-amber-500/60 px-3 py-2 text-sm text-amber-200 disabled:opacity-50"
                >
                  Verificar consulta pendente
                </button>
              </div>
            )}
            <form onSubmit={handleSendMessage} className="flex gap-2">
              <textarea
                id="campo_pergunta_gpt"
                rows={2}
                value={inputText}
                disabled={loading || Boolean(pendingConsultation)}
                maxLength={2000}
                aria-label="Sua pergunta para Exu"
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void handleSendMessage(); } }}
                placeholder={!user || user.credits >= 5 ? "Pergunte a Exu" : "Você precisa de 5 créditos. Toque em Recarga."}
                className="w-full min-w-0 flex-1 resize-none rounded-xl border-2 border-red-900 bg-black px-4 py-3 text-[17px] leading-6 text-white placeholder-zinc-400 focus:border-yellow-500 focus:outline-none disabled:opacity-60"
              />
              <button
                id="gpt_send_submit_btn"
                type="submit"
                disabled={loading || Boolean(pendingConsultation) || !inputText.trim()}
                aria-label="Enviar pergunta"
                className="px-5 py-3.5 rounded-xl font-bold bg-gradient-to-r from-yellow-300 via-amber-400 to-amber-600 hover:from-yellow-250 hover:to-amber-500 text-black shadow-md hover:shadow-yellow-500/10 cursor-pointer active:scale-95 transition-all flex items-center justify-center shrink-0 disabled:opacity-40"
              >
                <Send className="w-6 h-6 shrink-0" />
              </button>
            </form>

            <div className="mt-1 flex items-center justify-between gap-3 px-1 text-sm leading-tight text-zinc-300 select-none sm:flex-wrap">
              <div className="flex items-center gap-2">
                
                <span className="text-yellow-400">Cada consulta usa 5 créditos</span>
              </div>
              {user && conversas.length > 0 && (
                <button type="button" onClick={() => setExcluir({})} disabled={loading || Boolean(pendingConsultation)} className="inline-flex shrink-0 min-h-[44px] items-center gap-1.5 text-base font-bold text-white underline decoration-white/40 underline-offset-4 hover:text-yellow-400 disabled:opacity-50 cursor-pointer">
                  <Trash2 className="h-4 w-4" /> Excluir conversas
                </button>
              )}
              <div className="hidden items-center gap-2 text-zinc-300 sm:flex">
                <button
                  type="button"
                  onClick={() => openLegalModal("termos")}
                  className="hover:text-yellow-500 cursor-pointer underline"
                >
                  Termos
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => openLegalModal("privacidade")}
                  className="hover:text-yellow-500 cursor-pointer underline"
                >
                  Privacidade & LGPD
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => openLegalModal("responsabilidade")}
                  className="hover:text-yellow-500 cursor-pointer underline"
                >
                  Ética
                </button>
              </div>
            </div>
          </div>

        </div>

      </section>
      )}

      {tela !== "conversa" && (
        <div className="relative z-20 min-h-[calc(100dvh-64px)] bg-black/80">
          <div className="mx-auto w-full max-w-6xl px-3 py-6 sm:px-6 sm:py-10">
            {tela === "livro" && <BookOffer />}
          </div>
        </div>
      )}

      <nav aria-label="Páginas" className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-2 border-t border-red-900 bg-black lg:hidden">
        {TELAS.map(({ id, nome, icone: Icone }) => (
          <a key={id} href={`#${id}`} aria-current={tela === id ? "page" : undefined} className={`flex flex-col items-center justify-center gap-0.5 text-sm font-bold ${tela === id ? "bg-red-950 text-yellow-400" : "text-zinc-100"}`}>
            <Icone className="h-5 w-5" /> {nome}
          </a>
        ))}
      </nav>

      {/* OVERLAYS MODALS DRAWER ENGINE */}
      <AnimatePresence>
        
        {/* ENTRANCE REGISTER / LOGIN MODAL */}
        {showEntranceModal && (
          <motion.div
            key="entrance_modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/95 z-50 flex p-3 sm:p-4 overflow-y-auto overscroll-contain"
          >
            <div className="fixed inset-0 select-none pointer-events-none opacity-40 bg-[radial-gradient(circle_at_center,rgba(115,10,10,0.4)_0%,transparent_100%)]">
              <img
  src="/images/fundo.webp"
  alt=""
  className="w-full h-full object-cover filter brightness-[0.7] contrast-[1.15]"
/>
            </div>
            
            <div className="relative m-auto w-full max-w-lg z-10">
              <button
                onClick={() => {
                  AudioEngine.playCrystalBell();
                  setShowEntranceModal(false);
                }}
                className="relative z-50 mb-2 ml-auto block min-h-[44px] rounded-lg bg-black/80 px-4 text-base font-bold text-white cursor-pointer"
              >
                ✕ FECHAR
              </button>
              <PortalEntrance onLoginSuccess={handleLoginSuccess} nascimento={nascimento} />
            </div>
          </motion.div>
        )}

        {/* PROFILE DETAILED DRAWER */}
        {activeModal === "profile" && user && (
          <motion.div
            key="profile_drawer"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 180 }}
            className="fixed inset-0 bg-zinc-950 z-50 flex flex-col shadow-[0_-20px_50px_rgba(0,0,0,0.98)]"
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-zinc-900 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />
                <h2 className="text-sm sm:text-sm font-black font-mono uppercase tracking-[0.1em] sm:tracking-wider text-yellow-500 truncate max-w-[240px] sm:max-w-none">MEU PERFIL ESPIRITUAL & SINTONIA</h2>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 border border-zinc-800 rounded-lg hover:border-zinc-500 text-sm font-mono font-bold transition-all cursor-pointer text-center bg-black/40 hover:bg-zinc-900"
              >
                ✕ VOLTAR
              </button>
            </div>

            {/* Scrollable container */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-10">
              <div className="max-w-6xl mx-auto">
                <UserProfilePanel 
                  user={user}
                  onUpdateUser={syncUpdatedUser}
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* PREMIUM PACKAGES RECHARGES DRAWER */}
        {activeModal === "credits" && user && (
          <motion.div
            key="credits_drawer"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 180 }}
            className="fixed inset-0 bg-zinc-950 z-50 flex flex-col shadow-[0_-20px_50px_rgba(0,0,0,0.98)]"
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-zinc-900 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500 animate-pulse" />
                <h2 className="text-sm sm:text-sm font-black font-mono uppercase tracking-[0.1em] sm:tracking-wider text-yellow-500 truncate max-w-[240px] sm:max-w-none font-extrabold">ADQUIRIR CRÉDITOS DE AXÉ</h2>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 border border-zinc-800 rounded-lg hover:border-zinc-500 text-sm font-mono font-bold transition-all cursor-pointer text-center bg-black/40 hover:bg-zinc-900"
              >
                ✕ VOLTAR
              </button>
            </div>

            {/* Scrollable container */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-10">
              <div className="max-w-4xl mx-auto">
                <div className="text-center mb-8">
                  <h3 className="text-xl font-bold uppercase tracking-wider text-amber-100 font-mono">Energize suas Correntes</h3>
                  <p className="text-sm text-zinc-300 mt-1 max-w-md mx-auto">
                    A conversa com Exu continua daqui.
                  </p>
                </div>
                <PremiumCredits 
                  user={user}
                  onUpdateUser={syncUpdatedUser}
                  onClose={() => setActiveModal(null)}
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* ADMINISTRATIVE AUDITING CONTROL PANEL */}
        {activeModal === "admin" && user && user.role === "admin" && (
          <motion.div
            key="admin_drawer"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 180 }}
            className="fixed inset-0 bg-zinc-950 z-50 flex flex-col shadow-[0_-20px_50px_rgba(0,0,0,0.98)]"
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-zinc-900 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 sm:w-5 sm:h-5 text-red-500 animate-pulse" />
                <h2 className="text-sm sm:text-sm font-black font-mono uppercase tracking-[0.1em] sm:tracking-wider text-red-400 truncate max-w-[240px] sm:max-w-none">PAINEL ADMINISTRATIVO • EXU AUDITING</h2>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 border border-zinc-800 rounded-lg hover:border-zinc-500 text-sm font-mono font-bold transition-all cursor-pointer text-center bg-black/40 hover:bg-zinc-900"
              >
                ✕ VOLTAR
              </button>
            </div>

            {/* Scrollable container */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-10">
              <div className="max-w-6xl mx-auto">
                <AdminPanel user={user} />
              </div>
            </div>
          </motion.div>
        )}

        {/* SUPPORT MODAL */}
        {showSupportModal && (
          <motion.div
            key="support_modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div className="w-full max-w-sm rounded-3xl border border-yellow-500/30 bg-zinc-950 p-5 shadow-[0_0_35px_rgba(234,179,8,0.25)]">
              <h2 className="mb-5 text-center text-lg font-black text-yellow-400 tracking-wide">
                SUPORTE
              </h2>

              <button
                type="button"
                onClick={() =>
                  window.open(
                    "https://chat.whatsapp.com/JqXdWPrCVxz1NC9dXyMdso?s=cl&p=a&ilr=2&amv=1",
                    "_blank"
                  )
                }
                className="mb-4 w-full rounded-2xl bg-green-600 py-4 font-bold text-white"
              >
                🟢 Entrar no WhatsApp
              </button>

              <button
                type="button"
                onClick={() =>
                  window.open(
                    "https://t.me/+EOUhr0Xa2_00NDQ5",
                    "_blank"
                  )
                }
                className="mb-4 w-full rounded-2xl bg-sky-600 py-4 font-bold text-white"
              >
                🔵 Entrar no Telegram
              </button>

              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="w-full rounded-2xl bg-red-700 py-3 font-bold text-white"
              >
                Fechar
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

      {/* Global Legal Modal */}
      <LegalModal
        isOpen={legalModalOpen}
        initialTab={legalModalTab}
        onClose={() => setLegalModalOpen(false)}
      />
      <VoltaDaCompra userId={user?.id} onCreditos={(credits) => setUser((u) => (u ? { ...u, credits } : u))} />
      <RecadosDeExu
        pausado={tela !== "conversa" || janelaAberta || loading || Boolean(pendingConsultation)}
        nome={user?.name?.trim().split(/\s+/)[0] ?? ""}
        tema={assunto}
        creditos={user?.credits}
        respostas={respostas.quantas}
        onEscrever={escreverNoCampo}
        onAgrado={abrirAgrado}
        onRecarga={() => setActiveModal("credits")}
      />
      {excluir && <ExcluirConversas conversas={conversas} uma={excluir.uma} temMais={temMais} onFechar={() => setExcluir(null)} onExcluir={excluirConversas} />}
      {agradoAberto && <JanelaAgrado nome={primeiroNome(user?.name)} tema={assunto} onFechar={fecharAgrado} />}

      {/* Volta do Mercado Pago do Plano Especial: envio do comprovante no WhatsApp */}
      <SpecialOrderReturn />
    </main>
  );
}
