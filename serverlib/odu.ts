/** O odù da vida (ọmọ odù), jogado como o livro ensina e guardado na conta, e os trabalhos do odù que saiu, sem deixar nenhum de fora. */
import { MERINDILOGUN_ODUS } from '../src/oraculos/buziosEngine.js';
import type { BookQuestion } from './services/bookContextService.js';
import { jogarOmoOdu, oduDasMaos, omoOduValido, type OmoOdu } from '../src/oraculos/omoOdu.js';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const MEU_ODU = /\b(meu|minha|meus) (\w+ ){0,2}odus?\b|\bodus? (\w+ ){0,3}(me (rege|regem|governa|acompanha)|rege (a )?minha vida|da minha vida|(que )?eu (nasci|sou|carrego)|(em )?que (eu )?nasci)\b|\b(qual|que) odu (eu )?(sou|nasci|carrego|pertenco)\b|\bsou (filh[oa] )?de (qual|que) odu\b|\bomo odu\b|\bodus? (de|do) (meu )?nascimento\b/;
const DA_VIDA = /\b(verdadeir[oa]|nascimento|nasci|pessoal|de cabeca|regente|destino|omo odu)\b|\bvida\b/;
const DO_MOMENTO = /\b(hoje|agora|amanha|semana|mes|ano|momento|do dia|fim de semana)\b/;

/** "Qual meu odù verdadeiro?" quer o odù da vida; "meu odù de hoje" quer a caída do momento. */
export function pedeOduDaVida(mensagem: string): boolean {
  const t = plano(mensagem);
  return MEU_ODU.test(t) && (DA_VIDA.test(t) || !DO_MOMENTO.test(t));
}

/** Joga uma vez e guarda na conta: quem pergunta de novo recebe o mesmo odù. */
export async function oduDaVida(db: any, uid: string): Promise<{ odu: OmoOdu; novo: boolean }> {
  const ref = db.collection('users').doc(uid);
  return db.runTransaction(async (t: any) => {
    const guardado = (await t.get(ref)).data()?.omoOdu;
    if (omoOduValido(guardado)) return { odu: { maos: guardado.maos, pontos: guardado.pontos, em: guardado.em }, novo: false };
    const odu = jogarOmoOdu();
    t.update(ref, { omoOdu: odu });
    return { odu, novo: true };
  });
}

const DE_EGUN = new Set([4, 9, 10, 11, 13]);
const DE_EXU = new Set([1, 6, 7, 11]);
const PONTOS = ['Norte', 'Sul', 'Leste', 'Oeste'];

/** Vale para todo odù que sai: o que é do livro, de quem é e o que não se inventa. */
const FIEL_AO_ODU = `FIEL AO LIVRO
- Só escreva "o livro ensina", "o livro diz" ou "o itan conta" para o que está nos trechos. De cada perna, sozinha, diga só o nome: o que ela quer dizer por si é capítulo de outro odù.
- Quando o livro fala da mulher, do homem não iniciado, do awo, do afilhado ou dos filhos de um orixá, diga de quem ele fala. Não passe para quem pergunta o que é de outro.
- Conte o itan com o motivo e o fim que o livro dá, sem criar outro.
- Ebó, amuleto e trabalho: ensine os do capítulo deste odù, com todo o material, a quantidade e o modo que estão ali. O que o livro diz em uma linha, como "tomar banhos com pétalas de flores", vai em uma linha, e diga que ele não dá a receita: não crie cor, folha, hora, lua, reza nem modo de preparar.
- Se o capítulo não traz trabalho próprio, diga isso e conte o que o itan mandou sacrificar, com a palavra do livro.`;

/** Regra do opelê: o odù que caiu agora responde à pergunta; não é o da vida da pessoa. */
export const REGRA_DO_OPELE = `Este odù é o que caiu agora, no opelê, para esta pergunta; não é o odù de nascimento da pessoa. Os preceitos e as proibições são dos filhos deste odù: diga assim, e não "o seu tabu". Se ela chamou de "meu odù", explique essa diferença em uma frase e diga que o odù da vida se acha com oito mãos de búzios: basta perguntar "qual é o meu odù de nascimento?".
${FIEL_AO_ODU}`;

/** O método e quem confirma o odù, como estão na Parte V. */
export const ENTRADAS_DO_ODU_DA_VIDA: BookQuestion[] = [
  { query: 'Como achar o ọmọ odù, o odù de uma vida', wholeSection: { chapter: /^o jogo de b[uú]zios \(I\)/i, start: /^como achar o/i, radius: 60 }, take: 3 },
  { query: 'O caminho até babaláwo Ìsẹ̀fá primeira iniciação odù pessoal proibições', names: ['O caminho até babaláwo'], take: 1 },
];

export function mesaDoOduDaVida({ odu, novo }: { odu: OmoOdu; novo: boolean }, fuso: string) {
  const ifa = oduDasMaos(odu.maos);
  const nome = (n: number) => `${MERINDILOGUN_ODUS[n].name} (${n})`;
  const lado = (inicio: number) => [0, 2, 4, 6].map((i) => odu.maos[inicio + i]).map((n) => `${n} → ${n % 2 === 0 ? 'I' : 'II'}`).join(', ');
  const ligados = odu.pontos.flatMap((n) => (DE_EXU.has(n) || DE_EGUN.has(n) ? [`${nome(n)} é ligado a ${[DE_EXU.has(n) && 'Exu', DE_EGUN.has(n) && 'Egún'].filter(Boolean).join(' e a ')}`] : []));
  const dia = new Date(odu.em).toLocaleDateString('pt-BR', { timeZone: fuso });
  return {
    ifa,
    regra: `A PESSOA QUER SABER O ODÙ DA VIDA DELA. O livro da casa ensina a achar esse odù, o ọmọ odù, com oito mãos de búzios. O jogo foi feito de verdade, ${novo ? 'agora' : `em ${dia}, e está guardado na conta dela: não se joga outra vez, porque ele rege a vida inteira`}.
O QUE SAIU
- Antes, os quatro pontos: ${odu.pontos.map((n, i) => `${PONTOS[i]}, ${nome(n)}`).join('; ')}. ${ligados.length ? `${[...new Set(ligados)].join('; ')}.` : 'Nenhum deles é ligado a Exu nem a Egún.'}
- As oito mãos deram ${odu.maos.join(', ')} búzios abertos. Par é traço simples (I); ímpar, duplo (II).
- Coluna da direita (1ª, 3ª, 5ª e 7ª mãos): ${lado(0)}. Deu ${ifa.right}, a primeira perna.
- Coluna da esquerda (2ª, 4ª, 6ª e 8ª mãos): ${lado(1)}. Deu ${ifa.left}, a segunda perna.
- O ỌMỌ ODÙ DELA É ${ifa.name}. Não troque nem diga que saiu outro.
COMO RESPONDER
1. Já no primeiro parágrafo diga com todas as letras: o seu odù é ${ifa.name}. Conte as oito mãos e como as duas colunas deram esse nome.${novo ? ' Diga que ele fica guardado na conta e não muda.' : ` Diga que ele saiu em ${dia} e continua o mesmo.`}
2. Em uma frase, o que caiu nos quatro pontos${ligados.length ? ' e a ligação com Exu ou Egún' : ''}, sem fazer medo: o livro manda olhar isso antes, e não diz que muda o odù.
3. Em uma frase, a verdade inteira: o livro diz que odù não se tira por data de nascimento nem por conta, e que na casa de Ifá a pessoa conhece o seu odù no Ìsẹ̀fá, a primeira iniciação, com o babaláwo.
4. Depois ensine o odù dela pelo capítulo do livro: o que ele diz, o ire e o osogbo, um itan e os preceitos. Aqui o que o livro diz dos filhos deste odù vale para ela.
5. Se ela perguntou de ebó, feche com o ebó, o amuleto e os trabalhos do capítulo, inteiros.
${FIEL_AO_ODU}`,
  };
}

const E_TRABALHO = /\b(trabalhos?|ebos?|amasi|banhos?|ase|amuletos?|segurancas?|segredos?|colar|remedios?|protecao|folhas?)\b/;
const NAO_E_TRABALHO = /^(\d+ )?(\w )?(rezas?|as rezas|o que|itans?|preceitos?|resumo|fundamentos?|o misterio|codigo)\b/;
/** Com estes, o texto do livro não vai sozinho: precisa do aviso de quem escreve. */
const PEDE_AVISO = /p[oó]lvora|veneno|comigo-ningu|mamona|trombeta|espirradeira|merc[uú]rio|azougue|chumbo|beb(e|er|ida)|comida|d[aá]-se (de|para|a) (beber|comer|tomar)|ch[aá]\b|infus|toma-se um|tomad[ao]\b|sopa|ingerir|engol|gr[aá]vid/i;
const FRACAS = new Set('para com sem dos das deste desta odu trabalho trabalhos ebo pelo pela uma que contra quando atras'.split(' '));

export interface Trabalho { titulo: string; texto: string }

/** Os trabalhos do capítulo deste odù que vieram nos trechos do livro, um por um. */
export function trabalhosDoCapitulo(livro: string, odu: string): Trabalho[] {
  const alvo = plano(odu);
  const secoes = new Map<string, string>();
  for (const linha of livro.split('\n')) {
    const m = /^\d+\. \[[^|\]]*\| ([^|\]]*?) › ([^|\]]*?) \| [^\]]*\]: "([\s\S]*)"$/.exec(linha);
    if (!m) continue;
    // Em dois Méjì do livro as partes viraram capítulos numerados: "8. Trabalhos de Ọ̀ṣẹ́ Méjì".
    const partido = /^\d+(-\w)?\.\s/.test(m[1]);
    const secao = partido ? m[1] : m[2];
    if (partido ? !` ${plano(m[1])} `.includes(` ${alvo} `) : plano(m[1].replace(/\(.*$/, '')) !== alvo) continue;
    if (!E_TRABALHO.test(plano(secao)) || NAO_E_TRABALHO.test(plano(secao))) continue;
    const texto = m[3].replace(/\[Página \d+\]\s*/g, '');
    const antes = secoes.get(secao);
    secoes.set(secao, antes ? `${antes.replace(/…$/, '')} ${texto.replace(/^•?\s*…/, '')}` : texto);
  }
  return [...secoes].flatMap(([secao, texto]) => {
    // "1. Banho. Banhos com…  2. Para agradar Ọ̀ṣun. Dezesseis…": cada número é um trabalho.
    const inicios: number[] = [];
    for (let n = 1, de = 0; ; n++) {
      const achou = new RegExp(`(^|\\s)${n}\\. (?=\\p{Lu}|“)`, 'u').exec(texto.slice(de));
      if (!achou) break;
      inicios.push(de + achou.index);
      de += achou.index + achou[0].length;
    }
    if (!inicios.length) return [{ titulo: secao.replace(/^\d+(-\w)?\.\s*/, '').trim(), texto: texto.trim() }];
    return inicios.map((i, k) => {
      const item = texto.slice(i, inicios[k + 1]).trim().replace(/^\d+\.\s*/, '');
      const fim = item.search(/[.:]\s/);
      return fim > 0 && fim < 110 ? { titulo: item.slice(0, fim), texto: item.slice(fim + 1).trim() } : { titulo: item.slice(0, 80).replace(/\s\S*$/, ''), texto: item };
    });
  });
}

const citou = (resposta: string, titulo: string) => {
  const palavras = [...new Set(plano(titulo.replace(/\(.*$/, '')).split(' ').filter((w) => w.length > 3 && !FRACAS.has(w)))];
  if (!palavras.length) return ` ${resposta} `.includes(` ${plano(titulo)} `);
  return palavras.filter((w) => resposta.includes(w)).length / palavras.length >= 0.6;
};

/** Pediu ebó e um trabalho do odù ficou de fora: ele entra com as palavras do livro, antes da pergunta final. */
export function completarTrabalhos(texto: string, livro: string, odu: string): string {
  const resposta = plano(texto);
  const faltam = trabalhosDoCapitulo(livro, odu).filter((t) => !citou(resposta, t.titulo));
  if (!faltam.length) return texto;
  const inteiros = faltam.reduce((n, t) => n + t.texto.length, 0) <= 1_600;
  const lista = faltam.map((t) => (inteiros && !PEDE_AVISO.test(t.texto) ? `- **${t.titulo}:** ${t.texto}` : `- **${t.titulo}**`));
  const soNome = lista.some((l) => l.endsWith('**'));
  const bloco = `**O livro traz ainda em ${odu}**\n${lista.join('\n')}${soNome ? '\n\nPeça pelo nome o que você quiser, dizendo o odù, que eu ensino inteiro.' : ''}`;
  const paragrafos = texto.trimEnd().split(/\n{2,}/);
  const fecho = paragrafos.length > 1 && /\?\s*\**\s*$/.test(paragrafos[paragrafos.length - 1]) ? paragrafos.pop() : undefined;
  return [...paragrafos, bloco, ...(fecho ? [fecho] : [])].join('\n\n');
}
