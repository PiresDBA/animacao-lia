# Guia de estilo: explicador em 3D pixelado ("Como funciona X?")

Guia para um modelo de IA fazer um vídeo vertical curto neste estilo com three.js. Tudo aqui foi medido quadro a quadro (30 fps) em capturas de tela de um reel da página estudada (@engineeredwithin1, "como funciona uma escova elétrica"): os primeiros 5 s em 375 x 586 px e mais 12,6 s em 294 x 459 px. As medidas em "% da largura" valem para qualquer tamanho de tela.

O que copiar é o visual, a gramática dos planos, o ritmo e o jeito das faixas. A história, o objeto, os textos e a música são seus.

## 1. O estilo em uma frase
Um objeto do dia a dia em 3D, desenhado em baixa resolução como jogo antigo, com a casca virando "raio X" para a câmera passear por dentro, peça por peça, enquanto faixas de texto e etiquetas entram na batida de uma música animada. Ninguém fala. Não tem personagem: o objeto é o protagonista.

## 2. Técnica
- **Motor:** three.js numa página HTML, um quadro por vez, tudo calculado a partir do número do quadro (nada de relógio do sistema, nada aleatório sem semente).
- **Pixel:** renderize a cena num alvo pequeno e amplie sem suavizar (vizinho mais próximo). Na referência, 1 pixel do desenho mede perto de 1/375 da largura da tela. Use 360 x 640 ampliado 3x para 1080 x 1920.
- **Paleta:** no shader final, troque cada cor pela mais próxima de uma paleta fixa (perto de 36 cores) e use pontilhado ordenado (matriz de Bayer 4 x 4) entre as duas cores mais próximas. O degradê do céu e as sombras viram faixas pontilhadas. Na referência o pontilhado é discreto: aparece no fundo e nas sombras, não no objeto inteiro.
- **Casca fantasma (raio X):** três passes por quadro: (A) a cena inteira, (B) a cena sem a casca, (C) uma máscara com uma cor chapada por peça da casca e preto no resto. No shader final, onde a máscara tem casca, mostre B com um leve tom azul claro, e pinte de branco o pixel onde a máscara muda de cor para o vizinho. Sai o contorno de 1 pixel da referência.
- **Troca opaco para raio X:** dissolva com o próprio pontilhado durante o giro de câmera (6 quadros), não com transparência suave.
- **Interface:** um canvas 2D do mesmo tamanho do alvo pequeno, desenhado só com retângulos inteiros. Texto: desenhe em branco num canvas à parte, corte o alfa num limiar (pixel é 0 ou 1), pinte e cole. Fonte serifada grossa pede 1 px de espaço entre letras e limiar mais alto, senão as letras fecham.
- **Fontes:** uma serifada grossa (slab) para faixas, etiquetas e palavras de gibi; uma fonte de pixel sem serifa para o painel de cima; números do visor em 7 segmentos desenhados à mão.

## 3. Objeto e peças
- Formas simples e arredondadas, sem textura. Cor chapada por peça, uma cor por função.
- Casca clara (branco e cinza azulado). Peças de dentro saturadas: amarelo, salmão, verde água, vermelho, azul, cobre.
- No raio X a casca vira um tom mais claro que o fundo, com contorno branco fino. As peças de dentro ficam opacas e na cor cheia.
- Em cada parada, só uma ou duas peças são o assunto. O resto fica de cenário.
- A peça do momento se mexe em ciclo (gira, balança, sobe e desce) enquanto a câmera fica parada.

## 4. Cenário e cores
- Abertura: fundo dramático atrás do objeto (na referência, um close no uso do objeto; nas capas da página, pôr do sol retrô com sol listrado). No resto: fundo azul marinho quase vazio, com parede e chão só sugeridos.
- Cores medidas: fundo `#242842` e `#2D3150`, parede `#42485E`, chão `#212740`, cinza lilás `#5D6284`, branco `#F2F5F1`, amarelo `#E2B66F`, salmão `#DB7B73`, vermelho `#B7525E`, azul `#567FDB`, cobre `#A77445`, creme das faixas `#F3E6C8`, moldura dourada `#E2C882`, visor verde `#9AE8C4`.
- Pontinhos brancos de 1 pixel espalhados no fundo (poeira, estrelas), poucos.

## 5. Câmera
- Uma câmera só, contínua. Quase não há corte seco: ela **gira e desliza** de uma parada para a outra em 4 a 7 quadros e para.
- Paradas medidas: 2,2 s, 1,6 s, 1,2 s, 1,7 s, 1,3 s, 1,9 s, 1,0 s, 1,8 s. Mediana 1,6 s. Em 10 s cabem 6 ou 7 paradas.
- O passeio segue o caminho da força dentro da máquina (da ponta para o motor, do motor para a pilha). Cada parada muda bem de escala e de ângulo.
- Parada = câmera quase imóvel (deriva de poucos graus). Quem se mexe é a peça.
- O objeto ocupa de 60% a 90% da largura. Pode sair pelas bordas.

## 6. Luz
- Luz principal de cima e da esquerda, sombra suave em poucos degraus. Sem sombra projetada dura.
- Um brilho branco de 1 a 2 quadros (estrelinha de 4 pontas) no objeto durante a abertura.

## 7. Texto na tela (sempre em MAIÚSCULAS, 2 a 5 palavras)
Posições em % da altura da tela, tamanhos em % da largura. As capturas cortavam a base do vídeo, então as alturas supõem um quadro 9:16 medido a partir do topo.
1. **Painel fixo no topo (a 13% da altura), o tempo todo:** três blocos numa linha. Esquerda: ícone num quadrado colorido + estado ("REAL SPEED", "SLOWING...", "64x SLOWER", "x2 FASTER!"). Meio: barra de 6 ou 7 gomos com tampa vermelha. Direita: rótulo minúsculo em duas linhas + visor verde com número que corre + ícone azul. Altura do painel: 6% da largura. Quando o estado muda, o bloco vira uma linha branca por 2 a 3 quadros e volta com o texto novo.
2. **Faixa de título (de 18% a 27% da altura):** caixa creme com moldura dourada e listras diagonais vermelho e verde nas pontas, 92% da largura, duas linhas, letra serifada escura (maiúscula com 4,6% da largura de altura) com as palavras-chave em vermelho. Embaixo, pendurada, uma faixa vermelha menor (61% da largura) com um número de impacto ("128 STROKES EVERY SECOND"). Está na tela desde o quadro 0 e some no primeiro giro.
3. **Faixa de seção (a 21% da altura):** a mesma caixa, uma linha, 60% a 75% da largura, letra quase do tamanho do título (4,3% da largura), com um círculo vermelho numerado no canto de cima à esquerda (1, 2, 3). É uma pergunta ou uma afirmação curta ("WHAT SWINGS IT?", "INSIDE THE MOTOR").
4. **Etiquetas de peça:** caixinha creme com uma barrinha colorida à esquerda, uma palavra ("PIN", "SHAFT", "WHEEL", "LEVER") na mesma letra serifada (3,6% da largura), e uma linha fina até um quadradinho branco em cima da peça. A caixa fica parada, a linha acompanha a peça.
5. **Palavras de gibi:** inclinadas, com contorno escuro grosso ("POP!", "CLICK!", "LEFT", "RIGHT"), ao lado do que acontece, com 2 ou 3 anéis finos abrindo.
6. **Marca do canal:** minúscula (letra de 6 px), branca, à esquerda, a 75% da altura.
- **Entrada:** nada desliza nem faz fade. A faixa aparece num quadro só, 1 quadro em versão "flash" (fundo branco, letra vermelha, sem listras, um pouco acima) e no seguinte já está no lugar. Etiqueta igual.
- **Pulso:** o quadradinho da etiqueta acende (disco branco de 2 quadros, depois um anel) uma vez por batida.

## 8. Ritmo
- Os eventos caem numa grade de mais ou menos 12,5 quadros (0,42 s, perto de 144 BPM) e na metade dela. A imagem dá esse número; o som não pôde ser medido nas capturas.
- O giro de câmera começa numa batida. A faixa nova entra de meia a uma batida depois. As etiquetas entram uma por batida. O pulso das peças é na batida.
- Uma seção nova a cada 4 a 8 batidas. Sempre tem algo novo na tela em menos de 1 s.
- Para um vídeo a 30 fps, 150 BPM facilita: 1 batida = 12 quadros exatos.

## 9. Padrão de roteiro
1. Título-pergunta: "Como funciona X?" + um número que impressiona.
2. O objeto funcionando por fora, em velocidade real, com uma onomatopeia.
3. Raio X: 3 a 5 seções numeradas, cada uma com uma frase curta, uma ou duas peças nomeadas e um som.
4. Fecho: "tudo junto", o objeto inteiro funcionando de novo.
Todo número mostrado precisa ser verdadeiro. Confira antes.

## 10. Som
- Música instrumental animada, do começo ao fim, sem voz.
- Um efeito curto em cada entrada: clique na etiqueta, "plim" na faixa, sopro no giro de câmera, o som da própria máquina na onomatopeia.

## 11. Checklist antes de entregar
- [ ] A imagem tem pixel visível e do mesmo tamanho na cena e no texto?
- [ ] Só cores da paleta? Pontilhado só onde tem degradê?
- [ ] O painel de cima fica do primeiro ao último quadro?
- [ ] Toda faixa e toda etiqueta entra num quadro de batida, com 1 quadro de flash?
- [ ] Cada parada mostra uma peça diferente, em outra escala, e essa peça se mexe?
- [ ] Giros de 4 a 7 quadros, paradas de 1 a 2,5 s?
- [ ] Texto curto, em maiúsculas, legível no celular?
- [ ] Os números batem com a fonte?

## 12. Pedido de exemplo para o modelo
"Leia este guia e as imagens de referência. Faça em three.js um vídeo de 10 s, 1080 x 1920, 30 fps, neste estilo, explicando como funciona [objeto]. Renderize a cena em 360 x 640 e amplie 3x sem suavizar, com paleta fixa e pontilhado no shader. Música a 150 BPM feita em código; toda faixa e todo giro de câmera numa batida. Textos em português, curtos. Depois renderize, olhe os quadros e me diga o que ficou diferente da referência."
