# Guia de estilo: história 2D com cara de cinema

Guia para um modelo de IA (ou para você) fazer um vídeo curto vertical neste estilo. Os números vieram da leitura quadro a quadro de dois Shorts do canal Zelva (um sobre um casal de fazendeiros, um sobre uma expedição de navio), de 87 e 91 segundos, em 720 x 1280. O que se copia é o estilo. A história, os personagens e as falas são seus.

Um aviso antes de tudo: **este estilo não sai só com código.** O código entrega a cena montada, a câmera, o ritmo e a legenda. O desenho final e a atuação dos personagens pedem um gerador de imagem e um gerador de vídeo, que são pagos. A seção 11 diz exatamente onde o código para.

## 1. O estilo em cinco linhas

1. Ilustração 2D com traço de nanquim preto, fino e de espessura igual, e cor chapada: cada forma tem uma cor e, no máximo, uma sombra chapada.
2. Personagens caricatos: cabeça grande, mandíbula pesada, bochecha vermelha, barba em tiques. Nunca bonitos, sempre com cara de gente.
3. Câmera de cinema de verdade: retrato fechado, plano aberto, câmera baixa, por cima do ombro, foco que passa de um personagem para o outro. A câmera viaja rápido de um enquadramento para o outro em vez de só cortar.
4. Legenda amarela com contorno preto grosso, de uma a quatro palavras por vez, sempre no mesmo lugar.
5. História real, contada em terceira pessoa, no presente, com voz calma. A primeira frase já é o paradoxo da história.

## 2. Técnica e stack

O caminho tem duas etapas. A primeira é gratuita e é a que este guia ensina a fazer em código. A segunda é paga.

**Etapa 1, em código (o "block-out com cara de 2D"):**
- Three.js numa página HTML com um canvas WebGL de 1080 x 1920.
- Cenário em 3D simples: chão ou mar, objetos grandes (barco, casa, cais), céu. Serve para a câmera ter perspectiva e paralaxe de verdade.
- Personagens como recortes 2D: cada um é um plano com uma textura desenhada num canvas 2D (formas com curva suave, preenchidas e contornadas). O plano gira para ficar sempre de frente para a câmera.
- Contorno nas peças 3D por "casca invertida": a mesma malha desenhada de novo, só com as faces de trás, em preto, empurrada para fora na tela por um número fixo de pixels.
- Cor chapada nas peças 3D com um material de dois tons: um para o lado da luz, um para a sombra, com corte seco entre os dois.
- Três camadas renderizadas separadas (fundo, meio, primeiro plano), cada uma com seu desfoque, juntadas num shader final. É isso que dá o fundo fora de foco e a troca de foco entre personagens.
- No shader final: borrão de movimento nas viagens rápidas de câmera, grão de papel, pontinhos claros e, se quiser, uma retícula leve nos tons escuros.
- O estado de cada quadro é função só do tempo: sem Math.random sem semente, sem Date.now. O vídeo sai igual toda vez.

**Etapa 2, paga (o acabamento):**
- Um quadro parado de cada plano do block-out vira a referência de composição.
- Um gerador de imagem ou de vídeo redesenha o plano no estilo final e anima os personagens, guiado por um texto que descreve cada superfície, cada personagem, a câmera e a luz, e por uma folha de personagem que não muda de um plano para o outro.
- O problema que sempre aparece nessa etapa: os personagens do fundo mudam de um plano para o outro. A folha de personagem e a frase "mantenha os figurantes idênticos aos da imagem de referência" existem para isso.

## 3. Personagens

| Item | Medida ou regra |
|---|---|
| Traço | Preto, espessura igual em todo o desenho. Mediana de 2 px em 720 de largura: 0,28% da largura do quadro, cerca de 3 px em 1080 |
| Cabeça | Entre 1/4 e 1/3 da altura do corpo. Num adulto de verdade é 1/7,5 |
| Rosto no close | A cabeça, de orelha a orelha, ocupa 72% da largura do quadro |
| Personagem no plano aberto | Cerca de 8% da altura do quadro. O cenário manda |
| Mandíbula | Mais larga que o crânio. O rosto é um trapézio de cantos redondos, não um oval |
| Olhos | Pequenos, amendoados, com a pálpebra de cima reta e pesada. Pupila preta sem íris |
| Nariz | Grande, num tom mais escuro ou mais alaranjado que a pele, com as duas narinas desenhadas |
| Bochecha | Um círculo de cor mais quente, sem contorno, de borda irregular, com pontinhos claros por cima |
| Textura da pele | Tiques curtos de barba, pés de galinha, duas ou três rugas na testa. Pontinhos brancos soltos sobre a roupa |
| Sombra | Uma forma chapada, num tom só, de um lado do rosto e do corpo. Nada de degradê |
| Luz de recorte | Uma faixa fina e clara por dentro do contorno, do lado da luz |

- Roupa: cor chapada forte (azul, lilás, amarelo, branco sujo), com linhas de dobra e de costura no mesmo traço preto.
- Expressão: quase sempre séria ou contida. O humor vem do desenho, não da careta.
- Os figurantes são desenhados no mesmo estilo dos protagonistas, com rosto e roupa próprios, só que menores.

## 4. Cenários

- Fundo pintado em formas chapadas grandes, com marcas pequenas por cima (tufos, pedras, telhas, reflexos). O fundo leva traço mais fino que o personagem, ou nenhum.
- Quando o personagem está perto, o fundo fica fora de foco. Quando o plano é aberto, tudo fica nítido.
- Sombras projetadas no chão como formas chapadas compridas, num tom violeta ou azul.
- Toda cena tem algo perto, algo no meio e algo longe.
- Multidão: fileiras de figurantes em tamanhos um pouco diferentes, nunca alinhados em régua.

## 5. Câmera

Medido nos dois Shorts, a 24 quadros por segundo:

| Movimento | Medida |
|---|---|
| Retrato fechado parado | A câmera avança devagar: 1,6% de aumento por segundo, durante 1,6 s |
| Puxada rápida do close para o aberto | A imagem cai para 23% do tamanho em 0,83 s (20 quadros), com borrão de movimento |
| Plano aberto | Deriva lenta: 1,3% por segundo |
| Avanço até um rosto | 22% de aumento por segundo, durante 1,8 s, atravessando uma janela |
| Puxada longa (do convés ao navio inteiro) | A imagem cai para 25% do tamanho em 1,67 s |

A ordem dos primeiros 10 segundos de um dos Shorts: retrato fechado (1,83 s), puxada rápida (0,83 s), plano aberto (1,4 s), chicote com avanço até uma janela (1,1 s), rosto em close extremo com avanço lento (2,3 s), recuo (0,7 s), corte.

Enquadramentos que se repetem: retrato de frente olhando para a câmera, plano aberto com o personagem pequeno, câmera baixa olhando para cima, câmera alta olhando para baixo, por cima do ombro, dois personagens em profundidade com o foco passando de um para o outro, detalhe de mão ou objeto.

## 6. Luz e cor

Sempre uma luz quente contra uma sombra fria, ou o contrário. Cores lidas nos quadros (a compressão do vídeo desloca um pouco):

| Cena | Cores principais |
|---|---|
| Retrato de dia | Pele #EC857A, céu #95ACD8, casaco #117BCA, lilás claro #EDCEEE |
| Campo aberto | Rosa #F687A1, lilás #AB719F, verde quase preto #102F20, céu #8EAFDD |
| Galpão à noite | Preto azulado #0C1518, anil #263057, rosa claro #E8C0C6, azul #29609E, salmão de luz #DA7262 |
| Sala à noite | Violeta #443857, azul #636DCA e #4755AF, preto #091122, pele #E099A2 |
| Rua no pôr do sol | Céu #93AADA, magenta #BF5E91, areia #DCB8A3 |

- À noite a pele continua rosada. Quem escurece é a sombra, que vai para o anil.
- Brilho médio do quadro: 153 a 154 numa escala de 0 a 255. Saturação média: 101 a 123. Cerca de 10% dos pixels são quase pretos (o traço e as formas escuras).
- Sem vinheta: o canto do quadro tem o mesmo brilho do centro (razão medida entre 0,96 e 1,02).
- Brilho de lente pequeno quando há sol ou lâmpada no quadro.

## 7. Legendas

| Item | Medida |
|---|---|
| Cor | Amarelo. Lido no vídeo: #DFC312 |
| Fonte | Sem serifa geométrica, peso bold, com o "a" redondo. League Spartan Bold é uma opção gratuita parecida |
| Contorno | Preto, cerca de 0,55% da largura do quadro (4 px em 720, 6 px em 1080) |
| Sombra | Preta, dura, deslocada para baixo e para a direita cerca de 3 px em 720 |
| Posição | Centralizada, com o centro a 81% da altura do quadro |
| Tamanho | O bloco de letras tem 3,2% da altura do quadro |
| Palavras por bloco | De 1 a 4. O mais comum é 2 ou 3 |
| Troca | Um bloco novo a cada 1,06 s em média (de 0,42 a 1,92 s) |
| Entrada | Aparece em 2 a 3 quadros, de transparente a cheio. Sem pulo, sem escala |
| Caixa | Minúsculas, com maiúscula só no começo da frase. A pontuação fica |

## 8. Ritmo

- 24 quadros por segundo.
- Narração entre 147 e 159 palavras por minuto, sem pausa maior que 0,25 s do começo ao fim.
- Em 87 a 91 segundos: 54 cortes secos em cada vídeo (um a cada 1,6 s) e cerca de 60 viagens rápidas de câmera, com mediana de 0,62 a 0,75 s.
- Quase nada fica parado: só 4% a 6% dos quadros são iguais ao anterior. Quando a câmera segura, o personagem se mexe.
- Um enquadramento novo a cada 1,5 a 2,5 segundos.

## 9. Roteiro

- História real, com lugar, ano e número. Cabe em 85 a 90 segundos, cerca de 220 palavras.
- A primeira frase é o paradoxo, no presente, em terceira pessoa. Os dois exemplos lidos: "Ele passou dois anos plantando milhares de flores para uma esposa que não enxerga nenhuma" e "Ele corta o braço de uma criança de três anos com uma lâmina minúscula".
- Depois vem a explicação em ordem: quem são, o que queriam, o que deu errado, o que ele fez.
- Frases curtas: média de 8 a 9 palavras, mediana de 6 a 8. A mais longa tem de 16 a 23.
- O ano e o lugar entram numa frase só deles ("É 1803").
- Sem piada, sem adjetivo de opinião. A voz conta e a imagem emociona.

## 10. Som

- Voz grave e calma (tom médio medido: 120 Hz), do primeiro quadro ao último.
- O som já começa no quadro zero e continua até o fim.
- Não deu para medir a trilha separada da voz, porque a narração não tem pausa. Ouça dois vídeos antes de escolher a música.

## 11. O que o código sozinho não entrega

1. **O desenho.** Em código, o rosto sai simétrico e montado de formas geométricas. O do canal parece desenhado à mão, com anatomia, dobra de roupa e peso.
2. **O personagem redesenhado a cada plano.** Um recorte 2D é um desenho só. Para cada ângulo novo (de baixo, de costas, de perfil) é preciso desenhar tudo de novo, à mão, em código. No canal, o mesmo personagem aparece em qualquer ângulo, com a perspectiva certa no corpo.
3. **A atuação.** Em código o personagem pisca, mexe os olhos, balança e levanta um braço. No canal ele agacha, vira, sorri, chora, mexe os dedos.
4. **O traço igual em qualquer distância.** O traço do recorte encolhe junto com o personagem quando a câmera se afasta. No canal o traço tem a mesma espessura no close e no plano aberto.
5. **O fundo pintado.** Em código o céu e o mar saem lisos, com marcas repetidas. No canal o fundo tem pincelada, textura e perspectiva próprias.
6. **A multidão.** Em código os figurantes são variações do mesmo boneco de frente. No canal cada um tem pose e ângulo próprios.

O que o código entrega bem: a ordem dos planos, a duração de cada um, o movimento de câmera, a paralaxe, o foco, a legenda no tempo da voz e a paleta. É a planta da cena. E é a melhor referência para o gerador de vídeo não inventar a câmera.

## 12. Checklist

- [ ] A história é real e os fatos foram conferidos em duas fontes.
- [ ] A primeira frase é o paradoxo, no presente.
- [ ] Traço preto de espessura igual, perto de 0,28% da largura do quadro.
- [ ] Cada forma com uma cor chapada e, no máximo, uma sombra chapada.
- [ ] Cabeça grande, mandíbula larga, bochecha em círculo quente.
- [ ] Luz quente contra sombra fria em toda cena.
- [ ] Fundo fora de foco atrás do close.
- [ ] Pelo menos um retrato fechado, um plano aberto, um ângulo baixo e um por cima do ombro.
- [ ] Viagem rápida de câmera com borrão, de 0,6 a 0,8 s, entre dois enquadramentos.
- [ ] Legenda amarela com contorno preto, centro a 81% da altura, de 1 a 4 palavras.
- [ ] Nenhum plano parado: algo se mexe em todo quadro.
- [ ] Sem vinheta.
- [ ] Os figurantes são os mesmos de um plano para o outro.
- [ ] Elenco e história originais. Nada copiado do canal.
