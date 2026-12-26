/** Recados de Exu: 30 do livro e 30 de agrado, em revezamento. Todo número do livro foi contado no próprio arquivo. */
import type { FotoAgrado, Tema } from './caminhos.js';

export type TipoDeRecado = 'livro' | 'agrado' | 'jogo' | 'recarga';
export interface Recado { tipo: TipoDeRecado; marca: string; chamada: string; texto: string; botao: string; foto?: FotoAgrado; /** O que o botão escreve no campo da conversa. */ pedido?: string }

type Linha = [marca: string, chamada: string, texto: string, botao: string, foto?: FotoAgrado];

const LIVRO: Linha[] = [
  ['Livro da casa', 'Quem não sabe, pergunta. Quem quer saber, lê.', 'São 3.985 páginas de fundamento. Exu abre a porteira, mas quem anda é você.', 'Quero o livro'],
  ['Exu e Pombagira', '81 oferendas, uma por uma', 'O que levar, onde deixar e para quê. Mais os assentamentos, os pontos e as falanges.', 'Quero estudar Exu'],
  ['Encruzilhada', 'Exu fala. O livro explica.', 'A palavra daqui tem raiz, e a raiz está escrita. Leve com você.', 'Levar o livro'],
  ['Ifá', 'Exu carrega o recado de Ifá', 'Os 256 odùs, um por um, com os itans, os conselhos e o ebó de cada um.', 'Conhecer os 256 odùs'],
  ['Ebós', '666 ebós num livro só', 'Item, quantidade e finalidade. Chega de receita pela metade na internet.', 'Ver o livro dos ebós'],
  ['Papo reto', 'Pare de juntar pedaço', 'Um recorte aqui, um áudio ali, e nada fecha. Aqui são doze partes, na ordem certa.', 'Quero tudo junto'],
  ['Pombagira', 'Muito além do boato', 'Maria Padilha, Mulambo e as falanges, contadas com fundamento e respeito.', 'Conhecer as falanges'],
  ['Faça a conta', 'Menos de 10 centavos a página', 'R$ 387 uma vez só, e o livro é seu. Sem mensalidade.', 'Quero por R$ 387'],
  ['São Cipriano', 'O feiticeiro que virou santo', 'O grande livro dele está aqui dentro: orações, segredos e a arte das cartas.', 'Abrir São Cipriano'],
  ['Quem é de terreiro', 'Caderno velho se perde', 'O fundamento organizado fica no seu celular, e você acha qualquer assunto em segundos.', 'Guardar o fundamento'],
  ['Búzios', 'Jogou e caiu Obará. E agora?', 'Quem responde, o que fala, o que pede. Os odùs do jogo, um por um.', 'Estudar os búzios'],
  ['Caminhos', 'Caminho fechado também se estuda', 'Abertura de caminhos e prosperidade, com o que usar e o cuidado de cada trabalho.', 'Abrir os caminhos'],
  ['Exu não é diabo', 'Quem estuda não tem medo', 'Conheça o orixá mensageiro pela tradição, e não pelo que inventaram dele.', 'Quero entender Exu'],
  ['Orí', 'Antes de Exu, a sua cabeça', 'Orí vem primeiro. O destino, a escolha e o borí, explicados com calma.', 'Cuidar do meu Orí'],
  ['Goetia', 'Os 72 espíritos de Salomão', 'Nome, título e o que se atribui a cada um. Sem fantasia de filme.', 'Ver a Goetia'],
  ['Tarot', 'As 78 cartas traduzidas', 'O que cada carta diz e como se lê. Tudo em português claro.', 'Estudar o Tarot'],
  ['Jurema', 'A fumaça também ensina', 'Catimbó, Jurema Sagrada e os Senhores Mestres do Nordeste.', 'Conhecer a Jurema'],
  ['Atende gente?', 'Seu consulente percebe', 'Quem responde com fundamento é procurado de novo. Tenha onde conferir.', 'Ter no meu acervo'],
  ['Folha e vela', 'Que banho? Que vela? Que dia?', 'Banhos, defumações e velas, como a tradição manda.', 'Ver banhos e velas'],
  ['Começando agora', 'Entre pela porteira certa', 'Sem susto e sem preconceito: a religião pela raiz, desde o começo.', 'Começar a estudar'],
  ['Iyámi', 'Respeito é o primeiro passo', 'As Mães Feiticeiras e a sociedade Ògbóni, sem medo e sem invenção.', 'Ler sobre as Iyámi'],
  ['Orixás', 'Quem é quem no axé', 'Cor, folha, comida, quizila e fundamento de cada orixá.', 'Conhecer os orixás'],
  ['No seu celular', 'Um terreiro de saber no bolso', 'É PDF. Lê no ônibus, na cama ou na encruzilhada.', 'Quero no celular'],
  ['Baralho Cigano', '36 cartas, 36 recados', 'O sentido de cada uma, do amor ao dinheiro.', 'Ver as 36 cartas'],
  ['Doze partes', 'De Ifá à Goetia', 'Orixás, Exu, Orí, Jurema, espíritos, ebós, São Cipriano e oráculos.', 'Ver as doze partes'],
  ['Numerologia e Cabala', 'Seu nome tem conta', 'Os números do nome, os 72 anjos e a conta passo a passo.', 'Fazer minha conta'],
  ['Pergunta boa', 'Cansou de resposta rasa?', 'Quem lê pergunta melhor. E quem pergunta melhor ouve mais de Exu.', 'Quero ir fundo'],
  ['Presente', 'Para quem é do santo', 'Tem alguém de axé na família? Este é presente para a vida inteira.', 'Dar de presente'],
  ['A raiz da consulta', 'O livro que serve de base a esta casa', 'As respostas daqui bebem desta fonte. Agora ela pode ser sua.', 'Beber da fonte'],
  ['Porteira aberta', 'Homem sábio sabe onde procurar', 'Está tudo no mesmo lugar. Falta só você abrir.', 'Abrir o livro'],
];

const AGRADO: Linha[] = [
  ['Agrado de Exu', 'Um charuto para o dono da rua', 'A conversa ajudou? Se quiser, deixe um charuto na porteira.', 'Deixar o charuto', 'charuto'],
  ['Padê', 'Farofa de dendê bem feita', 'No livro da casa, a farofa abre quase toda oferenda de Exu.', 'Oferecer o padê', 'pade'],
  ['Marafo', 'Um gole na encruzilhada', 'Marafo no chão, respeito na palavra. Só se for do seu coração.', 'Oferecer o marafo', 'marafo'],
  ['Vela acesa', 'Vermelha e preta', 'As duas cores do guardião. Quem quiser firmar a sua é bem-vindo.', 'Oferecer uma vela', 'vela'],
  ['Moeda na rua', 'Sete moedas no caminho', 'Exu gosta de movimento. O valor quem escolhe é você.', 'Deixar as moedas', 'moedas'],
  ['Laroyê', 'A palavra serviu?', 'Então agradeça como quiser. Um agrado, uma prece ou um simples obrigado.', 'Agradecer a Exu', 'coracao'],
  ['Porteira', 'Ajude a manter a porteira aberta', 'Seu agrado ajuda a casa a continuar de pé.', 'Ajudar a casa', 'mesa'],
  ['Pimenta', 'Sem pimenta não tem graça', 'Dedo-de-moça em volta do alguidar: assim o livro enfeita a de Tranca-Rua.', 'Pôr a pimenta', 'pimenta'],
  ['Conhaque', 'O gole de Tranca-Rua', 'Pano preto e vermelho, velas e conhaque. Está lá, na primeira das 81 oferendas.', 'Oferecer o conhaque', 'conhaque'],
  ['Sinceridade', 'Agrado não compra caminho', 'Não muda a leitura nem garante pedido. É gesto de quem gosta da casa.', 'Fazer um gesto', 'coracao'],
  ['Sete rosas', 'Para Maria Padilha', 'O livro conta sete rosas vermelhas para ela. A primeira pode ser sua.', 'Oferecer as rosas', 'rosas'],
  ['Comércio', 'Moeda para quem abre o balcão', 'Sete moedas e pemba amarela: o livro ensina a de Exu Comércio.', 'Deixar as moedas', 'moedas'],
  ['Meia-noite', 'A hora em que a rua cala', 'Uma vela acesa também é companhia.', 'Acender a vela', 'vela'],
  ['Alguidar', 'Barro, farofa e respeito', 'Coisa simples, feita com verdade, vale mais que luxo.', 'Montar o alguidar', 'pade'],
  ['Sete caminhos', 'Um agrado para cada esquina', 'Quem anda muito sabe: em toda esquina tem alguém tomando conta.', 'Deixar o meu', 'moedas'],
  ['Defumação', 'Fumaça que leva recado', 'Erva na brasa, pedido no pensamento.', 'Oferecer a fumaça', 'fumaca'],
  ['Gargalhada', 'Exu também ri', 'E ri mais quando é lembrado sem ninguém pedir nada em troca.', 'Fazer Exu rir', 'marafo'],
  ['Capa e cartola', 'Elegância de guardião', 'Palavra firme, charuto aceso e passo sem pressa.', 'Oferecer o charuto', 'charuto'],
  ['Flor vermelha', 'Uma flor para a encruzilhada', 'Flor também se oferece, quando vem com respeito.', 'Oferecer as rosas', 'rosas'],
  ['Brasa', 'O que arde também acorda', 'Pimenta no padê é pedido com pressa de chegar.', 'Pôr a pimenta', 'pimenta'],
  ['Conquista', 'O caminho abriu?', 'Vitória boa se divide. Conte para Exu e comemore do seu jeito.', 'Comemorar', 'mesa'],
  ['Segunda-feira', 'O dia dele', 'Segunda é de Exu. Mas agrado sincero não olha calendário.', 'Agradar hoje', 'charuto'],
  ['Noite fria', 'Um conhaque para quem vigia', 'Guardião não dorme cedo.', 'Oferecer o conhaque', 'conhaque'],
  ['Casa simples', 'Pouco também é muito', 'O que vale é a mão que oferece. O valor é livre.', 'Escolher o valor', 'coracao'],
  ['Pombagira', 'Uma rosa para a moça', 'Vermelha e aberta, como ela gosta de chegar.', 'Oferecer a rosa', 'rosas'],
  ['Mesa posta', 'Tudo no lugar certo', 'Vela, bebida, padê e flor. Quem monta a mesa sabe por que está montando.', 'Montar a mesa', 'mesa'],
  ['Firmeza', 'Sete velas, sete pedidos', 'Uma por vez, sem correr.', 'Acender a primeira', 'vela'],
  ['Limpeza', 'Deixe o pesado ir com a fumaça', 'E fique só com o que é seu.', 'Oferecer a fumaça', 'fumaca'],
  ['Palavra dada', 'Com agrado ou sem agrado', 'A porteira continua aberta para você do mesmo jeito.', 'Deixar um agrado', 'coracao'],
  ['Gratidão', 'Lembrou de Exu na hora boa?', 'Muita gente só lembra no aperto. Quem lembra na alegria é amigo.', 'Lembrar de Exu', 'mesa'],
];

const monta = (tipo: 'livro' | 'agrado', linhas: Linha[]): Recado[] =>
  linhas.map(([marca, chamada, texto, botao, foto]) => ({ tipo, marca, chamada, texto, botao, foto }));

export const RECADOS: Record<'livro' | 'agrado', Recado[]> = { livro: monta('livro', LIVRO), agrado: monta('agrado', AGRADO) };

/** Livro e agrado se revezam; cada lista só repete depois da volta completa. Quem já tem o livro ou dispensou o agrado vê só o outro. */
export function proximoRecado(vez: number, semLivro: boolean, semAgrado: boolean): Recado | null {
  if (semLivro && semAgrado) return null;
  if (semLivro || semAgrado) {
    const lista = RECADOS[semLivro ? 'agrado' : 'livro'];
    return lista[vez % lista.length];
  }
  const lista = RECADOS[vez % 2 === 0 ? 'livro' : 'agrado'];
  return lista[Math.floor(vez / 2) % lista.length];
}

type Trio = { livro: Omit<Recado, 'tipo'>; jogo: Omit<Recado, 'tipo'>; agrado: Omit<Recado, 'tipo'> };
/** Para cada assunto, o que o livro tem, o jogo que responde e a oferenda que combina. */
const POR_TEMA: Partial<Record<Tema, Trio>> = {
  amor: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Quem entende de paixão tem nome no livro', texto: 'Maria Padilha, Mulambo e as falanges da Pombagira, com as oferendas de cada uma.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Ainda ficou dúvida?', chamada: 'As cartas mostram o outro lado', texto: 'Três do baralho cigano, lidas uma por uma, sobre você e essa pessoa.', botao: 'Pedir as três cartas', pedido: 'Jogue o baralho cigano para mim sobre essa pessoa e eu', foto: 'cartas' },
    agrado: { marca: 'Assunto de coração', chamada: 'Rosas vermelhas para a moça', texto: 'O livro conta sete para Maria Padilha. Só se for do seu gosto.', botao: 'Oferecer as rosas', foto: 'rosas' },
  },
  dinheiro: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Dinheiro também tem fundamento', texto: 'Exu Comércio, Chama-Dinheiro e os ebós de prosperidade, com material e modo de fazer.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer olhar mais fundo?', chamada: 'Deixe os búzios falarem do seu bolso', texto: 'Duas caídas, dois odùs, e o que cada um diz sobre dinheiro.', botao: 'Pedir os búzios', pedido: 'Jogue os búzios para mim sobre a minha vida financeira', foto: 'cartas' },
    agrado: { marca: 'Movimento chama movimento', chamada: 'Sete moedas no caminho', texto: 'É a oferenda que o livro põe na porta do comércio. Você decide se quer.', botao: 'Deixar as moedas', foto: 'moedas' },
  },
  trabalho: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Há um ebó de Exu para emprego', texto: 'Está no livro, com o material, o lugar e a palavra que se diz.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer ver o passo seguinte?', chamada: 'O que passou, o que é, o que vem', texto: 'Três cartas do tarot só sobre o seu trabalho.', botao: 'Pedir as três cartas', pedido: 'Tire três cartas do tarot para mim sobre o meu trabalho', foto: 'cartas' },
    agrado: { marca: 'Dono das portas', chamada: 'Um charuto para quem abre a porta', texto: 'Gesto simples, de quem gostou da conversa.', botao: 'Deixar o charuto', foto: 'charuto' },
  },
  familia: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Casa em paz começa na cabeça', texto: 'Orí e borí: o cuidado com a cabeça de cada um, explicado passo a passo.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer ouvir mais?', chamada: 'O que os búzios dizem da sua casa', texto: 'Duas caídas, com o conselho de cada odù.', botao: 'Pedir os búzios', pedido: 'Jogue os búzios para mim sobre a minha família', foto: 'cartas' },
    agrado: { marca: 'Pela sua casa', chamada: 'Uma vela acesa', texto: 'Simples e firme. Só se for de coração.', botao: 'Oferecer uma vela', foto: 'vela' },
  },
  protecao: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Defesa se faz com conhecimento', texto: 'Banhos, defumações e o ebó contra olho-grande, com o que usar e como fazer.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer saber de onde vem?', chamada: 'Pergunte ao Ifá', texto: 'Um dos 256 odùs responde, com o conselho e o cuidado.', botao: 'Consultar o Ifá', pedido: 'Consulte o Ifá para mim sobre a minha proteção', foto: 'cartas' },
    agrado: { marca: 'Guardião da porteira', chamada: 'Um marafo para quem vigia', texto: 'Voluntário, como todo agrado sincero.', botao: 'Oferecer o marafo', foto: 'marafo' },
  },
  fe: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Você perguntou o que o livro responde', texto: 'Exu, Pombagira, orixás e os 256 odùs. A raiz do que você ouviu aqui está lá, inteira.', botao: 'Abrir o livro' },
    jogo: { marca: 'Quer ir além?', chamada: 'Deixe um odù falar com você', texto: 'O Ifá é lançado aqui mesmo, na conversa.', botao: 'Consultar o Ifá', pedido: 'Consulte o Ifá para mim sobre o meu caminho espiritual', foto: 'cartas' },
    agrado: { marca: 'Padê', chamada: 'Farofa de dendê no alguidar', texto: 'Farinha e azeite, mexidos com as mãos, como o livro ensina.', botao: 'Oferecer o padê', foto: 'pade' },
  },
  decisao: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Orí escolhe antes de você', texto: 'O livro mostra como a tradição cuida da cabeça antes de uma decisão grande.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Está entre dois caminhos?', chamada: 'Três moedas, seis linhas, um conselho', texto: 'O I Ching é o jogo de quem está para decidir.', botao: 'Jogar as moedas', pedido: 'Jogue as três moedas para mim sobre essa decisão', foto: 'moedas' },
    agrado: { marca: 'Encruzilhada', chamada: 'Uma vela onde os caminhos se cruzam', texto: 'Só se você quiser deixar a sua.', botao: 'Oferecer uma vela', foto: 'vela' },
  },
};

export interface MomentoDoRecado {
  vez: number;
  /** Primeiro nome de quem está na conta; vazio para visitante. */
  nome: string;
  /** Assunto da última pergunta desta visita; sem pergunta, sem assunto. */
  tema?: Tema;
  creditos?: number;
  semLivro: boolean;
  semAgrado: boolean;
}

/** O recado certo para o momento: depois da pergunta, fala do assunto dela; sem pergunta, segue a volta dos 60. */
export function escolherRecado(m: MomentoDoRecado): Recado | null {
  // Na hora da dor, Exu não vende nada.
  if (m.tema === 'saude') return null;
  if (m.tema && m.creditos !== undefined && m.creditos < 5 && m.vez % 2 === 0) {
    return {
      tipo: 'recarga', marca: m.nome ? `${m.nome}, a conversa parou aqui` : 'A conversa parou aqui', chamada: 'Ficou pergunta no ar?',
      texto: 'Os seus créditos não chegam para a próxima consulta. A Recarga começa em R$ 49, com 10 consultas.', botao: 'Continuar a conversa', foto: 'fumaca',
    };
  }
  const trio = m.tema && POR_TEMA[m.tema];
  if (trio) {
    const ordem = (['livro', 'jogo', 'agrado'] as const).filter((t) =>
      (t !== 'livro' || !m.semLivro) && (t !== 'agrado' || !m.semAgrado) && (t !== 'jogo' || (m.creditos ?? 0) >= 5));
    if (ordem.length) {
      const tipo = ordem[m.vez % ordem.length];
      const r = trio[tipo];
      return { tipo, ...r, marca: m.nome ? `${m.nome}, ${r.marca[0].toLowerCase()}${r.marca.slice(1)}` : r.marca };
    }
  }
  return proximoRecado(m.vez, m.semLivro, m.semAgrado);
}

export const AGRADO_LINK = 'https://livepix.gg/portalvipbrasil';
export const AGRADO_AVISO =
  'O agrado pelo LivePix é voluntário. Não dá créditos, não muda nem apressa a consulta e não garante pedido, proteção ou resultado.';

/** Cada agrado vem das oferendas do livro da casa (Parte III, Exu e Pombagira). */
export const AGRADOS: Array<{ nome: string; texto: string; valor: string; foto: FotoAgrado; temas?: Tema[] }> = [
  { nome: 'Vela', texto: 'Vermelha e preta, as cores do guardião.', valor: 'R$ 10', foto: 'vela', temas: ['familia', 'decisao'] },
  { nome: 'Charuto', texto: 'Aceso ao lado do alguidar.', valor: 'R$ 20', foto: 'charuto', temas: ['trabalho'] },
  { nome: 'Pimenta', texto: 'Sete dedos-de-moça, como na de Tranca-Rua.', valor: 'R$ 25', foto: 'pimenta' },
  { nome: 'Marafo', texto: 'Um pouco no chão, em volta da oferenda.', valor: 'R$ 30', foto: 'marafo', temas: ['protecao'] },
  { nome: 'Rosas vermelhas', texto: 'Sete, para Maria Padilha.', valor: 'R$ 40', foto: 'rosas', temas: ['amor'] },
  { nome: 'Padê', texto: 'Farinha e dendê, mexidos com as mãos.', valor: 'R$ 50', foto: 'pade', temas: ['fe'] },
  { nome: 'Conhaque', texto: 'O gole de Tranca-Rua na encruzilhada.', valor: 'R$ 60', foto: 'conhaque' },
  { nome: 'Sete moedas', texto: 'A de Exu Comércio, para o caminho render.', valor: 'R$ 70', foto: 'moedas', temas: ['dinheiro'] },
  { nome: 'Mesa completa', texto: 'Vela, bebida, padê e rosas, tudo posto.', valor: 'R$ 150', foto: 'mesa' },
  { nome: 'Do seu coração', texto: 'Você escolhe quanto. Exu agradece igual.', valor: 'Livre', foto: 'coracao' },
];

/** O que combina com o assunto da pessoa vem primeiro. */
export const agradosPara = (tema?: Tema) => [...AGRADOS].sort((a, b) => Number(Boolean(tema && b.temas?.includes(tema))) - Number(Boolean(tema && a.temas?.includes(tema))));
