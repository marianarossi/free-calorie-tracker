// Biblioteca de exercícios de musculação (igual pra todo mundo; o plano de cada pessoa fica nos dados dela).
// [id, nome em inglês, músculo, famílias, peso, opções]
//   id: estável, nunca mude (o histórico guarda esse id). Pode acrescentar em qualquer lugar.
//   músculo: peito costas ombro biceps triceps quadriceps posterior gluteo adutor panturrilha abdomen
//   famílias: exercícios da mesma família são alternativas uns dos outros (separe várias com |)
//   peso: como se anota a carga: lado (kg por lado), halter (kg por halter), total (kg na máquina/polia/barra),
//         placa (número da placa ou nível), corpo (peso do corpo; kg = carga extra)
//   opções: pt = nome em português (com o app todo em português, e pra busca), c = composto (descanso maior), u = unilateral (reps por lado), t = em segundos, aviso = cuidado ao fazer
window.EXERCISES = [
  // peito
  ["supino-reto-maquina",      "Machine chest press",                       "peito", "supino-reto",      "lado",   {pt: "Supino reto na máquina", c: 1}],
  ["supino-reto-halter",       "Dumbbell bench press",                      "peito", "supino-reto",      "halter", {pt: "Supino reto com halter", c: 1}],
  ["supino-reto-barra",        "Barbell bench press",                       "peito", "supino-reto",      "total",  {pt: "Supino reto com barra", c: 1}],
  ["supino-reto-smith",        "Smith machine bench press",                 "peito", "supino-reto",      "lado",   {pt: "Supino reto no Smith", c: 1}],
  ["flexao",                   "Push-up",                                   "peito", "supino-reto",      "corpo",  {pt: "Flexão de braço", c: 1}],
  ["supino-inclinado-halter",  "Incline dumbbell press",                    "peito", "supino-inclinado", "halter", {pt: "Supino inclinado com halter", c: 1}],
  ["supino-inclinado-maquina", "Incline machine chest press",               "peito", "supino-inclinado", "lado",   {pt: "Supino inclinado na máquina", c: 1}],
  ["supino-inclinado-smith",   "Incline Smith machine press",               "peito", "supino-inclinado", "lado",   {pt: "Supino inclinado no Smith", c: 1}],
  ["supino-inclinado-barra",   "Incline barbell bench press",               "peito", "supino-inclinado", "total",  {pt: "Supino inclinado com barra", c: 1}],
  ["voador",                   "Pec deck (machine fly)",                    "peito", "crucifixo",        "total",  {pt: "Voador (crucifixo na máquina)"}],
  ["crossover",                "Cable fly (crossover)",                     "peito", "crucifixo",        "total",  {pt: "Crucifixo na polia (crossover)"}],
  ["crossover-baixo",          "Low-to-high cable fly",                     "peito", "crucifixo",        "total",  {pt: "Crossover de baixo para cima"}],
  ["crucifixo-halter",         "Dumbbell fly",                              "peito", "crucifixo",        "halter", {pt: "Crucifixo com halter"}],
  // ombro
  ["elevacao-lateral",         "Dumbbell lateral raise",                    "ombro", "elevacao-lateral", "halter", {pt: "Elevação lateral com halter"}],
  ["elevacao-lateral-polia",   "Cable lateral raise (single-arm)",          "ombro", "elevacao-lateral", "total",  {pt: "Elevação lateral na polia (unilateral)", u: 1}],
  ["elevacao-lateral-maquina", "Machine lateral raise",                     "ombro", "elevacao-lateral", "total",  {pt: "Elevação lateral na máquina"}],
  ["desenvolvimento",          "Machine shoulder press (seated)",           "ombro", "desenvolvimento",  "total",  {pt: "Desenvolvimento sentado na máquina", c: 1}],
  ["desenvolvimento-halter",   "Seated dumbbell shoulder press",            "ombro", "desenvolvimento",  "halter", {pt: "Desenvolvimento com halter sentado", c: 1}],
  ["desenvolvimento-smith",    "Smith machine shoulder press",              "ombro", "desenvolvimento",  "lado",   {pt: "Desenvolvimento no Smith", c: 1}],
  ["crucifixo-inverso",        "Reverse pec deck (rear delt fly)",          "ombro", "crucifixo-inverso", "total", {pt: "Crucifixo inverso na máquina"}],
  ["crucifixo-inverso-polia",  "Cable rear delt fly",                       "ombro", "crucifixo-inverso", "total", {pt: "Crucifixo inverso na polia"}],
  ["crucifixo-inverso-halter", "Chest-supported dumbbell rear delt fly",    "ombro", "crucifixo-inverso", "halter", {pt: "Crucifixo inverso com halter (peito apoiado no banco)"}],
  ["face-pull",                "Face pull",                                 "ombro", "crucifixo-inverso", "total", {}],
  // tríceps
  ["triceps-corda",            "Triceps rope pushdown",                     "triceps", "triceps-polia",  "total",  {pt: "Tríceps na corda (polia)"}],
  ["triceps-barra",            "Triceps pushdown (straight or V-bar)",      "triceps", "triceps-polia",  "total",  {pt: "Tríceps na polia com barra (reta ou V)"}],
  ["triceps-unilateral-polia", "Single-arm triceps pushdown",               "triceps", "triceps-polia",  "total",  {pt: "Tríceps unilateral na polia", u: 1}],
  ["mergulho-maquina",         "Machine dip",                               "triceps", "triceps-polia",  "total",  {pt: "Mergulho na máquina", c: 1}],
  ["triceps-frances-polia",    "Overhead cable triceps extension",          "triceps", "triceps-acima", "total", {pt: "Tríceps francês na polia (acima da cabeça)"}],
  ["triceps-acima-unilateral", "Single-arm overhead cable triceps extension", "triceps", "triceps-acima", "total", {pt: "Extensão unilateral acima da cabeça na polia", u: 1}],
  ["triceps-frances-halter",   "Overhead dumbbell triceps extension",       "triceps", "triceps-acima",  "halter", {pt: "Tríceps francês com halter"}],
  ["triceps-testa",            "Skull crusher",                             "triceps", "triceps-acima",  "total",  {pt: "Tríceps testa", aviso: "cuidado com o cotovelo: suba a carga devagar"}],
  // costas
  ["puxada-frontal",           "Lat pulldown",                              "costas", "puxada",          "total",  {pt: "Puxada frontal", c: 1}],
  ["puxada-neutra",            "Neutral-grip lat pulldown",                 "costas", "puxada",          "total",  {pt: "Puxada com pegada neutra", c: 1}],
  ["puxada-unilateral",        "Single-arm cable pulldown",                 "costas", "puxada",          "total",  {pt: "Puxada unilateral na polia", c: 1, u: 1}],
  ["puxada-articulada",        "Plate-loaded lat pulldown (machine)",       "costas", "puxada",          "lado",   {pt: "Puxada na máquina articulada", c: 1}],
  ["barra-fixa-assistida",     "Assisted pull-up (kg of assistance)",       "costas", "puxada",          "total",  {pt: "Barra fixa assistida (kg de ajuda)", c: 1}],
  ["barra-fixa",               "Pull-up",                                   "costas", "puxada",          "corpo",  {pt: "Barra fixa", c: 1}],
  ["remada-sentada",           "Seated cable row",                          "costas", "remada",          "total",  {pt: "Remada sentada (polia baixa)", c: 1}],
  ["remada-sentada-neutra",    "Neutral-grip seated cable row",             "costas", "remada",          "total",  {pt: "Remada sentada com pegada neutra", c: 1}],
  ["remada-maquina-apoio",     "Chest-supported machine row",               "costas", "remada",          "lado",   {pt: "Remada na máquina com apoio no peito", c: 1}],
  ["remada-cavalinho",         "Chest-supported T-bar row",                 "costas", "remada",          "total",  {pt: "Remada cavalinho com apoio no peito", c: 1}],
  ["remada-unilateral-polia",  "Single-arm cable row",                      "costas", "remada",          "total",  {pt: "Remada unilateral na polia", c: 1, u: 1}],
  ["remada-unilateral-maquina", "Single-arm chest-supported machine row",    "costas", "remada",          "lado",   {pt: "Remada unilateral na máquina com apoio", c: 1, u: 1}],
  ["remada-unilateral-halter", "One-arm dumbbell row",                      "costas", "remada",          "halter", {pt: "Remada unilateral com halter", c: 1, u: 1}],
  ["remada-curvada",           "Bent-over barbell row",                     "costas", "remada",          "total",  {pt: "Remada curvada com barra", c: 1}],
  ["pullover-polia",           "Cable pullover",                            "costas", "pullover",        "total",  {pt: "Pullover na polia"}],
  ["pullover-maquina",         "Machine pullover",                          "costas", "pullover",        "total",  {pt: "Pullover na máquina"}],
  ["puxada-bracos-estendidos", "Straight-arm pulldown",                     "costas", "pullover",        "total",  {pt: "Puxada com braços estendidos"}],
  // bíceps
  ["rosca-alternada",          "Alternating dumbbell curl (with rotation)", "biceps", "rosca",           "halter", {pt: "Rosca alternada com rotação"}],
  ["rosca-direta-barra",       "Barbell curl",                              "biceps", "rosca",           "total",  {pt: "Rosca direta com barra"}],
  ["rosca-barra-w",            "EZ-bar curl",                               "biceps", "rosca",           "total",  {pt: "Rosca direta com barra W"}],
  ["rosca-polia",              "Cable curl",                                "biceps", "rosca",           "total",  {pt: "Rosca na polia"}],
  ["rosca-scott",              "Machine preacher curl",                     "biceps", "rosca|rosca-alongada", "total", {pt: "Rosca Scott na máquina"}],
  ["rosca-inclinada",          "Incline dumbbell curl (~30° bench)",        "biceps", "rosca-alongada",  "halter", {pt: "Rosca inclinada com halter (banco ~30°)"}],
  ["rosca-bayesiana",          "Bayesian cable curl (facing away)",         "biceps", "rosca-alongada", "total", {pt: "Rosca bayesiana na polia (de costas para a polia)", u: 1}],
  ["rosca-martelo",            "Hammer curl",                               "biceps", "rosca-martelo",   "halter", {pt: "Rosca martelo"}],
  ["rosca-martelo-corda",      "Rope hammer curl (cable)",                  "biceps", "rosca-martelo",   "total",  {pt: "Rosca martelo na corda (polia)"}],
  ["rosca-martelo-cruzada",    "Cross-body hammer curl",                    "biceps", "rosca-martelo",   "halter", {pt: "Rosca martelo cruzada"}],
  // abdômen
  ["abdominal-polia",          "Kneeling cable crunch",                     "abdomen", "abdominal",      "total",  {pt: "Abdominal na polia (ajoelhada)"}],
  ["abdominal-maquina",        "Machine crunch",                            "abdomen", "abdominal",      "total",  {pt: "Abdominal na máquina"}],
  ["elevacao-pernas",          "Captain's chair leg raise",                 "abdomen", "abdominal",      "corpo",  {pt: "Elevação de pernas no apoio"}],
  ["prancha",                  "Plank",                                     "abdomen", "abdominal",      "corpo",  {pt: "Prancha", t: 1}],
  // pernas
  ["agachamento-hack",         "Hack squat",                                "quadriceps", "agachamento|leg-press", "lado", {pt: "Agachamento hack", c: 1}],
  ["pendulum",                 "Pendulum squat",                            "quadriceps", "agachamento", "lado",   {pt: "Agachamento pendulum", c: 1}],
  ["agachamento-smith",        "Smith machine squat",                       "quadriceps", "agachamento", "lado",   {pt: "Agachamento no Smith", c: 1}],
  ["belt-squat",               "Belt squat",                                "quadriceps", "agachamento", "total",  {c: 1}],
  ["agachamento-livre",        "Barbell back squat",                        "quadriceps", "agachamento", "total",  {pt: "Agachamento livre com barra", c: 1}],
  ["leg-press",                "Leg press (45°)",                           "quadriceps", "leg-press|agachamento", "lado", {pt: "Leg press 45°", c: 1}],
  ["leg-press-horizontal",     "Horizontal leg press",                      "quadriceps", "leg-press",   "total",  {pt: "Leg press horizontal", c: 1}],
  ["afundo",                   "Lunge / Bulgarian split squat",             "quadriceps", "afundo",      "halter", {pt: "Afundo / agachamento búlgaro", c: 1, u: 1}],
  ["step-up",                  "Dumbbell step-up",                          "quadriceps", "afundo",      "halter", {pt: "Subida no banco com halter (step-up)", c: 1, u: 1}],
  ["extensora",                "Leg extension",                             "quadriceps", "extensora",   "total",  {pt: "Cadeira extensora"}],
  ["extensora-unilateral",     "Single-leg extension",                      "quadriceps", "extensora",   "total",  {pt: "Cadeira extensora unilateral", u: 1}],
  ["flexora-sentada",          "Seated leg curl",                           "posterior", "flexora",      "total",  {pt: "Flexora sentada"}],
  ["flexora-deitada",          "Lying leg curl",                            "posterior", "flexora",      "total",  {pt: "Flexora deitada"}],
  ["flexora-em-pe",            "Standing single-leg curl",                  "posterior", "flexora",      "total",  {pt: "Flexora em pé unilateral", u: 1}],
  ["stiff",                    "Stiff-leg deadlift",                        "posterior", "terra",        "total",  {pt: "Stiff", c: 1}],
  ["stiff-halter",             "Dumbbell Romanian deadlift",                "posterior", "terra",        "halter", {pt: "Terra romeno com halter", c: 1}],
  ["levantamento-terra",       "Deadlift",                                  "posterior", "terra",        "total",  {pt: "Levantamento terra", c: 1}],
  ["gluteo-maquina",           "Machine glute kickback",                    "gluteo", "gluteo",          "total",  {pt: "Glúteo na máquina (coice)", u: 1}],
  ["coice-polia",              "Cable glute kickback",                      "gluteo", "gluteo",          "total",  {pt: "Coice na polia", u: 1}],
  ["elevacao-pelvica-maquina", "Machine hip thrust",                        "gluteo", "gluteo",         "total",  {pt: "Elevação pélvica na máquina (com encosto)", c: 1}],
  ["elevacao-pelvica-barra",   "Barbell hip thrust",                        "gluteo", "gluteo",          "total",  {pt: "Elevação pélvica com barra", c: 1}],
  ["abducao-inclinada",        "Hip abduction, leaning forward",            "gluteo", "gluteo|abdutora", "total",  {pt: "Abdução de quadril com tronco inclinado"}],
  ["abdutora",                 "Hip abduction machine",                     "gluteo", "abdutora",        "total",  {pt: "Cadeira abdutora"}],
  ["adutora",                  "Hip adduction machine",                     "adutor", "adutora",         "total",  {pt: "Cadeira adutora"}],
  ["panturrilha-leg-press",    "Leg press calf raise",                      "panturrilha", "panturrilha", "lado",  {pt: "Panturrilha no leg press"}],
  ["panturrilha-sentada",      "Seated calf raise",                         "panturrilha", "panturrilha", "total", {pt: "Panturrilha sentada"}],
  ["panturrilha-em-pe",        "Standing calf raise machine",               "panturrilha", "panturrilha", "total", {pt: "Panturrilha em pé na máquina"}],
];

// Tipos de cardio (minutos e, se quiser, distância, velocidade, inclinação, kcal e FC do relógio: as kcal não entram nas calorias do dia)
window.CARDIO_TYPES = [["caminhada", "Caminhada"], ["natacao", "Natação"], ["bike", "Bike"], ["eliptico", "Elíptico"], ["escada", "Escada"], ["corrida", "Corrida"], ["outro", "Outro"]];

// Planos prontos pra começar (depois cada pessoa edita o seu).
// Cada exercício: [id, séries, reps mín, reps máx, técnica?] (técnica: tech, em workout.js)
window.PLAN_TEMPLATES = [
  {name: "Corpo todo · 3 dias", sub: "o corpo inteiro em cada treino, com exercícios diferentes", days: [
    {name: "Corpo todo A", items: [["agachamento-hack", 3, 6, 10], ["supino-reto-maquina", 3, 8, 12], ["puxada-frontal", 3, 8, 12], ["flexora-sentada", 2, 10, 15], ["elevacao-lateral", 2, 12, 20], ["abdominal-polia", 2, 10, 15]]},
    {name: "Corpo todo B", items: [["stiff", 3, 8, 12], ["desenvolvimento", 3, 8, 12], ["remada-sentada", 3, 8, 12], ["extensora", 2, 12, 15], ["rosca-alternada", 2, 8, 12], ["triceps-corda", 2, 10, 15]]},
    {name: "Corpo todo C", items: [["leg-press", 3, 10, 12], ["supino-inclinado-halter", 3, 8, 12], ["remada-maquina-apoio", 3, 8, 12], ["elevacao-pelvica-maquina", 3, 8, 12], ["crucifixo-inverso", 2, 12, 20], ["panturrilha-sentada", 2, 10, 15]]},
  ]},
  {name: "Empurrar, puxar e pernas · 3 dias", sub: "peito, ombro e tríceps; costas e bíceps; pernas", days: [
    {name: "Empurrar", items: [["supino-reto-maquina", 3, 8, 12], ["supino-inclinado-halter", 3, 8, 12], ["desenvolvimento", 2, 8, 12], ["elevacao-lateral", 3, 12, 20], ["triceps-corda", 3, 10, 15]]},
    {name: "Puxar", items: [["puxada-frontal", 3, 8, 12], ["remada-sentada", 3, 8, 12], ["pullover-polia", 2, 12, 15], ["crucifixo-inverso", 3, 12, 20], ["rosca-alternada", 3, 8, 12]]},
    {name: "Pernas", items: [["agachamento-hack", 3, 6, 10], ["stiff", 3, 8, 12], ["leg-press", 2, 10, 12], ["flexora-sentada", 3, 10, 15], ["elevacao-pelvica-maquina", 3, 8, 12], ["panturrilha-sentada", 3, 10, 15]]},
  ]},
  {name: "Superior, inferior e corpo todo · 3 dias", sub: "cada músculo 2 vezes por semana", days: [
    {name: "Superior", items: [["supino-reto-maquina", 3, 8, 12], ["puxada-frontal", 3, 8, 12], ["desenvolvimento", 2, 8, 12], ["remada-sentada", 3, 8, 12], ["triceps-corda", 2, 10, 15], ["rosca-alternada", 2, 8, 12]]},
    {name: "Inferior", items: [["agachamento-hack", 3, 6, 10], ["flexora-sentada", 3, 10, 15], ["extensora", 2, 12, 15], ["elevacao-pelvica-maquina", 3, 8, 12], ["panturrilha-sentada", 3, 10, 15]]},
    {name: "Corpo todo", items: [["leg-press", 3, 10, 12], ["supino-inclinado-halter", 3, 8, 12], ["remada-maquina-apoio", 3, 8, 12], ["stiff", 2, 8, 12], ["elevacao-lateral", 3, 12, 20], ["abdominal-polia", 2, 10, 15]]},
  ]},
  // Jeff Nippard, plano gratuito: jeffnippard.com/blogs/news/the-best-science-based-minimalist-workout-plan-under-45-mins
  // 4–10 reps = 1 série pesada (4–6) + 1 mais leve (8–10). Os drop sets são os do original; myo-reps ficam de fora.
  // 3 dias: ele manda manter o dia 1, dividir o dia 2 em superior e inferior e somar um pouco de volume; a divisão e os extras são nossos.
  {name: "Jeff Nippard minimalista · 3 dias", sub: "adaptado do plano gratuito dele; poucas séries, perto da falha", days: [
    {name: "Corpo todo", items: [["supino-reto-halter", 2, 4, 10], ["stiff-halter", 2, 8, 10], ["puxada-frontal", 2, 10, 12], ["step-up", 1, 8, 10], ["triceps-frances-polia", 1, 12, 15, {drops: 1, fail: "last"}], ["elevacao-lateral-maquina", 1, 12, 15, {drops: 1, fail: "last"}], ["panturrilha-leg-press", 1, 12, 15, {drops: 1, fail: "last"}]]},
    {name: "Superior", items: [["supino-inclinado-smith", 3, 10, 12], ["remada-cavalinho", 3, 10, 12], ["rosca-barra-w", 2, 12, 15], ["triceps-frances-polia", 2, 12, 15], ["elevacao-lateral-maquina", 2, 12, 15]]},
    {name: "Inferior", items: [["agachamento-hack", 3, 4, 10], ["flexora-sentada", 2, 10, 12, {drops: 1, fail: "last"}], ["extensora", 2, 12, 15], ["panturrilha-leg-press", 2, 12, 15], ["abdominal-polia", 2, 12, 15, {drops: 2, fail: "last"}]]},
  ]},
  {name: "Jeff Nippard minimalista · 2 dias", sub: "plano gratuito dele, menos de 45 min; poucas séries, até a falha", days: [
    {name: "Corpo todo A", items: [["supino-reto-halter", 2, 4, 10], ["stiff-halter", 2, 8, 10], ["puxada-frontal", 2, 10, 12], ["step-up", 1, 8, 10], ["triceps-frances-polia", 1, 12, 15, {drops: 1, fail: "last"}], ["elevacao-lateral-maquina", 1, 12, 15, {drops: 1, fail: "last"}], ["panturrilha-leg-press", 1, 12, 15, {drops: 1, fail: "last"}]]},
    {name: "Corpo todo B", items: [["agachamento-hack", 2, 4, 10], ["supino-inclinado-smith", 2, 10, 12], ["remada-cavalinho", 2, 10, 12], ["flexora-sentada", 1, 10, 12, {drops: 1, fail: "last"}], ["rosca-barra-w", 1, 12, 15], ["abdominal-polia", 1, 12, 15, {drops: 2, fail: "last"}]]},
  ]},
  {name: "Peito, costas e perna · 5 dias", sub: "peito, costas, perna, peito, costas: na ordem, sem dia fixo", days: [
    {name: "Peito + tríceps + ombro", items: [["supino-reto-maquina", 3, 8, 12], ["supino-inclinado-halter", 3, 8, 12], ["voador", 2, 12, 15], ["elevacao-lateral", 3, 12, 20], ["triceps-corda", 3, 10, 15], ["triceps-frances-polia", 2, 10, 15]]},
    {name: "Costas + bíceps", items: [["puxada-frontal", 3, 8, 12], ["remada-sentada", 3, 8, 12], ["crucifixo-inverso", 3, 12, 20], ["rosca-alternada", 3, 8, 12], ["rosca-inclinada", 2, 10, 15], ["abdominal-polia", 3, 10, 15]]},
    {name: "Perna", items: [["agachamento-hack", 3, 6, 10], ["leg-press", 3, 10, 12], ["extensora", 2, 12, 15], ["flexora-sentada", 3, 10, 15], ["flexora-deitada", 3, 10, 12], ["gluteo-maquina", 3, 12, 15], ["adutora", 2, 12, 15], ["abdutora", 2, 12, 20]]},
    {name: "Peito + ombro + tríceps", items: [["desenvolvimento", 3, 8, 12], ["supino-reto-halter", 3, 8, 12], ["crossover", 2, 12, 15], ["elevacao-lateral", 3, 12, 20], ["triceps-barra", 3, 10, 15]]},
    {name: "Costas + bíceps (B)", items: [["puxada-neutra", 3, 8, 12], ["remada-unilateral-polia", 3, 10, 12], ["pullover-polia", 2, 12, 15], ["crucifixo-inverso", 2, 12, 20], ["rosca-martelo", 3, 10, 12], ["abdominal-polia", 3, 10, 15]]},
  ]},
  {name: "Superior e inferior · 4 dias", sub: "alterna parte de cima e pernas", days: [
    {name: "Superior A", items: [["supino-reto-maquina", 3, 8, 12], ["puxada-frontal", 3, 8, 12], ["desenvolvimento", 3, 8, 12], ["remada-sentada", 3, 8, 12], ["elevacao-lateral", 2, 12, 20], ["triceps-corda", 2, 10, 15], ["rosca-alternada", 2, 8, 12]]},
    {name: "Inferior A", items: [["agachamento-hack", 3, 6, 10], ["flexora-sentada", 3, 10, 15], ["leg-press", 3, 10, 12], ["gluteo-maquina", 3, 12, 15], ["abdominal-polia", 3, 10, 15]]},
    {name: "Superior B", items: [["supino-inclinado-halter", 3, 8, 12], ["remada-maquina-apoio", 3, 8, 12], ["puxada-neutra", 3, 8, 12], ["crossover", 2, 12, 15], ["crucifixo-inverso", 2, 12, 20], ["triceps-barra", 2, 10, 15], ["rosca-martelo", 2, 10, 12]]},
    {name: "Inferior B", items: [["leg-press", 3, 8, 12], ["stiff", 3, 8, 12], ["extensora", 3, 12, 15], ["flexora-deitada", 3, 10, 12], ["abdutora", 2, 12, 20], ["panturrilha-sentada", 3, 10, 15]]},
  ]},
  {name: "Corpo todo · 2 treinos (A/B)", sub: "pra 2 ou 3 dias por semana, alternando A e B", days: [
    {name: "Corpo todo A", items: [["agachamento-hack", 3, 8, 12], ["supino-reto-maquina", 3, 8, 12], ["puxada-frontal", 3, 8, 12], ["flexora-sentada", 2, 10, 15], ["elevacao-lateral", 2, 12, 20], ["abdominal-polia", 2, 10, 15]]},
    {name: "Corpo todo B", items: [["leg-press", 3, 10, 12], ["remada-sentada", 3, 8, 12], ["desenvolvimento", 3, 8, 12], ["gluteo-maquina", 2, 12, 15], ["rosca-alternada", 2, 8, 12], ["triceps-corda", 2, 10, 15]]},
  ]},
];
