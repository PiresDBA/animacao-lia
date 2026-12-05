# Guia de estilo: documentário 3D escuro (no estilo do canal fern)

Este guia serve para pedir a um modelo um vídeo curto nesse estilo, feito em código com three.js. Os números vêm da leitura quadro a quadro dos primeiros 90 segundos de quatro documentários do canal (todos entre os mais vistos na data), e do que funcionou e não funcionou quando montamos a nossa demo de 20 segundos.

O que se copia é o jeito de filmar: a luz, a câmera, o ritmo, as etiquetas. A história, os personagens e as palavras são seus.

## 1. O que é o estilo, em uma frase

Uma reconstituição em 3D, escura e séria, filmada como cinema: poucos pontos de luz colorida dentro da cena, câmera lenta, fundo desfocado, etiquetas pequenas de lugar e data, mapas e diagramas no meio, e um narrador calmo contando no presente.

## 2. O que medimos nas referências

| Item | Medida |
|---|---|
| Formato da imagem | Mais largo que 16:9: 2:1 em dois filmes, 2,35:1 em outros dois (faixas pretas em cima e embaixo) |
| Quadros por segundo | 25 |
| Brilho médio da imagem (0 a 255) | 26 a 44 nas cenas noturnas, 81 na cena de escritório |
| Parte da imagem quase preta (abaixo de 40) | 63% a 82% nas cenas noturnas, 42% na cena clara |
| Duração dos planos na abertura | 2 a 6 s na maioria; um plano longo de 12 a 25 s logo no começo |
| Trecho de montagem rápida (perto de 50 a 68 s) | cerca de 1 s por plano |
| Cartela de título | entre 76 e 85 s |
| Movimento de câmera em plano fechado | aproximação ou afastamento constante de 3% a 6% por segundo |
| Movimento em plano de abertura | até 12% a 14% por segundo, ou travelling lateral sem mudar o tamanho |
| Corte | seco; quase nenhuma fusão |
| Narração | 107 a 174 palavras por minuto, frases curtas, no presente |
| Volume | perto de -15 LUFS |

Um detalhe honesto: nos quatro filmes que baixamos, as pessoas são modelos 3D detalhados, com roupa e cabelo, quase sempre com o rosto escondido (de costas, de cima, na sombra, olhos cobertos). O manequim liso e sem rosto que usamos na demo é uma simplificação nossa: é o que dá para construir bem só com código, e não coloca o rosto de ninguém em uma história real.

## 3. Técnica

- three.js com materiais físicos (MeshStandardMaterial e MeshPhysicalMaterial), sombras suaves, e uma cadeia de pós-processamento nesta ordem: oclusão de ambiente, profundidade de campo, brilho (bloom), mapa de tons ACES, vinheta e um grão bem leve.
- Tudo é função do tempo. Nada de relógio do sistema nem de sorteio sem semente: o quadro 137 tem de sair igual toda vez.
- Um grupo por cenário, ligado só no plano dele. Cada plano tem a sua câmera, o seu foco e as suas luzes.
- As etiquetas ficam em HTML por cima da imagem, para nunca saírem desfocadas. A posição das etiquetas presas a um objeto é a projeção do ponto 3D na tela, quadro a quadro.

## 4. Personagens (manequins)

- Corpo de cápsulas e esferas: cabeça oval sem rosto, pescoço, peito, abdômen, quadril, braço, antebraço, mão achatada, coxa, canela, pé.
- Cor única, cinza claro fosco (#C9CCD0, aspereza 0,55). Sem roupa, sem cabelo, sem olhos.
- O tronco são três volumes que se sobrepõem (quadril, barriga, peito), sem degrau entre eles. Um vão entre peito e barriga vira um recorte preto que parece um buraco no corpo.
- Mãos arredondadas, tipo luva. Mão fina e pontuda parece um espeto encostado no objeto.
- Medidas de um adulto de 1,76 m: quadril a 0,96 m do chão, coxa 0,42, canela 0,41, braço 0,28, antebraço 0,25, ombros a 0,41 de largura.
- As juntas formam uma hierarquia (quadril, coluna, peito, pescoço, ombro, cotovelo, joelho, tornozelo). O tronco e a cabeça são posados por ângulo.
- Mão que segura alguma coisa e pé que pisa no chão nunca são posados no olho: usa-se cinemática inversa de dois ossos. Você dá o ponto onde a mão tem de estar (o cabo da pá, a lateral do pacote) e a conta resolve ombro e cotovelo.
- Ao andar, o pé fica parado no chão enquanto o corpo passa por cima dele. Se o pé desliza, o plano inteiro parece falso.
- Movimento pequeno e lento. Um gesto por plano basta: cavar, carregar, entregar.
- Duas figuras no mesmo plano não podem ter a mesma pose nem o mesmo passo: mude a fase da caminhada, a inclinação do tronco, a posição de uma perna.
- Deixe à vista as mãos que seguram: mão nas pontas ou na lateral do objeto, do lado da câmera. Mão escondida embaixo do objeto faz o objeto parecer solto no ar.

## 5. Cenários

- Poucos objetos, de formas simples, com textura de grão fino (concreto, asfalto, terra, madeira) feita em código.
- Sempre há uma fonte de luz visível dentro do quadro: lâmpada de varanda, poste, fio de lâmpadas, lanterna de trabalho no chão, luz de emergência, janela acesa.
- O que está longe pode ser só caixa escura. O que está perto da câmera precisa de detalhe: entulho, rolos, tábuas, maços empilhados.
- Objeto em estúdio preto para fechar uma ideia: uma pilha, uma bolsa, uma ferramenta, sozinha sob um foco de luz. O chão não pode ser preto puro: um cinza escuro mostra a poça de luz e a sombra de contato.
- Vista em corte (túnel, subsolo): a face cortada da terra precisa de textura e de um brilho próprio bem fraco, senão vira preto e ninguém entende que é um corte.
- Pilha de coisas iguais (maços, caixas): cruze as camadas, uma ao comprido e a outra atravessada. Tudo alinhado vira listra e parece parede de tijolo.
- O objeto que a figura usa (pá, pacote) tem de ser mais claro que o fundo atrás dele, e ter uma luz perto. Ferramenta fina e escura some.

## 6. Câmera

- Lente longa: campo de visão vertical de 30 a 34 graus.
- Um movimento só por plano, constante do começo ao fim: aproximação lenta, travelling lateral ou órbita de poucos graus (10 a 15 graus em 4 s).
- Plano fechado: 3% a 6% de mudança de tamanho por segundo. Plano de abertura pode ir mais rápido.
- Foco no personagem ou no objeto do plano; o resto desfoca. Luzes desfocadas no fundo viram bolas de luz, e isso faz parte do visual.
- Câmera baixa, na altura do peito ou do chão. De cima só para mostrar uma mesa ou um mapa.

## 7. Luz e cor

- Uma ou duas luzes coloridas por cena, e mais nada: âmbar de lâmpada (#FFA24A), azul esverdeado frio (#58CFE4) e vermelho de alerta (#FF2A22). O resto é quase preto.
- Luz principal de um lado, contraluz de outra cor do outro. Nada de luz de frente.
- Luz ambiente bem baixa, só para a sombra não fechar em preto total.
- Luz colorida forte de um lado só pinta o manequim inteiro daquela cor. Use uma luz neutra e quente como principal e deixe a cor para a contraluz e para a parede.
- Prédio distante à noite: ilumine a fachada de baixo para cima com a luz fria. Só janelas acesas no escuro não formam um prédio.
- Fundo: preto azulado (#020304 a #05080C), com neblina leve nas cenas de rua.
- Confira o brilho médio do quadro: abaixo de 15 (de 255) o plano não se lê; as cenas noturnas da referência ficam entre 26 e 44.

## 8. Etiquetas e textos

Não há legenda acompanhando a fala. O texto na tela é pouco e informativo: lugar, data, nome, número.

- Etiqueta de lugar e data no canto inferior esquerdo: margem esquerda de 5% a 7% da largura, entre 75% e 95% da altura.
- Duas linhas. A de cima em sem serifa geométrica, inclinada, branca, com altura de maiúscula perto de 4% da altura da imagem. A de baixo mais leve e um pouco menor.
- Entrada medida: a linha de cima aparece de uma vez com um bloco vermelho (perto de #C3173C) atrás; o bloco cobre a palavra por uns 10 quadros e vira um sublinhado fino (0,5% da altura). A linha de baixo chega palavra por palavra, uma a cada 3 ou 4 quadros.
- Fica na tela 4 a 6 s e sai no corte, sem animação de saída.
- Variações vistas: caixa azul escura com letra monoespaçada em maiúsculas, digitada letra por letra; caixa escura translúcida com letra de visor.
- Em mapa e diagrama: etiqueta pequena presa ao ponto, com marcador ou linha fina.
- Primeira letra maiúscula, o resto normal. Nenhuma etiqueta por cima de cabeça de personagem.
- Etiqueta de prédio fica no céu, ao lado dele, com uma linha curta até a quina. Em cima da fachada ela briga com as janelas.
- Texto de medida fica abaixo da linha de medida, nunca em cima dela. Linhas finas de medida e de solo ficam melhores em HTML do que em 3D, onde serrilham e mudam de brilho.
- Uma etiqueta precisa de pelo menos 1,5 s na tela.

## 9. Mapas e diagramas

- Mapa escuro de uma cor só (verde ou azul marinho), ruas mais claras, uma etiqueta com marcador, fronteira em linha pontilhada.
- Diagrama em 3D: os objetos sobre fundo preto, ligados por linhas que acendem (amarelo ou âmbar) e crescem enquanto o narrador fala o número.
- O número que o narrador diz aparece na tela no mesmo instante.

## 10. Ritmo

- Um plano a cada 2 a 6 s; em 20 s cabem 5 ou 6 planos.
- Ordem que funciona: lugar e data (plano aberto), quem (personagem em ação), como (detalhe fechado), o esquema (mapa ou diagrama), o momento (a ação principal), o resultado (objeto sozinho com o número).
- Cada plano começa em um quadro exato; o corte cai no fim de uma frase.

## 11. Roteiro

- Presente do indicativo, frases curtas, sem adjetivo de enfeite: "Uma casa vira empresa. O grupo cava. O dinheiro sai."
- Abre dentro de uma cena, com lugar e data. O número mais forte fica por último.
- Só entra o que tem fonte. Quando as fontes divergem, diga o que todas sustentam ("quase 80 metros", "cerca de três meses").
- Nomes de pessoas reais ficam fora quando a figura é um manequim genérico.
- Conta de tempo: uma voz calma em português fala umas 2,5 palavras por segundo. Para 20 s, 45 a 50 palavras faladas.

## 12. Som

- Narrador calmo, grave, perto de -15 LUFS.
- Por baixo, um fundo grave e contínuo, bem baixo. Uma batida grave em cada corte.
- Não ouvimos a trilha das referências com atenção de músico: medimos só o volume e transcrevemos a fala. Trate esta parte como ponto de partida.

## 13. Lista de conferência antes de entregar

1. Cada quadro sai igual se renderizar de novo?
2. O brilho médio de cada plano está acima de 15 e abaixo de 90?
3. Há uma luz visível dentro de cada cena, e no máximo duas cores de luz?
4. Toda mão encosta no que segura? Todo pé encosta no chão e não desliza? Não confie no olho: faça o código medir, em todos os quadros, a distância entre cada mão e o ponto que ela segura, a altura de cada pé, a folga entre cada cabeça e o teto, e se o eixo de algum braço entra no tronco. Tudo tem de dar zero ou folga positiva.
5. Algum braço, perna ou objeto atravessa outro? Olhe quadro a quadro em volta de cada gesto.
6. Alguma cabeça bate no teto, na parede ou em outro objeto?
7. Alguma etiqueta cobre uma cabeça ou o objeto principal?
8. O que aparece no plano é o que o narrador está dizendo naquele segundo?
9. O número dito aparece escrito no mesmo momento?
10. A câmera faz um movimento só por plano, lento e constante?
10b. O que está na tela no último quadro de um plano bate com o primeiro quadro do plano seguinte (porta, figuras, luzes)?
11. Tudo o que é dito tem fonte?

## 14. O pedido da crítica

Depois da primeira versão, peça a um segundo agente que veja só os quadros (não o código) e liste o que não faz sentido: objetos e membros que se atravessam, mãos que não encostam, figuras flutuando, etiquetas sobre rostos, plano que não combina com a fala. Corrija ponto por ponto e renderize de novo.
