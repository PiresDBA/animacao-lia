# Guia de estilo: documentário de mapa (estudado no canal Vox)

Este guia descreve o estilo visual dos trechos de mapa dos documentários explicativos do canal Vox, medido quadro a quadro em dois vídeos do canal, e como refazer esse estilo em código com three.js. Ele serve para criar um vídeo novo, com história, textos e desenhos próprios. Não é para copiar o vídeo de ninguém.

## 1. O que foi medido
- Dois vídeos do canal, baixados em 720p: um sobre a Amazônia (trecho de mapa de 1:50 a 2:33) e um sobre Hong Kong (trechos de 3:09 a 3:23 e de 5:51 a 6:06).
- Os originais estão em 23,976 quadros por segundo. Os tempos abaixo estão em segundos e já convertidos para quadros de 30 fps, que é a taxa em que o vídeo novo é feito.
- Como foi lido: uma folha de contato a cada meio segundo, todos os quadros em volta de cada mudança, diferença média entre quadros para achar os cortes e as pausas, e pontos casados entre quadros para medir o zoom da câmera.

## 2. Técnica e stack
- Uma página HTML com three.js. Tudo é desenhado em código: nada de foto, nada de mapa baixado.
- O mapa é uma textura pintada em canvas 2D e aplicada num plano. As outras peças (rótulos, cartões, data) são planos menores, cada um com sua textura de canvas, colocados em alturas diferentes acima do mapa.
- Uma câmera de perspectiva (campo de visão de 28 graus) olha o mapa de cima, um pouco inclinada, e se move. Como as peças estão em alturas diferentes, elas deslizam umas sobre as outras quando a câmera anda. É isso que dá a sensação de profundidade.
- Materiais sem luz (MeshBasicMaterial), todos transparentes, sem teste de profundidade e com ordem de desenho fixa de baixo para cima. Assim nada pisca nem atravessa.
- O estado de cada quadro é uma função pura do tempo: `render(t)` posiciona tudo a partir de `t`. Nada de `Math.random` sem semente, nada de relógio do sistema. Texturas que mudam (cartão sendo montado, texto sendo datilografado) são repintadas só quando o estado delas muda.
- Um passe final na tela inteira: vinheta leve, grão e uma variação mínima de brilho por quadro, tudo calculado a partir do número do quadro.
- Resolução 1920 x 1080, 30 fps.

## 3. "Personagens"
Não há personagens. Quem faz o papel deles:
- **O país ou região em destaque**: recebe uma cor ou uma hachura de lápis por cima do mapa e um nome grande.
- **Os lugares**: um quadradinho e o nome ao lado.
- **Os cartões**: fotos de arquivo em preto e branco com uma grade fina por cima. No vídeo novo, a foto é trocada por um desenho de formas simples em tons de cinza (morros, baía, barquinhos), com retícula e grão para parecer impresso.
- **Recortes redondos**: no vídeo de Hong Kong, dois círculos coloridos com uma gravura dentro e o nome embaixo. Aqui, um disco de papel com um diagrama desenhado.

## 4. Cenário: o mapa
Dois acabamentos aparecem no canal. O primeiro é o deste guia.
- **Papel de arquivo**: fundo creme, traço fino a nanquim, uma área pintada de azul claro a lápis, uma linha vermelha desenhada por cima, tarjas amarelas com letra preta.
- **Satélite escuro**: oceano quase preto, continente verde, a região em verde mais escuro, letras creme.

Como pintar o mapa de papel no canvas:
1. Papel: cor base e milhares de fibras curtas claras e escuras, com pontinhos. Por cima, manchas grandes e suaves, pintas de ferrugem e as duas dobras da folha (uma linha clara colada numa linha escura).
2. Quadriculado de 5 em 5 graus em traço fino (20% de opacidade), com os graus escritos pequenos.
3. Linhas d'água: o contorno do continente traçado 5 vezes, do mais largo e fraco ao mais estreito e forte, em azul acinzentado. O continente pintado por cima cobre a metade de dentro.
4. Terra um tom mais escura que o papel, costa a nanquim, fronteira tracejada (traço, ponto), rios finos em azul acinzentado, hachuras curtas para a cordilheira.
5. Nomes: países em versalete serifado e espaçado, bem fracos. Oceanos em letras muito espaçadas. Cidades da época com um círculo pequeno e o nome em serifa pequena. Rosa dos ventos e um quadro de título.
6. O contorno é uma lista de pontos (longitude, latitude) escrita à mão. Cada trecho é dividido em pedaços de 8 unidades com um pequeno desvio de uma semente fixa, para o traço não ficar reto.
7. Nitidez: o mapa inteiro a 1 pixel por unidade e a região do close pintada de novo, pela mesma função, a 3 pixels por unidade.

## 5. Câmera
Medido nos trechos de mapa:
- **Não há corte dentro do mapa.** Cada trecho de mapa é um plano contínuo de 9 a 13,5 s. Os cortes vão para imagens de arquivo e entrevistas, que duram de 0,5 a 4 s.
- **Empurra e segura.** A câmera faz um movimento de 1,0 a 1,8 s (30 a 54 quadros) e para. Aproximações de 1,26 a 2,5 vezes. Afastamentos de 0,55 a 0,80 vezes. O movimento acelera e freia, com o pico no meio (até 1,45 vezes de zoom em meio segundo).
- **Pausas** de 1,8 a 10,5 s. No mapa digital a imagem fica totalmente parada e só os rótulos mudam. No mapa de papel e nas fotos há um avanço lento de 0,3% a 1,5% por segundo.
- Na entrada do trecho, a câmera já vem em movimento no primeiro quadro.
- Quase sempre de cima. Um plano do vídeo de Hong Kong tem o mapa bem inclinado, em perspectiva (perto de 45 graus), com as tarjas deitadas no papel.

No vídeo novo:
- Quatro movimentos em 15 s: 0 a 1,5 s (chega no país), 3,4 a 4,7 s (vai para a costa), 5,9 a 7,5 s (recua para o centro), 11,0 a 12,4 s (fecha no ponto).
- Inclinação de 6 a 12,5 graus no plano aberto, de 15 a 17 no plano médio e de 31 a 34,5 nos dois closes.
- Nas pausas a câmera continua: desliza de lado de 30 a 55 unidades do mapa (1 grau de latitude são 40 unidades) e gira de 4 a 6,5 graus. É pouco, mas faz os cartões escorregarem sobre o mapa.

## 6. Luz
Não há luz de cena. A sensação de luz vem de três coisas pintadas:
- sombra macia embaixo de cada peça levantada, deslocada para baixo e para a direita na proporção da altura da peça (0,16 da altura em x, 0,24 em y), com 30 a 34% de opacidade;
- vinheta de até 30% nos cantos e um degradê muito leve de cima à esquerda para baixo à direita;
- grão de 2,6% e variação de brilho de 1,2% por quadro.

## 7. Cores (valores medidos nos quadros)
| Uso | Cor |
|---|---|
| Papel | #EEE1C5 |
| Traço a nanquim | #100A0D (linhas fortes), #756B56 (traço a lápis) |
| Linha vermelha fina | #C4273A |
| Estrada vermelha larga | #CA5259 |
| Tarja amarela | #F7FF0A |
| Região em azul a lápis | #9BB0AC |
| Mapa chapado: fundo, terra, vermelho forte, azul marinho, azul claro | #F2F2F2, #DB777E, #CB1827, #0D1A43, #66A6E0 |
| Mapa de satélite: oceano, terra, região, letras | #161819, #7F9A5E, #364D2A, #E1E0B5 |

Paleta contida: papel, nanquim, um vermelho, um amarelo e um azul claro. No vídeo novo a tarja usa #F6F21A e a camada escura da data usa #0E1A1B com 70% de opacidade.

## 8. Texto na tela
Tamanhos medidos, convertidos para 1920 de largura:
- **Etiqueta de data**: canto de cima à esquerda (a 10% da largura e 12% da altura). Um quadradinho de 26 px e a data em caixa alta pesada, com 30 px de altura de letra. Entra letra por letra em 0,33 s (10 quadros).
- **Nome do país**: caixa alta pesada, 78 px de altura de letra, direto sobre o mapa. Entra em 0,25 s.
- **Cidade**: quadradinho de 40 px e o nome em caixa alta e baixa, corpo 44 px.
- **Tarja amarela**: 90 px de altura, letra preta pesada com 55 px de altura e espaçamento de 0,2 do corpo, girada de 5 a 10 graus. Entra numa varredura de 0,5 s (15 quadros).
- **Rótulo do cartão**: caixa cinza clara com texto escuro em negrito, corpo 40 px, no terço de baixo do cartão.
- **Legenda de fala**: branca, sem serifa, peso normal, corpo 44 px, alinhada à esquerda a 7% da largura, com a linha de base a 86% da altura, sobre um degradê escuro na parte de baixo. No canal ela só aparece quando alguém fala outra língua. O narrador não é legendado.
- Fonte: o canal usa uma grotesca pesada. A data grande em serifa, com um fio de cada lado e uma linha pequena em mono por cima, não saiu desses dois vídeos: é o tratamento de cartão de data comum em documentários, usado aqui porque o cartão datilografado e a data serifada fazem parte do pedido.
- No vídeo novo: Inter Black e Bold para rótulos, Source Serif 4 para datas e nomes do mapa, JetBrains Mono para as linhas pequenas, American Typewriter para o cartão datilografado. Todo texto em português, com a primeira letra maiúscula.

## 9. Ritmo (números)
- Uma coisa nova na tela a cada 1,5 a 2,5 s, sempre em cima da palavra falada.
- Linha desenhada: de 1,5 a 2 s para a linha inteira.
- Cartão de foto: monta em ladrilhos em 0,95 s (28 quadros). O rótulo dele chega no fim.
- Troca de rótulo no mesmo lugar: 0,4 a 0,5 s.
- Narração: cerca de 150 palavras por minuto nos trechos de mapa (40 palavras em 16 s) e 128 no vídeo inteiro.
- No vídeo novo, de 15 s: 37 palavras faladas, 17 entradas de elementos, 4 movimentos de câmera, nenhum corte.

## 10. Padrão de roteiro
1. **Onde e quando**: a etiqueta de data e o nome do país. Uma frase que situa.
2. **O ponto de partida**: o lugar antigo, marcado no mapa, com um cartão de arquivo.
3. **A virada**: uma data grande. A frase diz o que mudou naquele ano.
4. **O caminho no mapa**: uma linha desenhada de um ponto ao outro e um número (distância, área, tempo).
5. **O resultado**: o lugar novo marcado, o número principal num cartão e a data final.
Frases curtas, no presente, com um fato por frase. Todo número dito aparece escrito. Confira cada número antes de escrever.

## 11. Som
- Narração calma, sem música alta por baixo.
- Uma base musical discreta, bem abaixo da voz (aqui, 16 LU abaixo: voz a -16,7 LUFS, música a -33,1).
- Efeitos pequenos e secos: papel pousando quando um cartão chega, um risco de pincel quando uma linha é desenhada, teclas quando um texto é datilografado. Nada de impacto grande.

## 12. Prompt base
> Faça um vídeo de 15 s, 1920 x 1080, 30 fps, em three.js, no estilo de documentário de mapa: um mapa de papel antigo pintado em canvas (papel creme #EEE1C5, traço a nanquim, linhas d'água na costa, quadriculado de 5 graus, dobras e manchas), visto de cima por uma câmera de perspectiva um pouco inclinada. Rótulos, cartões e datas são planos separados, em alturas diferentes acima do mapa, com sombra macia. A câmera faz movimentos de 1,3 a 1,6 s com aceleração e freio e depois segura, deslizando devagar. Não há cortes. A cada 2 s entra um elemento novo em cima da palavra narrada: etiqueta de data no canto, nome do país, linha vermelha desenhada, tarja amarela com letra preta, cartão de arquivo em preto e branco montado em ladrilhos, data grande em serifa sobre uma camada escura, cartão datilografado. Paleta: papel, nanquim, vermelho #C4273A, amarelo #F6F21A, azul claro #9BB0AC. Tudo desenhado em código, sem fotos e sem logotipos. O estado de cada quadro depende só do tempo. Minha história: [tema, os fatos conferidos e a narração].

## 13. Checklist
- [ ] O trecho de mapa é um plano só, sem corte.
- [ ] Cada movimento de câmera dura de 1,0 a 1,8 s e é seguido de uma pausa.
- [ ] Na pausa a câmera não congela: anda devagar.
- [ ] Entra algo novo a cada 1,5 a 2,5 s, em cima da palavra.
- [ ] As peças levantadas têm sombra e deslizam sobre o mapa quando a câmera anda.
- [ ] Só cinco cores: papel, nanquim, vermelho, amarelo, azul claro.
- [ ] Etiqueta de data no canto de cima à esquerda.
- [ ] Tarja amarela com letra preta pesada e espaçada, levemente girada.
- [ ] Cartão em preto e branco com grade fina, montado em ladrilhos.
- [ ] Todo número falado aparece escrito e foi conferido.
- [ ] Nenhuma foto, nenhum logotipo, nenhum texto de outro canal.
- [ ] O mesmo quadro sai igual toda vez que é renderizado.
