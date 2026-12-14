import type { ItemVistoria } from '@/lib/utils/vistoria'

export type Etapa = 'DNN' | 'EP' | 'AP' | 'EX' | 'OBRA' | 'GARANTIA'

export type StatusProjeto =
  | 'A Fazer'
  | 'Em Andamento'
  | 'Aguardando Terceiros'
  | 'Concluído'
  | 'Atrasado'

export type StatusAtividade = 'pendente' | 'andamento' | 'concluido'

export type StatusReembolso = 'pendente' | 'lancado' | 'recebido'

export type Prioridade = 'Baixa' | 'Média' | 'Alta' | 'Urgente'

export type Role = 'viewer' | 'editor'

export type Projeto = {
  id: string
  nome: string
  etapa: Etapa
  status: StatusProjeto
  entrega: string | null
  solicitado_em: string | null
  diretor: string | null
  gerente: string | null
  projetista: string | null
  projeto_vinculado_id: string | null
  logo_cliente_storage: string | null
  created_at: string
}

export type Atividade = {
  id: string
  projeto_id: string | null
  texto: string
  status: StatusAtividade
  prioridade: Prioridade | null
  data_vencimento: string | null
  progresso: number
  etapa: Etapa | null
  diretor: string | null
  gerente: string | null
  projetista: string | null
  responsavel: string | null
  created_at: string
}

export type NotaAvaliacao = 'Ótimo' | 'Bom' | 'Regular' | 'Ruim'

export type AvaliacaoProjetista = {
  id: string
  projeto_id: string
  projetista: string
  nota: NotaAvaliacao
  diagnostico: string | null
  created_at: string
}

export type Nota = {
  id: string
  projeto_id: string | null
  texto: string
  created_at: string
}

export type Reuniao = {
  id: string
  projeto_id: string | null
  titulo: string
  data: string
  participantes: string | null
  conteudo: string | null
  created_at: string
}

export type Anexo = {
  id: string
  projeto_id: string | null
  nome_arquivo: string
  caminho_storage: string
  tamanho_bytes: number | null
  created_at: string
}

export type ReembolsoObra = {
  id: string
  projeto_id: string
  valor_ida: number
  valor_volta: number
  valor_casa: number
  valor: number
  data: string
  status: StatusReembolso
  data_previsao_pagamento: string | null
  data_recebimento: string | null
  comprovante_ida_storage: string | null
  comprovante_volta_storage: string | null
  comprovante_casa_storage: string | null
  created_at: string
}

export type VistoriaRascunho = {
  id: string
  projeto_id: string
  data: string | null
  itens: ItemVistoria[]
  fotos: Record<string, string>
  plantas: Record<string, string>
  updated_at: string
}

export type VistoriaFornecedor = {
  id: string
  nome: string
  created_at: string
}

export type CampoHistorico = 'etapa' | 'status'

export type HistoricoProjeto = {
  id: string
  projeto_id: string | null
  campo: CampoHistorico
  valor_anterior: string | null
  valor_novo: string
  created_at: string
}

export type EtapaCronograma = 'EP1' | 'EP2' | 'AP' | 'EX' | 'OBRA' | 'GARANTIAS'

export type CronogramaEtapa = {
  id: string
  projeto_id: string
  fase: string
  etapa: EtapaCronograma
  ordem: number
  data_inicio: string | null
  data_fim: string | null
  concluido: boolean
  data_conclusao: string | null
  responsavel: string | null
  created_at: string
}

export type ReuniaoConsultores = {
  id: string
  data: string
  titulo: string
  participantes: string | null
  pauta: string | null
  created_at: string
}

export type TarefaReuniaoConsultores = {
  id: string
  reuniao_id: string
  texto: string
  responsavel: string | null
  concluido: boolean
  concluido_em: string | null
  ordem: number
  created_at: string
}

export type PessoaEquipe = {
  id: string
  nome: string
  foto_storage: string | null
  created_at: string
}

export type Profile = {
  id: string
  email: string | null
  role: Role
}

export type CategoriaBiblioteca = 'normas' | 'planilhas' | 'laudos'

export type FerramentaBiblioteca = 'calculo_tr' | 'vistoria_whatsapp'

export type ItemBiblioteca = {
  id: string
  categoria: CategoriaBiblioteca
  titulo: string
  descricao: string | null
  fornecedor: string | null
  rw: string | null
  modelo: string | null
  subcategoria: string | null
  tipo_instalacao: string | null
  espessura_vidro: string | null
  com_porta: boolean
  porta_material: string | null
  porta_espessura: string | null
  porta_guilhotina: boolean
  espessura_montante: string | null
  numero_placas: string | null
  tipo_la: string | null
  espessura_la: string | null
  nome_arquivo: string | null
  caminho_storage: string | null
  tamanho_bytes: number | null
  ferramenta: FerramentaBiblioteca | null
  created_at: string
}

export type UnidadeMaterialTR = 'coef_area' | 'sabins_por_pessoa'

export type MaterialTR = {
  id: string
  categoria: string
  nome: string
  unidade: UnidadeMaterialTR
  coef_125: number
  coef_250: number
  coef_500: number
  coef_1000: number
  coef_2000: number
  coef_4000: number
  created_at: string
}

export type TipoSomTR = 'voz' | 'musica'

export type TipoAmbienteTR =
  | 'estudio_radio_voz'
  | 'anfiteatro_voz'
  | 'teatros'
  | 'igrejas_fala'
  | 'igrejas_musica'
  | 'salas_concerto_classico'
  | 'salas_concerto_romantico'
  | 'salas_aula'
  | 'restaurantes'
  | 'home_theater_cinema'
  | 'personalizado'

export type CalculoTR = {
  id: string
  projeto_id: string | null
  cliente: string | null
  ambiente: string
  comprimento: number | null
  largura: number | null
  altura: number | null
  volume: number
  temperatura: number
  tipo_som: TipoSomTR
  tipo_ambiente: TipoAmbienteTR
  tr_alvo_1khz_personalizado: number | null
  lotacao_total: number | null
  material_publico_id: string | null
  created_at: string
  updated_at: string
}

export type CenarioTR = 'atual' | 'proposta'

export type SuperficieTR = {
  id: string
  calculo_id: string
  cenario: CenarioTR
  material_id: string
  descricao: string | null
  area: number
  ordem: number
  created_at: string
}

export type StatusFluxoEtapa = 'pendente' | 'em_andamento' | 'concluido'

export type FluxoModelo = {
  id: string
  nome: string
  sla_dias: number
  created_at: string
}

export type FluxoModeloEtapa = {
  id: string
  modelo_id: string
  nome: string
  ordem: number
  created_at: string
}

export type FluxoInstancia = {
  id: string
  projeto_id: string
  modelo_id: string | null
  nome: string
  sla_dias_total: number
  data_limite_total: string | null
  data_inicio_agendada: string | null
  created_at: string
}

export type FluxoProjetoEtapa = {
  id: string
  instancia_id: string
  projeto_id: string
  nome: string
  ordem: number
  status: StatusFluxoEtapa
  data_inicio: string | null
  data_conclusao: string | null
  created_at: string
}

export type Database = {
  public: {
    Tables: {
      projetos: {
        Row: Projeto
        Insert: {
          id?: string
          nome: string
          etapa: Etapa
          status: StatusProjeto
          entrega?: string | null
          solicitado_em?: string | null
          diretor?: string | null
          gerente?: string | null
          projetista?: string | null
          projeto_vinculado_id?: string | null
          logo_cliente_storage?: string | null
          created_at?: string
        }
        Update: Partial<Omit<Projeto, 'id' | 'created_at'>>
        Relationships: []
      }
      atividades: {
        Row: Atividade
        Insert: {
          id?: string
          projeto_id?: string | null
          texto: string
          status?: StatusAtividade
          prioridade?: Prioridade | null
          data_vencimento?: string | null
          progresso?: number
          etapa?: Etapa | null
          diretor?: string | null
          gerente?: string | null
          projetista?: string | null
          responsavel?: string | null
          created_at?: string
        }
        Update: Partial<Omit<Atividade, 'id' | 'created_at'>>
        Relationships: []
      }
      avaliacoes_projetista: {
        Row: AvaliacaoProjetista
        Insert: {
          id?: string
          projeto_id: string
          projetista: string
          nota: NotaAvaliacao
          diagnostico?: string | null
          created_at?: string
        }
        Update: Partial<Omit<AvaliacaoProjetista, 'id' | 'created_at'>>
        Relationships: []
      }
      notas: {
        Row: Nota
        Insert: {
          id?: string
          projeto_id?: string | null
          texto: string
          created_at?: string
        }
        Update: Partial<Omit<Nota, 'id' | 'created_at'>>
        Relationships: []
      }
      reunioes: {
        Row: Reuniao
        Insert: {
          id?: string
          projeto_id?: string | null
          titulo: string
          data: string
          participantes?: string | null
          conteudo?: string | null
          created_at?: string
        }
        Update: Partial<Omit<Reuniao, 'id' | 'created_at'>>
        Relationships: []
      }
      reembolsos_obra: {
        Row: ReembolsoObra
        Insert: {
          id?: string
          projeto_id: string
          valor_ida?: number
          valor_volta?: number
          valor_casa?: number
          data?: string
          status?: StatusReembolso
          data_previsao_pagamento?: string | null
          data_recebimento?: string | null
          comprovante_ida_storage?: string | null
          comprovante_volta_storage?: string | null
          comprovante_casa_storage?: string | null
          created_at?: string
        }
        Update: Partial<Omit<ReembolsoObra, 'id' | 'created_at' | 'valor'>>
        Relationships: []
      }
      vistoria_rascunhos: {
        Row: VistoriaRascunho
        Insert: {
          id?: string
          projeto_id: string
          data?: string | null
          itens?: ItemVistoria[]
          fotos?: Record<string, string>
          plantas?: Record<string, string>
          updated_at?: string
        }
        Update: Partial<Omit<VistoriaRascunho, 'id'>>
        Relationships: []
      }
      vistoria_fornecedores: {
        Row: VistoriaFornecedor
        Insert: {
          id?: string
          nome: string
          created_at?: string
        }
        Update: Partial<Omit<VistoriaFornecedor, 'id'>>
        Relationships: []
      }
      anexos: {
        Row: Anexo
        Insert: {
          id?: string
          projeto_id?: string | null
          nome_arquivo: string
          caminho_storage: string
          tamanho_bytes?: number | null
          created_at?: string
        }
        Update: Partial<Omit<Anexo, 'id' | 'created_at'>>
        Relationships: []
      }
      projeto_historico: {
        Row: HistoricoProjeto
        Insert: {
          id?: string
          projeto_id?: string | null
          campo: CampoHistorico
          valor_anterior?: string | null
          valor_novo: string
          created_at?: string
        }
        Update: Partial<Omit<HistoricoProjeto, 'id' | 'created_at'>>
        Relationships: []
      }
      cronograma_etapas: {
        Row: CronogramaEtapa
        Insert: {
          id?: string
          projeto_id: string
          fase?: string
          etapa: EtapaCronograma
          ordem?: number
          data_inicio?: string | null
          data_fim?: string | null
          concluido?: boolean
          data_conclusao?: string | null
          responsavel?: string | null
          created_at?: string
        }
        Update: Partial<Omit<CronogramaEtapa, 'id' | 'created_at'>>
        Relationships: []
      }
      reunioes_consultores: {
        Row: ReuniaoConsultores
        Insert: {
          id?: string
          data: string
          titulo: string
          participantes?: string | null
          pauta?: string | null
          created_at?: string
        }
        Update: Partial<Omit<ReuniaoConsultores, 'id' | 'created_at'>>
        Relationships: []
      }
      reunioes_consultores_tarefas: {
        Row: TarefaReuniaoConsultores
        Insert: {
          id?: string
          reuniao_id: string
          texto: string
          responsavel?: string | null
          concluido?: boolean
          concluido_em?: string | null
          ordem?: number
          created_at?: string
        }
        Update: Partial<Omit<TarefaReuniaoConsultores, 'id' | 'created_at'>>
        Relationships: []
      }
      pessoas_equipe: {
        Row: PessoaEquipe
        Insert: {
          id?: string
          nome: string
          foto_storage?: string | null
          created_at?: string
        }
        Update: Partial<Omit<PessoaEquipe, 'id' | 'created_at'>>
        Relationships: []
      }
      profiles: {
        Row: Profile
        Insert: Profile
        Update: Partial<Omit<Profile, 'id'>>
        Relationships: []
      }
      biblioteca: {
        Row: ItemBiblioteca
        Insert: {
          id?: string
          categoria: CategoriaBiblioteca
          titulo: string
          descricao?: string | null
          fornecedor?: string | null
          rw?: string | null
          modelo?: string | null
          subcategoria?: string | null
          tipo_instalacao?: string | null
          espessura_vidro?: string | null
          com_porta?: boolean
          porta_material?: string | null
          porta_espessura?: string | null
          porta_guilhotina?: boolean
          espessura_montante?: string | null
          numero_placas?: string | null
          tipo_la?: string | null
          espessura_la?: string | null
          nome_arquivo?: string | null
          caminho_storage?: string | null
          tamanho_bytes?: number | null
          ferramenta?: FerramentaBiblioteca | null
          created_at?: string
        }
        Update: Partial<Omit<ItemBiblioteca, 'id' | 'created_at'>>
        Relationships: []
      }
      tr_materiais: {
        Row: MaterialTR
        Insert: {
          id?: string
          categoria: string
          nome: string
          unidade?: UnidadeMaterialTR
          coef_125: number
          coef_250: number
          coef_500: number
          coef_1000: number
          coef_2000: number
          coef_4000: number
          created_at?: string
        }
        Update: Partial<Omit<MaterialTR, 'id' | 'created_at'>>
        Relationships: []
      }
      tr_calculos: {
        Row: CalculoTR
        Insert: {
          id?: string
          projeto_id?: string | null
          cliente?: string | null
          ambiente: string
          comprimento?: number | null
          largura?: number | null
          altura?: number | null
          volume: number
          temperatura?: number
          tipo_som?: TipoSomTR
          tipo_ambiente: TipoAmbienteTR
          tr_alvo_1khz_personalizado?: number | null
          lotacao_total?: number | null
          material_publico_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Omit<CalculoTR, 'id' | 'created_at'>>
        Relationships: []
      }
      tr_calculo_superficies: {
        Row: SuperficieTR
        Insert: {
          id?: string
          calculo_id: string
          cenario: CenarioTR
          material_id: string
          descricao?: string | null
          area: number
          ordem?: number
          created_at?: string
        }
        Update: Partial<Omit<SuperficieTR, 'id' | 'created_at'>>
        Relationships: []
      }
      fluxo_modelos: {
        Row: FluxoModelo
        Insert: {
          id?: string
          nome: string
          sla_dias: number
          created_at?: string
        }
        Update: Partial<Omit<FluxoModelo, 'id' | 'created_at'>>
        Relationships: []
      }
      fluxo_modelo_etapas: {
        Row: FluxoModeloEtapa
        Insert: {
          id?: string
          modelo_id: string
          nome: string
          ordem: number
          created_at?: string
        }
        Update: Partial<Omit<FluxoModeloEtapa, 'id' | 'created_at'>>
        Relationships: []
      }
      fluxo_instancias: {
        Row: FluxoInstancia
        Insert: {
          id?: string
          projeto_id: string
          modelo_id?: string | null
          nome: string
          sla_dias_total: number
          data_limite_total?: string | null
          data_inicio_agendada?: string | null
          created_at?: string
        }
        Update: Partial<Omit<FluxoInstancia, 'id' | 'created_at'>>
        Relationships: []
      }
      fluxo_projeto_etapas: {
        Row: FluxoProjetoEtapa
        Insert: {
          id?: string
          instancia_id: string
          projeto_id: string
          nome: string
          ordem: number
          status?: StatusFluxoEtapa
          data_inicio?: string | null
          data_conclusao?: string | null
          created_at?: string
        }
        Update: Partial<Omit<FluxoProjetoEtapa, 'id' | 'created_at'>>
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
