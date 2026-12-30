import React, { useEffect } from "react";
import { ShieldCheck, FileText, Lock, AlertTriangle, ArrowLeft, Mail, HeartHandshake, Scale, Award } from "lucide-react";

export type LegalRoute =
  | "termos"
  | "privacidade"
  | "cookies"
  | "pagamentos-creditos"
  | "reembolso"
  | "responsabilidade"
  | "lgpd"
  | "contato";

interface PublicLegalPageProps {
  route: LegalRoute;
  onNavigateHome: () => void;
}

const LEGAL_METADATA: Record<LegalRoute, { title: string; desc: string; label: string }> = {
  termos: {
    title: "Termos de Uso | Exu Responde",
    desc: "Termos e condições de uso da plataforma Exu Responde para consultas espirituais e oráculos.",
    label: "Termos de Uso",
  },
  privacidade: {
    title: "Política de Privacidade | Exu Responde",
    desc: "Transparência sobre tratamento de dados pessoais, bases legais e segurança no Exu Responde.",
    label: "Política de Privacidade",
  },
  cookies: {
    title: "Política de Cookies | Exu Responde",
    desc: "Informações sobre cookies necessários, de sessão e de preferências no Exu Responde.",
    label: "Política de Cookies",
  },
  "pagamentos-creditos": {
    title: "Pagamentos e Créditos de Axé | Exu Responde",
    desc: "Regras de aquisição de créditos de Axé, segurança de pagamentos Mercado Pago e vigência.",
    label: "Pagamentos & Créditos",
  },
  reembolso: {
    title: "Política de Reembolso e Estorno | Exu Responde",
    desc: "Diretrizes claras sobre cancelamento, estorno de transações e preservação de créditos.",
    label: "Reembolso & Estorno",
  },
  responsabilidade: {
    title: "Termo de Responsabilidade Espiritual | Exu Responde",
    desc: "Natureza reflexiva e de sabedoria ancestral das consultas, sem promessas absolutas de milagres.",
    label: "Responsabilidade Espiritual",
  },
  lgpd: {
    title: "Direitos do Titular LGPD | Exu Responde",
    desc: "Como exercer seus direitos previstos pela Lei Geral de Proteção de Dados (Lei 13.709/2018).",
    label: "Conformidade LGPD",
  },
  contato: {
    title: "Canais Oficiais de Atendimento | Exu Responde",
    desc: "Entre em contato com a equipe de suporte e guardiões do portal Exu Responde.",
    label: "Canais de Contato",
  },
};

export default function PublicLegalPage({ route, onNavigateHome }: PublicLegalPageProps) {
  const meta = LEGAL_METADATA[route] || LEGAL_METADATA.termos;

  useEffect(() => {
    document.title = meta.title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute("content", meta.desc);

    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) {
      canonicalLink.setAttribute("href", `https://exu-responde.vercel.app/${route}`);
    }
  }, [meta, route]);

  return (
    <div className="min-h-screen bg-black text-zinc-200 font-sans p-4 sm:p-8 flex flex-col items-center">
      <div className="w-full max-w-4xl bg-zinc-950 border border-yellow-500/20 rounded-3xl p-6 sm:p-10 shadow-2xl">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-800 pb-6 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 shrink-0 rounded-full overflow-hidden bg-zinc-900 border border-yellow-500/40 p-1">
              <img src="/images/logo.webp" alt="Exu Responde" className="w-full h-full object-cover" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black font-mono tracking-wider text-yellow-400 uppercase">
                {meta.label}
              </h1>
              <p className="text-base text-zinc-300">Exu Responde • Portal de Sabedoria Ancestral</p>
            </div>
          </div>

          <button
            onClick={onNavigateHome}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-yellow-400 border border-yellow-500/30 text-sm font-mono font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Portal
          </button>
        </div>

        {/* Content Body */}
        <div className="mt-8 text-lg leading-relaxed text-zinc-100 space-y-6">
          {route === "termos" && (
            <>
              <h2 className="text-xl font-bold text-amber-200">1. Aceitação dos termos</h2>
              <p>
                Ao usar o Exu Responde, você declara ter 18 anos ou mais e concorda com estas condições.
              </p>
              <h2 className="text-xl font-bold text-amber-200">2. O que o site oferece</h2>
              <p>
                Consultas na conversa com Exu, os jogos (búzios, tarot, Ifá, baralho cigano, numerologia e outros) e o livro Zé Pelintra Carioca em PDF. As cartas, os búzios e os demais sorteios são feitos no servidor na hora do pedido. Nenhuma leitura é garantia de acontecimento futuro.
              </p>
              <h2 className="text-xl font-bold text-amber-200">3. Créditos de Axé</h2>
              <p>
                Cada consulta usa 5 créditos. Os créditos são comprados pelo Mercado Pago. O livro e os agrados são pagos pelo LivePix e não dão créditos.
              </p>
              <h2 className="text-xl font-bold text-amber-200">4. Conduta</h2>
              <p>
                É proibido usar automações, criar várias contas para burlar créditos ou usar o site para fins ilegais.
              </p>
            </>
          )}

          {route === "privacidade" && (
            <>
              <h2 className="text-xl font-bold text-amber-200">1. O que guardamos</h2>
              <p>
                Nome, e-mail, data de nascimento e, se você informar, hora e local. Também guardamos as suas perguntas e as respostas, para você rever a conversa e para Exu lembrar do que já foi falado.
              </p>
              <h2 className="text-xl font-bold text-amber-200">2. Para que usamos</h2>
              <p>
                Para calcular o signo, a posição dos astros e os números, responder às consultas, cobrar os créditos e proteger a conta contra fraude. Não vendemos os seus dados.
              </p>
              <h2 className="text-xl font-bold text-amber-200">3. Dados de outra pessoa</h2>
              <p>
                Se você escrever o nome ou o nascimento de alguém, isso fica na sua conversa, como parte da pergunta. Não criamos perfil dessa pessoa.
              </p>
              <h2 className="text-xl font-bold text-amber-200">4. Quem processa</h2>
              <p>
                A conta e o banco de dados ficam no Firebase, do Google. O texto das consultas é processado em servidores do Google para gerar a resposta. Os pagamentos ficam com o Mercado Pago e o LivePix.
              </p>
              <h2 className="text-xl font-bold text-amber-200">5. Seus direitos</h2>
              <p>
                Você pode pedir acesso, correção ou exclusão dos seus dados pelos canais da página de contato.
              </p>
            </>
          )}

          {route === "cookies" && (
            <>
              <h2 className="text-xl font-bold text-amber-200">Cookies e armazenamento no aparelho</h2>
              <p>
                Usamos o que é necessário para manter a sua conta aberta, proteger contra fraude e lembrar os recados e os conselhos que você marcou.
              </p>
              <h2 className="text-xl font-bold text-amber-200">Medição de acessos</h2>
              <p>
                Usamos o Google Analytics para saber quantas pessoas visitam o site e quais telas abrem. Você pode bloquear esses cookies no seu navegador.
              </p>
            </>
          )}

          {route === "pagamentos-creditos" && (
            <>
              <h2 className="text-xl font-bold text-amber-200">Créditos</h2>
              <p>
                Plano Prata: R$ 49,00 por 50 créditos. Plano Ouro: R$ 120,00 por 125 créditos. Cada consulta ou jogo usa 5 créditos.
              </p>
              <h2 className="text-xl font-bold text-amber-200">Pagamento</h2>
              <p>
                A recarga e o plano especial Magia do Tarot são pagos pelo Mercado Pago. O livro e os agrados são pagos pelo LivePix.
              </p>
            </>
          )}

          {route === "reembolso" && (
            <>
              <h2 className="text-lg font-bold text-amber-200">Garantia de Preservação e Estorno</h2>
              <p>
                Se uma consulta paga falhar e a resposta não chegar, os créditos voltam para a sua conta.
              </p>
              <p>
                Para cancelamento de pacotes de créditos não utilizados, o titular pode acionar nossos canais em até 7 dias após a compra, conforme o Código de Defesa do Consumidor.
              </p>
            </>
          )}

          {route === "responsabilidade" && (
            <>
              <h2 className="text-lg font-bold text-amber-200">Termo de Responsabilidade Espiritual</h2>
              <p>
                As orientações espirituais trazidas pelos oráculos destinam-se ao autoconhecimento, reflexão estratégica e direcionamento pessoal na jornada do consulente.
              </p>
              <p>
                Nenhuma leitura espiritual substitui aconselhamento médico, psicológico, jurídico ou financeiro profissional formal.
              </p>
            </>
          )}

          {route === "lgpd" && (
            <>
              <h2 className="text-lg font-bold text-amber-200">Seus Direitos Sob a LGPD (Lei 13.709/2018)</h2>
              <p>
                Você pode, a qualquer momento: saber se tratamos os seus dados, ter acesso a eles, corrigir o que estiver errado e pedir a exclusão da conta. Faça o pedido pelos canais da página de contato.
              </p>
            </>
          )}

          {route === "contato" && (
            <>
              <h2 className="text-xl font-bold text-amber-200">Fale com a casa</h2>
              <p>
                Para conta, pagamento, créditos ou seus dados, chame em um destes canais:</p>
              <p className="flex flex-col gap-3 sm:flex-row">
                <a className="rounded-xl bg-green-700 px-6 py-4 text-center font-bold text-white" href="https://chat.whatsapp.com/JqXdWPrCVxz1NC9dXyMdso?s=cl&p=a&ilr=2&amv=1" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                <a className="rounded-xl bg-sky-700 px-6 py-4 text-center font-bold text-white" href="https://t.me/+EOUhr0Xa2_00NDQ5" target="_blank" rel="noopener noreferrer">Telegram</a>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
