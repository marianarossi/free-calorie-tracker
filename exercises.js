// Biblioteca de exercícios de musculação (igual pra todo mundo; o plano de cada pessoa fica nos dados dela).
// [id, nome, músculo, famílias, peso, opções]
//   id: estável, nunca mude (o histórico guarda esse id). Pode acrescentar em qualquer lugar.
//   músculo: peito costas ombro biceps triceps quadriceps posterior gluteo adutor panturrilha abdomen
//   famílias: exercícios da mesma família são alternativas uns dos outros (separe várias com |)
//   peso: como se anota a carga: lado (kg por lado), halter (kg por halter), total (kg na máquina/polia/barra),
//         placa (número da placa ou nível), corpo (peso do corpo; kg = carga extra)
//   opções: c = composto (descanso maior), u = unilateral (reps por lado), t = em segundos, aviso = cuidado ao fazer
window.EXERCISES = [
  // peito
  ["supino-reto-maquina",      "Supino reto na máquina",                   "peito", "supino-reto",      "lado",   {c: 1}],
  ["supino-reto-halter",       "Supino reto com halter",                   "peito", "supino-reto",      "halter", {c: 1}],
  ["supino-reto-barra",        "Supino reto com barra",                    "peito", "supino-reto",      "total",  {c: 1}],
  ["supino-reto-smith",        "Supino reto no Smith",                     "peito", "supino-reto",      "lado",   {c: 1}],
  ["flexao",                   "Flexão de braço",                          "peito", "supino-reto",      "corpo",  {c: 1}],
  ["supino-inclinado-halter",  "Supino inclinado com halter",              "peito", "supino-inclinado", "halter", {c: 1}],
  ["supino-inclinado-maquina", "Supino inclinado na máquina",              "peito", "supino-inclinado", "lado",   {c: 1}],
  ["supino-inclinado-smith",   "Supino inclinado no Smith",                "peito", "supino-inclinado", "lado",   {c: 1}],
  ["supino-inclinado-barra",   "Supino inclinado com barra",               "peito", "supino-inclinado", "total",  {c: 1}],
  ["voador",                   "Voador (crucifixo na máquina)",            "peito", "crucifixo",        "total",  {}],
  ["crossover",                "Crucifixo na polia (crossover)",           "peito", "crucifixo",        "total",  {}],
  ["crossover-baixo",          "Crossover de baixo para cima",             "peito", "crucifixo",        "total",  {}],
  ["crucifixo-halter",         "Crucifixo com halter",                     "peito", "crucifixo",        "halter", {}],
  // ombro
  ["elevacao-lateral",         "Elevação lateral com halter",              "ombro", "elevacao-lateral", "halter", {}],
  ["elevacao-lateral-polia",   "Elevação lateral na polia (unilateral)",   "ombro", "elevacao-lateral", "total",  {u: 1}],
  ["elevacao-lateral-maquina", "Elevação lateral na máquina",              "ombro", "elevacao-lateral", "total",  {}],
  ["desenvolvimento",          "Desenvolvimento sentado na máquina",       "ombro", "desenvolvimento",  "total",  {c: 1}],
  ["desenvolvimento-halter",   "Desenvolvimento com halter sentado",       "ombro", "desenvolvimento",  "halter", {c: 1}],
  ["desenvolvimento-smith",    "Desenvolvimento no Smith",                 "ombro", "desenvolvimento",  "lado",   {c: 1}],
  ["crucifixo-inverso",        "Crucifixo inverso na máquina",             "ombro", "crucifixo-inverso", "total", {}],
  ["crucifixo-inverso-polia",  "Crucifixo inverso na polia",               "ombro", "crucifixo-inverso", "total", {}],
  ["crucifixo-inverso-halter", "Crucifixo inverso com halter (peito apoiado no banco)", "ombro", "crucifixo-inverso", "halter", {}],
  ["face-pull",                "Face pull",                                "ombro", "crucifixo-inverso", "total", {}],
  // tríceps
  ["triceps-corda",            "Tríceps na corda (polia)",                 "triceps", "triceps-polia",  "total",  {}],
  ["triceps-barra",            "Tríceps na polia com barra (reta ou V)",   "triceps", "triceps-polia",  "total",  {}],
  ["triceps-unilateral-polia", "Tríceps unilateral na polia",              "triceps", "triceps-polia",  "total",  {u: 1}],
  ["mergulho-maquina",         "Mergulho na máquina",                      "triceps", "triceps-polia",  "total",  {c: 1}],
  ["triceps-frances-polia",    "Tríceps francês na polia (acima da cabeça)", "triceps", "triceps-acima", "total", {}],
  ["triceps-acima-unilateral", "Extensão unilateral acima da cabeça na polia", "triceps", "triceps-acima", "total", {u: 1}],
  ["triceps-frances-halter",   "Tríceps francês com halter",               "triceps", "triceps-acima",  "halter", {}],
  ["triceps-testa",            "Tríceps testa",                            "triceps", "triceps-acima",  "total",  {aviso: "cuidado com o cotovelo: suba a carga devagar"}],
  // costas
  ["puxada-frontal",           "Puxada frontal",                           "costas", "puxada",          "total",  {c: 1}],
  ["puxada-neutra",            "Puxada com pegada neutra",                 "costas", "puxada",          "total",  {c: 1}],
  ["puxada-unilateral",        "Puxada unilateral na polia",               "costas", "puxada",          "total",  {c: 1, u: 1}],
  ["puxada-articulada",        "Puxada na máquina articulada",             "costas", "puxada",          "lado",   {c: 1}],
  ["barra-fixa-assistida",     "Barra fixa assistida (kg de ajuda)",       "costas", "puxada",          "total",  {c: 1}],
  ["barra-fixa",               "Barra fixa",                               "costas", "puxada",          "corpo",  {c: 1}],
  ["remada-sentada",           "Remada sentada (polia baixa)",             "costas", "remada",          "total",  {c: 1}],
  ["remada-sentada-neutra",    "Remada sentada com pegada neutra",         "costas", "remada",          "total",  {c: 1}],
  ["remada-maquina-apoio",     "Remada na máquina com apoio no peito",     "costas", "remada",          "lado",   {c: 1}],
  ["remada-cavalinho",         "Remada cavalinho com apoio no peito",      "costas", "remada",          "total",  {c: 1}],
  ["remada-unilateral-polia",  "Remada unilateral na polia",               "costas", "remada",          "total",  {c: 1, u: 1}],
  ["remada-unilateral-maquina", "Remada unilateral na máquina com apoio",  "costas", "remada",          "lado",   {c: 1, u: 1}],
  ["remada-unilateral-halter", "Remada unilateral com halter",             "costas", "remada",          "halter", {c: 1, u: 1}],
  ["remada-curvada",           "Remada curvada com barra",                 "costas", "remada",          "total",  {c: 1}],
  ["pullover-polia",           "Pullover na polia",                        "costas", "pullover",        "total",  {}],
  ["pullover-maquina",         "Pullover na máquina",                      "costas", "pullover",        "total",  {}],
  ["puxada-bracos-estendidos", "Puxada com braços estendidos",             "costas", "pullover",        "total",  {}],
  // bíceps
  ["rosca-alternada",          "Rosca alternada com rotação",              "biceps", "rosca",           "halter", {}],
  ["rosca-direta-barra",       "Rosca direta com barra",                   "biceps", "rosca",           "total",  {}],
  ["rosca-polia",              "Rosca na polia",                           "biceps", "rosca",           "total",  {}],
  ["rosca-scott",              "Rosca Scott na máquina",                   "biceps", "rosca|rosca-alongada", "total", {}],
  ["rosca-inclinada",          "Rosca inclinada com halter (banco ~30°)",  "biceps", "rosca-alongada",  "halter", {}],
  ["rosca-bayesiana",          "Rosca bayesiana na polia (de costas para a polia)", "biceps", "rosca-alongada", "total", {u: 1}],
  ["rosca-martelo",            "Rosca martelo",                            "biceps", "rosca-martelo",   "halter", {}],
  ["rosca-martelo-corda",      "Rosca martelo na corda (polia)",           "biceps", "rosca-martelo",   "total",  {}],
  ["rosca-martelo-cruzada",    "Rosca martelo cruzada",                    "biceps", "rosca-martelo",   "halter", {}],
  // abdômen
  ["abdominal-polia",          "Abdominal na polia (ajoelhada)",           "abdomen", "abdominal",      "total",  {}],
  ["abdominal-maquina",        "Abdominal na máquina",                     "abdomen", "abdominal",      "total",  {}],
  ["elevacao-pernas",          "Elevação de pernas no apoio",              "abdomen", "abdominal",      "corpo",  {}],
  ["prancha",                  "Prancha",                                  "abdomen", "abdominal",      "corpo",  {t: 1}],
  // pernas
  ["agachamento-hack",         "Agachamento hack",                         "quadriceps", "agachamento|leg-press", "lado", {c: 1}],
  ["pendulum",                 "Agachamento pendulum",                     "quadriceps", "agachamento", "lado",   {c: 1}],
  ["agachamento-smith",        "Agachamento no Smith",                     "quadriceps", "agachamento", "lado",   {c: 1}],
  ["belt-squat",               "Belt squat",                               "quadriceps", "agachamento", "total",  {c: 1}],
  ["agachamento-livre",        "Agachamento livre com barra",              "quadriceps", "agachamento", "total",  {c: 1}],
  ["leg-press",                "Leg press 45°",                            "quadriceps", "leg-press|agachamento", "lado", {c: 1}],
  ["leg-press-horizontal",     "Leg press horizontal",                     "quadriceps", "leg-press",   "total",  {c: 1}],
  ["afundo",                   "Afundo / agachamento búlgaro",             "quadriceps", "afundo",      "halter", {c: 1, u: 1}],
  ["extensora",                "Cadeira extensora",                        "quadriceps", "extensora",   "total",  {}],
  ["extensora-unilateral",     "Cadeira extensora unilateral",             "quadriceps", "extensora",   "total",  {u: 1}],
  ["flexora-sentada",          "Flexora sentada",                          "posterior", "flexora",      "total",  {}],
  ["flexora-deitada",          "Flexora deitada",                          "posterior", "flexora",      "total",  {}],
  ["flexora-em-pe",            "Flexora em pé unilateral",                 "posterior", "flexora",      "total",  {u: 1}],
  ["stiff",                    "Stiff",                                    "posterior", "terra",        "total",  {c: 1}],
  ["levantamento-terra",       "Levantamento terra",                       "posterior", "terra",        "total",  {c: 1}],
  ["gluteo-maquina",           "Glúteo na máquina (coice)",                "gluteo", "gluteo",          "total",  {u: 1}],
  ["coice-polia",              "Coice na polia",                           "gluteo", "gluteo",          "total",  {u: 1}],
  ["elevacao-pelvica-maquina", "Elevação pélvica na máquina (com encosto)", "gluteo", "gluteo",         "total",  {c: 1}],
  ["elevacao-pelvica-barra",   "Elevação pélvica com barra",               "gluteo", "gluteo",          "total",  {c: 1}],
  ["abducao-inclinada",        "Abdução de quadril com tronco inclinado",  "gluteo", "gluteo|abdutora", "total",  {}],
  ["abdutora",                 "Cadeira abdutora",                         "gluteo", "abdutora",        "total",  {}],
  ["adutora",                  "Cadeira adutora",                          "adutor", "adutora",         "total",  {}],
  ["panturrilha-leg-press",    "Panturrilha no leg press",                 "panturrilha", "panturrilha", "lado",  {}],
  ["panturrilha-sentada",      "Panturrilha sentada",                      "panturrilha", "panturrilha", "total", {}],
  ["panturrilha-em-pe",        "Panturrilha em pé na máquina",             "panturrilha", "panturrilha", "total", {}],
];

// Tipos de cardio (registra minutos e, se quiser, as kcal do relógio: não entram nas calorias do dia)
// Músculos que ajudam (aparecem mais claros no desenho do corpo). Por família; um id aqui vale mais que a família.
// Não contam nas séries da semana nem no hábito: lá vale só o músculo principal.
window.EX_HELPERS = {
  "supino-reto": ["triceps", "ombro"], "supino-inclinado": ["ombro", "triceps"], "crucifixo": ["ombro"],
  "desenvolvimento": ["triceps"], "crucifixo-inverso": ["costas"],
  "puxada": ["biceps", "ombro"], "remada": ["biceps", "ombro"], "pullover": ["triceps"],
  "agachamento": ["gluteo", "adutor"], "leg-press": ["gluteo", "adutor"], "afundo": ["gluteo", "adutor", "posterior"],
  "flexora": ["panturrilha"], "terra": ["gluteo", "costas"], "gluteo": ["posterior"],
  "flexao": ["triceps", "ombro", "abdomen"], "mergulho-maquina": ["peito", "ombro"], "face-pull": ["costas"],
  "abducao-inclinada": [], "abdutora": [], "elevacao-pernas": [], "barra-fixa": ["biceps", "abdomen"],
};
window.CARDIO_TYPES = [["caminhada", "Caminhada inclinada"], ["bike", "Bike"], ["eliptico", "Elíptico"], ["escada", "Escada"], ["corrida", "Corrida"], ["outro", "Outro"]];

// Planos prontos pra começar (depois cada pessoa edita o seu).
// Cada exercício: [id, séries, reps mín, reps máx]
window.PLAN_TEMPLATES = [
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
