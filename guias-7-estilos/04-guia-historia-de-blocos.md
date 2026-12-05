# Guia de estilo: história de blocos "Nessa cidade..."

Guia para um modelo fazer um vídeo vertical curto no estilo dos Reels de história com bonecos de bloco ("In this town...", "In this world..."), só com código 3D. Os números vêm de 450 quadros seguidos (15 s a 30 fps) de um vídeo de referência, lidos um por um, mais três trechos de outros dois vídeos da mesma página.

O que se copia é o jeito: a luz, a câmera, o ritmo, a legenda. A história, os personagens, os nomes e as placas são seus.

## 1. O que é o formato

- Um narrador conta, sem rir, a regra absurda de uma cidade. Tudo é mostrado ao pé da letra por bonecos de bloco.
- Vertical, 1080x1920, 30 fps. Cortes secos. Voz do começo ao fim, com uma trilha leve por baixo.
- A graça vem do contraste: o texto é sério e o que aparece é ridículo.

## 2. Técnica

- three.js, tudo desenhado em código: caixas, cilindros e cones. Nenhum modelo baixado.
- O quadro é função pura do tempo: `render(t)` monta a cena inteira a partir de `t`. Nada de relógio do sistema, nada de sorteio sem semente. Assim qualquer quadro pode ser renderizado sozinho e o vídeo sai igual toda vez.
- Um passe de pós-processamento no fim: foco por profundidade, vinheta, curva de filme.

## 3. Personagens

- Corpo: tronco em caixa, dois braços e duas pernas em caixa, cabeça em caixa um pouco mais larga que alta. Cantos levemente arredondados (raio de 5 a 10% do lado). É o arredondado que pega o brilho da luz e faz o bloco parecer brinquedo de verdade.
- Proporção medida: cabeça com cerca de 75% da largura do tronco e uns dois terços da altura dele; pernas e tronco com a mesma altura; o boneco inteiro tem perto de 4 cabeças de altura.
- Rosto: desenho plano na frente da cabeça. Dois olhos pretos ovais com um ponto branco de brilho, sobrancelha em traço grosso, boca pequena. A expressão muda trocando o desenho inteiro (sério, feliz, susto, grito, olho fechado), nunca deformando a malha.
- Cabelo e chapéu são blocos por cima da cabeça. Cada personagem tem uma cor forte de roupa, diferente das outras, para ser reconhecido em meio segundo.
- Braço e perna giram só no ombro e no quadril. Não há cotovelo nem joelho.
- Não copie boneco, logo, nome ou interface de jogo ou de brinquedo de marca. Faça os seus: outro rosto, outras cores, sem pinos nem logotipos.

## 4. Cenário

- Chão: uma placa verde lisa que vai até o horizonte. Por cima, rua, calçada e praça.
- Céu: azul em degradê, mais claro no horizonte, com nuvens de bloco.
- Casas: caixas de cor forte com porta, janela e moldura branca. Árvores: tronco em caixa e copa em blocos arredondados.
- Uma placa com o nome da cidade: tábua branca com moldura, em dois postes, nome em letras grandes e uma linha menor embaixo. A piada da placa entra aqui (o nome que explica a regra, a frase trocada, a palavra riscada e pintada de novo).
- Poucos objetos, todos grandes. Nada de textura fotográfica.

## 5. Luz (é o que mais vende o estilo)

- Um sol só, forte, de cor levemente quente, a uns 50 graus de altura e de lado. Cada bloco fica com uma face clara, uma média e uma escura.
- Sombra projetada no chão com a borda macia, comprida, azulada. Nunca preta.
- Luz de céu azul preenchendo as sombras e um reflexo suave de ambiente, para o plástico ter brilho.
- Material fosco com um pouco de brilho (rugosidade perto de 0,6, sem metal).
- No close, o fundo desfoca. Vinheta escura nos cantos. O vídeo de referência tem um tom frio e um pouco escuro; a cor é saturada mesmo assim.

Cores medidas na referência (cena de dia): céu no alto `#3B7397`, céu no meio `#69899D`, grama `#3F9A4F`, calçamento na sombra `#185177`, meio-fio `#8B97A5`, amarelo da legenda `#F0F229`.

## 6. Câmera

- Nenhum plano fica parado. Todo plano avança devagar na direção do assunto: na referência o assunto cresce cerca de 1,3 vez em 54 quadros no plano aberto e 1,25 vez em 66 quadros no close.
- Câmera baixa, na altura do peito do boneco ou abaixo, olhando um pouco para cima. Lente aberta no plano geral.
- Três tipos de plano, alternados: geral (a cidade e o grupo), médio (um boneco da cintura para cima, de frente) e detalhe (um objeto ou a placa).
- O boneco quase sempre de frente ou em três quartos. De perfil o rosto some, porque é um desenho plano.
- O quadro vertical é estreito: dois bonecos lado a lado já enchem a largura. Enquadre pelo que cabe na largura, não na altura.

## 7. Movimento dos personagens

- Ninguém fica parado. No vídeo de referência a multidão pula sem parar, um pulo a cada 14 quadros (0,47 s), com os braços acima da cabeça balançando fora de fase.
- Quem fala gesticula com um braço e inclina a cabeça. A boca alterna entre aberta e fechada.
- Quem anda tem ciclo de passo: pernas alternando, braços ao contrário das pernas, o corpo sobe e desce.
- Reação exagerada e curta: pulo de susto com amassada ao cair, cabeça que vira de uma vez, braços que sobem.
- Figurantes no fundo também se mexem. Um fundo congelado mata o plano.

## 8. Legenda

- Uma pílula preta de cantos arredondados, centralizada, com o centro a 70% da altura do quadro (y = 1344 em 1920).
- Altura da pílula: 5% do quadro (95 a 105 px em 1920). Raio do canto: 18 a 20 px.
- Letra sem serifa, negrito, branca, perto de 64 px. A palavra-chave de cada bloco em amarelo `#F0F229`.
- De 1 a 3 palavras por bloco (média de 1,7). Troca seca, sem animação, junto com a voz.
- Cada bloco fica de 4 a 23 quadros na tela (mediana de 9,5). Entre uma frase e outra a legenda some por 3 a 10 quadros.
- Palavra de som ("HUSS!", um apito, um grito): toda em amarelo, em maiúsculas, e fica o plano inteiro.

## 9. Ritmo

- 10 planos em 15 s. Duração dos planos: de 23 a 66 quadros (0,77 a 2,2 s), mediana de 48 quadros (1,6 s).
- Abertura: sai do preto em 5 quadros, já com a primeira legenda.
- Voz sem pausa: cerca de 3,4 palavras por segundo no vídeo de referência.
- O corte cai no começo de uma frase ou de uma palavra forte, nunca no meio de uma palavra.

## 10. Roteiro

Molde, na ordem em que aparece na referência:

1. A regra: "Nessa cidade, todo mundo ...". Plano geral com o grupo fazendo a coisa.
2. A exceção ou a confirmação seca, em duas palavras ("Menos eu.", "É lei."). Close.
3. Uma palavra de som, com um plano de detalhe só para ela.
4. A prova: a placa, a lista de exemplos, um por plano.
5. O personagem que quebra a regra, e o que acontece com ele.
6. O castigo, que obedece à própria regra. Termina no rosto sério do personagem.

Frases curtas, de 2 a 7 palavras. Presente do indicativo. Nenhuma piada explicada.

## 11. Som

- Narração seca, sem emoção, bem na frente.
- Trilha leve e constante por baixo, do primeiro ao último quadro.
- Um efeito curto por ação: batida, queda, apito, papel.

## 12. Lista de conferência

- [ ] 1080x1920, 30 fps, duração exata.
- [ ] O quadro depende só do tempo (dá para pular para qualquer quadro).
- [ ] Bonecos e placas são originais, sem marca.
- [ ] Um sol, sombra macia no chão, fundo desfocado no close.
- [ ] Nenhum plano com a câmera parada.
- [ ] Nenhum boneco parado: passo, cabeça, braço, pulo.
- [ ] Rosto visível (frente ou três quartos) em todo plano médio.
- [ ] Legenda: pílula preta a 70% da altura, 1 a 3 palavras, palavra-chave amarela, troca seca.
- [ ] Corte a cada 0,8 a 2,2 s, sempre no começo de uma frase.
- [ ] A placa da cidade aparece e é legível inteira.
- [ ] Texto na tela começa com maiúscula.
- [ ] Olhe uma folha de quadros (2 por segundo e todos os quadros em volta de cada corte) antes de dizer que está pronto.
