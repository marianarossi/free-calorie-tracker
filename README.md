# Meu Dia — contador de calorias grátis

App web (PWA) pra registrar o que você come e o seu peso, feito pra produtos vendidos em Portugal.

**Registrar**
- **Leitor de código de barras ao vivo** pela câmera do celular (EAN-13/EAN-8/UPC), por foto ou digitando
- **Informação nutricional automática** do [Open Food Facts](https://world.openfoodfacts.org) (kcal, proteínas, carboidratos, açúcares, gorduras, saturadas, fibras, sal), com selos **Nutri-Score** e **NOVA**
- **Cadastrar produtos** (Ajustes ou Meus produtos): escaneie o que tem em casa um atrás do outro, confira os valores do Open Food Facts com o rótulo (campos faltando ficam marcados), ajuste nome e marca, sem lançar nada no diário
- **Busca por nome**: seus produtos, receitas, ~65 alimentos genéricos (fruta, arroz, frango…) e o Open Food Facts
- **Porção de sempre**: a busca abre com o que você mais come naquela refeição, já com a sua quantidade; toque no **+** de cada um e adicione vários de uma vez
- **Adição rápida** quando você só sabe as calorias (restaurante, comida de fora)
- **Favoritos ⭐**, recentes e **combos** (ex: "meu café da manhã de sempre") pra adicionar com um toque
- **Receitas**: junte ingredientes, informe o peso final e as porções, e a receita vira um alimento
- **Copiar refeição ou dia anterior**, duplicar, mover pra hoje, e **desfazer** qualquer remoção
- **Água**: copos que enchem, com meta diária
- **Planejar antes de comer**: "e se eu comer isso?" fica tracejado no diário, mostrando como o dia ficaria; um toque em **Comi** confirma (ajustando o peso)
- **Cru × cozido**: rótulo de alimento cru e você pesou cozido? O app converte pelo rendimento (arroz ×2,8, massa ×2,3, carne ×0,75…), sugerido pelo nome e ajustável por produto
- Itens com valores **estimados** aparecem com ≈, e os lançados pelo Claude com "via Claude"

**Treinar**
- **Aba Treino**: monte seu plano (ou comece de um plano pronto) com dias, exercícios, séries e faixa de repetições. O app segue a ordem dos dias e mostra o **próximo treino** (fez um fora da ordem? o próximo volta pro que ficou pra trás; a ordem dos dias muda em **mudar a ordem**); um toque em **Começar** e as séries já vêm preenchidas com o peso e as repetições da última vez
- **Sem tempo de anotar?** No Diário, o botão **Treino** já mostra o treino do dia pelo plano: **Fiz esse treino** marca como feito sem séries (conta pra ordem do plano e marca os músculos no hábito; dá pra preencher as séries depois)
- **Registrar rápido**: ✓ em cada série, ou **Igual à última** pra marcar o exercício inteiro; ajuste reps com − e +, e o peso que você digitar vale pras séries seguintes
- **Trocar exercício** pelas alternativas que trabalham o mesmo músculo (só hoje ou "usar sempre" no plano), ou criar o seu
- Peso anotado como você fala: **por lado**, **por halter**, **total**, **placa/nível** ou **peso do corpo** (o app não soma nem converte); séries de **aquecimento**, exercícios unilaterais, nota fixa por exercício ("banco na posição 4")
- **Dica de progressão** (bateu o topo da faixa em todas as séries? sobe a carga), **recordes** 🏆, **falha, meia rep, reps com ajuda, parciais e drop set** em cada série (contam como uma série só e não inflam os recordes) ou já definidos no plano, comparação com a última vez, **descanso automático** (2–3 min compostos, 1–1,5 min isolados) com som no fim e a tela acesa enquanto conta, **cardio** com minutos, distância, velocidades e inclinação (esteira), kcal e FC média do relógio ou kcal estimadas sem relógio (nada disso entra nas calorias)
- **Natação**: distância (ou piscinas × tamanho da piscina), piscina ou águas abertas, distância estimada quando o relógio falhou, ritmo por 100 m e as últimas idas na aba Treino
- **Progresso**: séries por músculo na semana (alvo 10–20), histórico de treinos com o dia do ciclo e gráfico de força (1RM estimado) por exercício. O treino marca o hábito do dia sozinho

**Acompanhar**
- Resumo do dia em barras: calorias e, embaixo, **P** (vermelho), **C** (verde) e **G** (amarelo), a cor cheia é o que já foi, a mais fraca é o que falta, e o que passou da meta fica hachurado. A mesma letra colorida aparece em cada alimento, na busca e na hora de pôr a quantidade
- **Diário em duas formas** (Ajustes → Aparência): **Simples**, com peso e treino em dois blocos e as refeições só com o total de macros, ou **Linha do tempo**, com pesagem, treino e refeições em ordem de horário; o check da refeição confirma de uma vez o que estava planejado
- **Total da semana e ciclo de calorias** (Diário → Semana): alguns dias mais altos e os outros mais baixos, com o mesmo total; proteína igual todo dia e nenhum dia abaixo do piso
- **Grade da semana** (Diário → Semana): calorias, P, C e G dos 7 dias lado a lado, em **Comido** ou **Falta**, com a média dos dias fechados
- **Check-in da semana** (opcional), em 4 passos: registros, peso, gasto e metas. O app compara comida e peso, estima o gasto real e sugere uma meta nova; você aceita ou mantém. No máximo 150 kcal por vez, nunca abaixo do piso. Também dá pra revisar a cada 4 semanas ou decidir sem o app
- **Suplementos** (Ajustes → Suplementos): cadastre o que toma todo dia (ex: ômega 3, 2 doses de 1 cápsula) e marque um quadradinho por dose no Diário, embaixo de peso e treino
- **Calculadora de metas** (Mifflin-St Jeor + atividade + objetivo → calorias e macros)
- **Aba Progresso**: calorias por dia × meta, média, dias dentro da meta, sequência de dias registrados, distribuição de macros, alimentos que mais pesam e **gasto calórico real estimado** (cruza o que você comeu com a tendência do peso)
- **De onde veio cada nutriente**: toque em Proteína, Carbo, Gordura, Comido ou nas barras de açúcares, saturadas, fibras e sal pra ver o que você comeu que deu aquele total (por item e por refeição)
- **Hábitos**: treino (musculação com os **músculos treinados**, cardio…; o Progresso mostra quantas vezes cada músculo nas últimas 4 semanas e há quanto tempo), meta de água e registro, e um **calendário do mês** que vai se preenchendo; **sequência 🔥** de dias seguidos registrando, com comemoração nos marcos
- **Ciclo menstrual**: registre início e fim no calendário; o diário mostra o dia do ciclo, o gráfico de peso marca os dias de menstruação (retenção de água), a previsão aparece depois de 3 ciclos completos e há um aviso discreto para ciclos longos (> 35 dias) ou ausentes (> 90 dias)
- **Passos e sono do iPhone / Apple Watch** (opcional, com a sincronização ligada): um Atalho do iPhone lê o app Saúde e manda pro repositório de dados, que junta tudo num `saude.json`. O app mostra passos e sono no Diário e no Progresso (médias, noites curtas, sono profundo e REM). Fica num arquivo separado e só é lido pelo app, então não interfere nos registros
- **Peso → Gasto**: o gasto real ao longo do tempo com faixa provável, e pra onde ele vai (repouso, exercício, resto do dia) e os exercícios da semana, tirados sozinhos da aba Treino e do relógio (sem relógio, o app estima). Cada pessoa escolhe quanto do exercício entra na meta do dia: nada (o padrão), metade ou tudo
- **Meu perfil** (Ajustes): nome, sexo, altura, objetivo, peso meta, ciclo menstrual e SOP ficam separados das configurações do app
- **Resumo da perda de peso**: início, mudança, meta com data prevista, o próximo marco de 5% e como foi a semana
- **Tracker de peso** com a balança e a tendência (média de 7 dias) no mesmo gráfico (passe o dedo pra ler cada dia), mudança em 3, 7, 14, 30 e 90 dias, IMC, progresso até o peso meta e **previsão de quando você chega lá**

**Resto**
- Tema claro/escuro/automático em 4 cores (Grafite, Azul-noite, Floresta, Ameixa), funciona offline e pode ser instalado na tela inicial
- Backup em JSON (exportar/importar), com lembrete quando faz tempo que você não exporta

Os dados ficam no seu aparelho (localStorage). Nada vai pra servidor nenhum além das consultas ao Open Food Facts, a não ser que você ligue a sincronização.

**Sincronização (opcional)**: em Ajustes → Sincronizar com o GitHub, o app guarda os dados num `data.json` de um repositório **privado** seu, usando um token *fine-grained* com acesso só a esse repo (Contents: Read and write). Assim celular e computador mostram o mesmo diário, e o Claude Code consegue lançar refeições editando o arquivo. A junção é em 3 vias e item a item (refeições por `id`, pesos por data), então dá pra mexer dos dois lados ao mesmo tempo. O app sincroniza ao abrir, depois de cada alteração e a cada minuto com ele aberto.

## Código
Sem build: HTML, CSS e JS puros. Os scripts em `js/` são clássicos (`defer`) e compartilham o escopo global, na ordem do `index.html`:
`lang-en.js` + `i18n.js` (idioma) → `core.js` (utilidades, estado, Open Food Facts, folha, toast) → `food.js` (busca, porção, receitas, combos) → `diary.js` → `cycle.js` (metas por dia: use sempre `goalsFor(data)`) → `checkin.js` (check-in semanal) → `energy.js` (exercício e tela Gasto) → `supps.js` (suplementos) → `scanner.js` → `weight.js` → `progress.js` → `workout.js` (aba Treino) → `settings.js` → `sync.js` (GitHub) → `health.js` (passos e sono, só leitura) → `main.js` (abas e início).

Ao adicionar alimentos genéricos em `foods.js`, coloque sempre **no final**: o id é `gen-<posição>`.
**Idioma** (Ajustes → Idioma): tudo em português, tudo em inglês ou personalizado (português com os exercícios em inglês, o padrão). No código os textos são em português, dentro de `$t("…")` ou ``$t`…` ``, e a tradução fica em `js/lang-en.js`, com o texto em português como chave: mudou um texto, mude a chave também (sem tradução, aparece o português). O que a pessoa escreveu nunca é traduzido.

A biblioteca de exercícios e os planos prontos ficam em `exercises.js` (igual pra todo mundo); o plano e os treinos de cada pessoa ficam nos dados dela. Os ids dos exercícios nunca mudam (o histórico guarda o id). O nome em inglês vem primeiro e o em português fica em `pt`; a tela usa um ou outro conforme o idioma, e a busca acha pelos dois. A tela sempre mostra o nome atual do id, também nos treinos antigos.
Coleções novas nos dados entram em `normalize` e `mergeDocs` (`core.js`), `toDoc`/`DOC_ORDER` (`sync.js`) e em `NEW_KEYS`, que protege contra versões antigas que ainda não conhecem a chave.
Cores: tudo sai das variáveis no topo do `style.css` (`data-theme` e `data-palette` no `<html>`). `--prot`, `--carb` e `--gord` são só pra macros; o componente é `macroChips` (`core.js`).
Ao mudar arquivos do app, suba a versão de `CACHE` em `sw.js`.

## Créditos
Leitura de código: [ZXing](https://github.com/zxing-js/library) (Apache-2.0) ou `BarcodeDetector` nativo. Dados de produtos: Open Food Facts (ODbL). Fonte: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (SIL Open Font License).
