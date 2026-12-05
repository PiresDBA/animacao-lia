# Guia de estilo: Short 3D realista que responde uma pergunta

Guia para um modelo de IA montar, em código (three.js), um Short vertical no estilo dos canais de 3D realista que respondem "o que acontece se" ou "quanto" em menos de 30 segundos. Os números abaixo foram medidos quadro a quadro (30 quadros por segundo) nos primeiros 15 segundos de dois Shorts desse estilo, um ao ar livre e um em fundo de estúdio.

Copie o estilo, não o vídeo: a história, o personagem, as palavras e os objetos são seus.

## 1. O que define o estilo

1. Uma pergunta só, respondida com imagem. Cada frase da narração tem um objeto na tela que mostra a frase.
2. Cara de render de estúdio: luz de céu de verdade, sombra macia, material com brilho correto, fundo desfocado.
3. A câmera nunca para e quase nunca corta. Ela voa de um ponto de interesse para o outro.
4. Gente na cena. Pessoa em 3D com roupa comum, fazendo a ação que a voz descreve.
5. Legenda pequena e branca, duas a quatro palavras, trocando junto com a fala.

## 2. Técnica

- three.js com materiais físicos (MeshStandardMaterial e MeshPhysicalMaterial). Nada de material sem luz, nada de contorno.
- Luz: um HDRI de céu como ambiente (ilumina e aparece nos reflexos) e uma luz direcional no mesmo lugar do sol da foto, com sombra macia (mapa de sombra 4096, PCF suave). Ache o sol no HDRI pelo ponto mais claro e alinhe a luz com ele. Se o sol do HDRI e a luz direcional ficarem em lugares diferentes, a cena inteira parece falsa.
- Texturas PBR de foto (cor, normal, e o arquivo "arm" com oclusão, rugosidade e metal) no chão. Textura pintada em código denuncia o 3D na hora.
- Pessoa: modelo GLB já articulado. Toque a animação parada do próprio modelo e mude a pose por código nos ossos (cabeça, pescoço, braço).
- Pós-processamento, nesta ordem: oclusão de ambiente, profundidade de campo, borrão de movimento da câmera, bloom leve, tone mapping ACES, vinheta leve, grão fino. O grão também tira as faixas do degradê do céu.
- Antisserrilhado de 4 amostras. Buffer em ponto flutuante (HDR) até o tone mapping.
- Determinístico: tudo é função do tempo. Nada de número aleatório sem semente, nada de relógio.

## 3. Câmera e ritmo (medido)

| Medida | Valor |
|---|---|
| Cortes secos nos primeiros 15 s | nenhum aparente nos dois vídeos: quando o cenário troca, a troca acontece dentro de um borrão |
| Como muda de assunto | chicote de câmera ou zoom rápido, de 4 a 16 quadros (0,13 a 0,5 s), com borrão forte |
| Parada entre dois chicotes | mediana de 20 quadros (0,7 s) no vídeo ao ar livre, 35 quadros (1,2 s) no de estúdio |
| Parada mais longa | 137 quadros (4,6 s), enquanto um número conta na tela |
| Primeiro movimento | empurrão rápido até o assunto nos 6 primeiros quadros, depois deriva lenta |
| Quadros totalmente parados | menos de 1% |

Regras:
1. Monte "estações": cada uma com posição, alvo, abertura da lente e distância de foco. Dentro da estação a câmera deriva devagar (empurra, sobe ou gira um pouco).
2. Entre estações, interpole posição, rotação e lente em 6 a 10 quadros com aceleração e freada. Não use fusão nem corte seco.
3. No chicote, o borrão acompanha a direção do movimento (linear na panorâmica, radial no zoom).
4. Alterne escala: perto de um objeto, depois muito longe, depois perto de novo.

## 4. Luz e cor (medido)

| Onde | Cor na tela |
|---|---|
| Céu, parte funda | #5EA2BC |
| Céu perto do horizonte | #9EB6C0 |
| Nuvem | #B5C6CF (nunca branco puro) |
| Halo do sol | #D4D8D3, grande e macio |
| Grama no sol | #70B15C a #76A762 |
| Grama na sombra | #2C6025 |
| Grama ao longe | #456333 |
| Fundo de estúdio | #4FA6BD nas bordas, #90BBC9 no centro (um clarão radial atrás do personagem) |

- Sol alto, entre 45 e 60 graus. Sombra curta, de borda macia.
- Cores saturadas, mas com o branco segurado. Nada estoura.
- Profundidade de campo forte: no plano fechado, a grama da frente e o fundo viram mancha, só o assunto fica nítido.

## 5. Cenário, objetos e pessoas

- Cenário simples: um campo com morro suave e céu com nuvens, ou um fundo liso de estúdio. Poucos elementos, todos limpos.
- Objetos com acabamento de produto: plástico com brilho, metal escovado, madeira com veio.
- Pessoa de proporção real, roupa do dia a dia (camiseta, calça, tênis), animada como captura de movimento. Ela faz a ação, não posa.
- Gráficos dentro do mundo 3D, não colados na tela: linha de medida azul-clara que acende com tracinho nas pontas, arco tracejado, número grande em letra fina, maiúscula, branca, com brilho, contando até o valor final.

## 6. Legenda (medido)

- Uma linha, de 2 a 4 palavras (média de 2,6), trocando com a fala: 19 legendas em 15,5 s, uma a cada 0,8 s.
- Centro a 78% da altura do quadro. Altura da letra perto de 3,6% da altura do quadro (em 1080x1920, fonte de 64 a 68 px).
- Branca, sem serifa, peso bold, contorno escuro fino e sombra macia. Sem cor de destaque, sem animação: aparece e some no quadro.
- Sem pontuação, a não ser interrogação. Primeira letra da frase em maiúscula.
- Já está na tela no quadro zero.

## 7. Roteiro

- Começa na ação, sem apresentação: "Se você pegasse...", "Finque uma estaca...", "Quanto pesa...".
- Uma ideia por frase, e cada frase vira uma estação da câmera.
- O número principal aparece na tela enquanto é falado.
- Narrador calmo e seco, sem pausa. Em inglês, cerca de 3,2 palavras por segundo. Em português cabe menos: de 20 a 22 palavras em 8 segundos.
- Todo número precisa de fonte. Diga "cerca de" quando for estimativa.

## 8. Som

- Voz contínua, quase sem silêncio, por volta de −12 LUFS.
- Por baixo há uma cama sonora contínua (o espectro não tem trecho de silêncio). Não identifiquei os efeitos um por um.
- Um sopro curto em cada chicote de câmera e um toque quando algo aparece funcionam bem com esse ritmo.

## 9. Materiais gratuitos e liberados

- HDRI e texturas PBR: Poly Haven, licença CC0, pela API pública `https://api.polyhaven.com` (não precisa de chave). HDRI em 2k basta para iluminar. Para o céu aparecer nítido no fundo, use 4k.
- Pessoa já articulado: pacotes CC0 (por exemplo os do Quaternius). Confira a licença na página de cada modelo.
- Anote cada arquivo baixado, com link e licença, num arquivo de créditos.

## 10. Passo a passo

1. Assista de duas a três referências quadro a quadro e anote: duração das paradas, tipo de transição, posição da legenda, cores.
2. Escreva a narração (20 a 22 palavras para 8 s) e confira os números.
3. Gere a voz e pegue o tempo de cada palavra. As legendas e as estações saem desses tempos.
4. Monte a cena só com código e renderize 8 segundos. Olhe o resultado.
5. Baixe HDRI, texturas e o modelo de pessoa. Alinhe o sol. Renderize de novo.
6. Compare lado a lado com a referência e corrija um defeito por rodada.

## 11. Lista de conferência

- [ ] 1080x1920, 30 fps, duração exata
- [ ] Nenhum corte seco, chicotes de 6 a 10 quadros com borrão
- [ ] A câmera se mexe em todos os quadros
- [ ] Tem pessoa na cena, fazendo algo
- [ ] Sol do HDRI e luz direcional no mesmo lugar
- [ ] Chão com textura de foto, sem repetição visível
- [ ] Primeiro plano e fundo desfocados no plano fechado
- [ ] Branco das nuvens sem estourar
- [ ] Legenda de 2 a 4 palavras a 78% da altura, trocando com a fala
- [ ] Número principal contando na tela
- [ ] Fatos com fonte, créditos de cada arquivo baixado

## 12. Onde o código ainda perde para o original

- Pessoa: modelo gratuito é de poucos polígonos. Falta rosto detalhado, mão articulada, roupa com dobra, pele com luz por dentro.
- Nuvem feita por volume em shader fica compacta e uniforme perto de uma nuvem fotografada.
- Não há luz rebatida de verdade (iluminação global), só a aproximação do ambiente e da oclusão.
- Animação de pessoa depende das animações que vêm no modelo. Ação específica (ajoelhar, martelar, segurar um objeto) pede captura de movimento ou um programa de animação.
