// Corrige só acentuação simples nas descrições da Vistoria Acústica
// (WhatsApp) — ex: "vedacao" -> "vedação", comum em texto digitado rápido
// no WhatsApp. Não mexe em gramática/concordância nem reescreve o estilo
// do texto: só troca uma palavra quando ela está nesta lista fixa de
// termos comuns em laudo de vistoria acústica/drywall/instalações.
//
// Importante: NÃO usa um dicionário geral de português. Um teste com o
// dicionário completo (via nspell/hunspell) mostrou que, por causa de
// palavras raras/arcaicas que coincidem sem acento com palavras comuns
// (ex: a palavra rara "salá" tem a mesma forma sem acento que "sala", e
// "forró" a mesma de "forro"), a correção automática acabava estragando
// palavras comuns do dia a dia. Por isso a lista abaixo é fixa e revisada
// à mão — só esses termos específicos são corrigidos.

const PALAVRAS_SEM_ACENTO: Record<string, string> = {
  // vedação / instalação / fixação / etc. (sufixo -ção, muito comum)
  vedacao: 'vedação',
  vedacoes: 'vedações',
  instalacao: 'instalação',
  instalacoes: 'instalações',
  fixacao: 'fixação',
  fixacoes: 'fixações',
  ventilacao: 'ventilação',
  ventilacoes: 'ventilações',
  substituicao: 'substituição',
  substituicoes: 'substituições',
  manutencao: 'manutenção',
  manutencoes: 'manutenções',
  construcao: 'construção',
  construcoes: 'construções',
  especificacao: 'especificação',
  especificacoes: 'especificações',
  execucao: 'execução',
  execucoes: 'execuções',
  verificacao: 'verificação',
  verificacoes: 'verificações',
  inspecao: 'inspeção',
  inspecoes: 'inspeções',
  revisao: 'revisão',
  revisoes: 'revisões',
  dimensao: 'dimensão',
  dimensoes: 'dimensões',
  funcao: 'função',
  funcoes: 'funções',
  solucao: 'solução',
  solucoes: 'soluções',
  condicao: 'condição',
  condicoes: 'condições',
  posicao: 'posição',
  posicoes: 'posições',
  situacao: 'situação',
  situacoes: 'situações',
  relacao: 'relação',
  relacoes: 'relações',
  atencao: 'atenção',
  tubulacao: 'tubulação',
  tubulacoes: 'tubulações',
  climatizacao: 'climatização',
  exaustao: 'exaustão',
  exaustoes: 'exaustões',
  pressao: 'pressão',
  pressoes: 'pressões',
  compressao: 'compressão',
  vibracao: 'vibração',
  vibracoes: 'vibrações',
  propagacao: 'propagação',
  absorcao: 'absorção',
  reflexao: 'reflexão',
  reflexoes: 'reflexões',
  reverberacao: 'reverberação',
  atenuacao: 'atenuação',
  transmissao: 'transmissão',
  transmissoes: 'transmissões',
  emissao: 'emissão',
  emissoes: 'emissões',
  calibracao: 'calibração',
  afericao: 'aferição',
  acao: 'ação',
  acoes: 'ações',
  informacao: 'informação',
  informacoes: 'informações',
  padrao: 'padrão',
  padroes: 'padrões',
  regiao: 'região',
  regioes: 'regiões',

  // ambiente/ocorrência/pendência (vocabulário do próprio relatório)
  ocorrencia: 'ocorrência',
  ocorrencias: 'ocorrências',
  pendencia: 'pendência',
  pendencias: 'pendências',
  conferencia: 'conferência',
  conferencias: 'conferências',

  // divisórias/painéis — termos de drywall/vedação
  divisoria: 'divisória',
  divisorias: 'divisórias',
  painel: 'painel',
  paineis: 'painéis',
  nivel: 'nível',
  niveis: 'níveis',
  vao: 'vão',
  vaos: 'vãos',
  portao: 'portão',
  portoes: 'portões',
  ruido: 'ruído',
  ruidos: 'ruídos',
  saida: 'saída',
  saidas: 'saídas',
  agua: 'água',
  aguas: 'águas',
  area: 'área',
  areas: 'áreas',
  numero: 'número',
  numeros: 'números',
  codigo: 'código',
  codigos: 'códigos',

  // adjetivos técnicos em -ico/-ica (acústico, elétrico, hidráulico...)
  acustico: 'acústico',
  acustica: 'acústica',
  acusticos: 'acústicos',
  acusticas: 'acústicas',
  eletrico: 'elétrico',
  eletrica: 'elétrica',
  eletricos: 'elétricos',
  eletricas: 'elétricas',
  hidraulico: 'hidráulico',
  hidraulica: 'hidráulica',
  hidraulicos: 'hidráulicos',
  hidraulicas: 'hidráulicas',
  termico: 'térmico',
  termica: 'térmica',
  termicos: 'térmicos',
  termicas: 'térmicas',
  mecanico: 'mecânico',
  mecanica: 'mecânica',
  mecanicos: 'mecânicos',
  mecanicas: 'mecânicas',
  tecnico: 'técnico',
  tecnica: 'técnica',
  tecnicos: 'técnicos',
  tecnicas: 'técnicas',
  especifico: 'específico',
  especifica: 'específica',
  especificos: 'específicos',
  especificas: 'específicas',
  basico: 'básico',
  basica: 'básica',
  basicos: 'básicos',
  basicas: 'básicas',
  unico: 'único',
  unica: 'única',
  unicos: 'únicos',
  unicas: 'únicas',
  maximo: 'máximo',
  maxima: 'máxima',
  maximos: 'máximos',
  maximas: 'máximas',
  minimo: 'mínimo',
  minima: 'mínima',
  minimos: 'mínimos',
  minimas: 'mínimas',
  proximo: 'próximo',
  proxima: 'próxima',
  proximos: 'próximos',
  proximas: 'próximas',
  ultimo: 'último',
  ultima: 'última',
  ultimos: 'últimos',
  ultimas: 'últimas',
  dificil: 'difícil',
  dificeis: 'difíceis',
  facil: 'fácil',
  faceis: 'fáceis',
  possivel: 'possível',
  possiveis: 'possíveis',
  movel: 'móvel',
  moveis: 'móveis',
  necessario: 'necessário',
  necessaria: 'necessária',
  necessarios: 'necessários',
  necessarias: 'necessárias',
  proprio: 'próprio',
  propria: 'própria',
  proprios: 'próprios',
  proprias: 'próprias',
  visivel: 'visível',
  visiveis: 'visíveis',
  continuo: 'contínuo',
  continua: 'contínua',
  continuos: 'contínuos',
  continuas: 'contínuas',
}

function combinarCapitalizacao(original: string, corrigida: string): string {
  const primeira = original[0]
  if (primeira && primeira === primeira.toUpperCase() && primeira !== primeira.toLowerCase()) {
    return corrigida[0].toUpperCase() + corrigida.slice(1)
  }
  return corrigida
}

const RX_PALAVRA = /[A-Za-zÀ-ÖØ-öø-ÿ]+/g

function corrigirPalavra(palavra: string): string {
  // Sigla/abreviação (tudo maiúsculo) ou palavra curta demais — não mexe.
  if (palavra.length < 3 || palavra === palavra.toUpperCase()) return palavra

  const minuscula = palavra.toLowerCase()
  const corrigida = PALAVRAS_SEM_ACENTO[minuscula]
  if (!corrigida || corrigida === minuscula) return palavra

  return combinarCapitalizacao(palavra, corrigida)
}

export function corrigirDescricoesVistoria(textos: string[]): string[] {
  return textos.map((texto) => texto.replace(RX_PALAVRA, corrigirPalavra))
}
