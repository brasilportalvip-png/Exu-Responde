/** Recados de Exu: 30 do livro e 30 de agrado, em revezamento. Todo número do livro foi contado no próprio arquivo. */
import type { Desenho } from '../components/Desenhos';

export type TipoDeRecado = 'livro' | 'agrado';
export interface Recado { tipo: TipoDeRecado; marca: string; chamada: string; texto: string; botao: string; desenho?: Desenho }

type Linha = [marca: string, chamada: string, texto: string, botao: string, desenho?: Desenho];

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
  ['Padê', 'Farofa de dendê bem feita', 'É a comida que Exu mais gosta de ver no alguidar.', 'Oferecer o padê', 'pade'],
  ['Marafo', 'Um gole na encruzilhada', 'Marafo no chão, respeito na palavra. Só se for do seu coração.', 'Oferecer o marafo', 'marafo'],
  ['Vela acesa', 'Vermelha e preta', 'As duas cores do guardião. Quem quiser firmar a sua é bem-vindo.', 'Oferecer uma vela', 'vela'],
  ['Moeda na rua', 'Sete moedas no caminho', 'Exu gosta de movimento. O valor quem escolhe é você.', 'Deixar as moedas', 'moedas'],
  ['Laroyê', 'A palavra serviu?', 'Então agradeça como quiser. Um agrado, uma prece ou um simples obrigado.', 'Agradecer a Exu', 'coracao'],
  ['Porteira', 'Ajude a manter a porteira aberta', 'Seu agrado ajuda a casa a continuar de pé.', 'Ajudar a casa', 'mesa'],
  ['Pimenta', 'Sem pimenta não tem graça', 'Um punhado no padê e a rua acorda.', 'Pôr a pimenta', 'pimenta'],
  ['Dendê', 'O azeite que faz andar', 'Dendê no alguidar é carinho de quem conhece.', 'Oferecer o dendê', 'dende'],
  ['Sinceridade', 'Agrado não compra caminho', 'Não muda a leitura nem garante pedido. É gesto de quem gosta da casa.', 'Fazer um gesto', 'coracao'],
  ['Capa nova', 'Preta por fora, vermelha por dentro', 'Capa de guardião pega sereno a noite toda. Quer ajudar na nova?', 'Ajudar na capa', 'cartola'],
  ['Tridente', 'Ferro também se lustra', 'Um agrado para o ferro da casa continuar brilhando.', 'Cuidar do ferro', 'tridente'],
  ['Meia-noite', 'A hora em que a rua cala', 'Exu está de pé. Se quiser fazer companhia, a cadeira é sua.', 'Fazer companhia', 'vela'],
  ['Alguidar', 'Barro, farofa e respeito', 'Coisa simples, feita com verdade, vale mais que luxo.', 'Montar o alguidar', 'pade'],
  ['Sete caminhos', 'Um agrado em cada esquina', 'Você passou por uma delas hoje. Exu viu.', 'Deixar o meu', 'moedas'],
  ['Cachimbo', 'Fumaça que leva recado', 'Um pouco de fumo para a conversa render.', 'Oferecer o fumo', 'cachimbo'],
  ['Gargalhada', 'Exu também ri', 'E ri mais quando é lembrado sem ninguém pedir nada em troca.', 'Fazer Exu rir', 'marafo'],
  ['Cartola', 'Elegância de guardião', 'Cartola, bengala e palavra firme. Quer ajudar no traje?', 'Ajudar no traje', 'cartola'],
  ['Cravo vermelho', 'Uma flor para a encruzilhada', 'Exu recebe flor, sim. Principalmente quando vem com respeito.', 'Oferecer o cravo', 'cravo'],
  ['Mel na ponta', 'Para adoçar a palavra', 'Nem tudo na rua é amargo.', 'Pôr o mel', 'mel'],
  ['Conquista', 'O caminho abriu?', 'Vitória boa se divide. Conte para Exu e comemore do seu jeito.', 'Comemorar', 'mesa'],
  ['Segunda-feira', 'O dia dele', 'Segunda é de Exu. Mas agrado sincero não olha calendário.', 'Agradar hoje', 'charuto'],
  ['Tambor', 'O couro pede cuidado', 'Tambor que chama Exu também precisa de reparo.', 'Ajudar no tambor', 'tambor'],
  ['Casa simples', 'Pouco também é muito', 'O que vale é a mão que oferece. O valor é livre.', 'Escolher o valor', 'coracao'],
  ['Pombagira', 'Uma rosa para a moça', 'Champanhe, rosa e perfume. Ela agradece com gargalhada.', 'Oferecer a rosa', 'rosa'],
  ['Estrada', 'Quem caminha sente sede', 'Um copo d’água na porteira também é agrado.', 'Oferecer a água', 'agua'],
  ['Galo da madrugada', 'O dia vem vindo', 'Exu guardou a noite. Um café cai bem agora.', 'Pagar o café', 'cafe'],
  ['Fio de conta', 'Vermelho, preto e axé', 'Some a sua conta ao fio da casa.', 'Somar uma conta', 'conta'],
  ['Palavra dada', 'Com agrado ou sem agrado', 'A porteira continua aberta para você do mesmo jeito.', 'Deixar um agrado', 'coracao'],
  ['Gratidão', 'Lembrou de Exu na hora boa?', 'Muita gente só lembra no aperto. Quem lembra na alegria é amigo.', 'Lembrar de Exu', 'cravo'],
];

const monta = (tipo: TipoDeRecado, linhas: Linha[]): Recado[] =>
  linhas.map(([marca, chamada, texto, botao, desenho]) => ({ tipo, marca, chamada, texto, botao, desenho }));

export const RECADOS: Record<TipoDeRecado, Recado[]> = { livro: monta('livro', LIVRO), agrado: monta('agrado', AGRADO) };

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

export const AGRADO_LINK = 'https://livepix.gg/portalvipbrasil';
export const AGRADO_AVISO =
  'O agrado pelo LivePix é voluntário. Não dá créditos, não muda nem apressa a consulta e não garante pedido, proteção ou resultado.';

export const AGRADOS: Array<{ nome: string; texto: string; valor: string; desenho: Desenho }> = [
  { nome: 'Vela', texto: 'Vermelha e preta, as cores do guardião.', valor: 'R$ 10', desenho: 'vela' },
  { nome: 'Café', texto: 'Passado na hora, para quem vigia a noite.', valor: 'R$ 15', desenho: 'cafe' },
  { nome: 'Charuto', texto: 'Para a conversa render na porteira.', valor: 'R$ 20', desenho: 'charuto' },
  { nome: 'Pimenta', texto: 'Ardida, do jeito que a rua gosta.', valor: 'R$ 25', desenho: 'pimenta' },
  { nome: 'Marafo', texto: 'Um gole na encruzilhada, com respeito.', valor: 'R$ 30', desenho: 'marafo' },
  { nome: 'Dendê', texto: 'O azeite que acorda o alguidar.', valor: 'R$ 35', desenho: 'dende' },
  { nome: 'Rosa vermelha', texto: 'Para a moça que anda com ele.', valor: 'R$ 40', desenho: 'rosa' },
  { nome: 'Padê', texto: 'Farofa, dendê e pimenta bem feitos.', valor: 'R$ 50', desenho: 'pade' },
  { nome: 'Sete moedas', texto: 'Movimento para o senhor da rua.', valor: 'R$ 70', desenho: 'moedas' },
  { nome: 'Cartola', texto: 'Elegância de guardião.', valor: 'R$ 100', desenho: 'cartola' },
  { nome: 'Mesa completa', texto: 'Velas, marafo e padê, tudo posto.', valor: 'R$ 150', desenho: 'mesa' },
  { nome: 'Do seu coração', texto: 'Você escolhe quanto. Exu agradece igual.', valor: 'Livre', desenho: 'coracao' },
];

/** O chamado do agrado, que muda ao longo da visita. */
export const CHAMADOS = [
  'Agrade Exu', 'Um charuto para Exu', 'Acenda uma vela', 'Ofereça um padê', 'Um marafo na encruzilhada',
  'Sete moedas no caminho', 'Uma rosa para a moça', 'Pague um café para Exu', 'Lembre de Exu', 'Monte a mesa de Exu',
];
