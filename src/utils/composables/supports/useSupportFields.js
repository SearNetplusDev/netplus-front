import { reactive } from 'vue'
import { useFields } from 'src/utils/composables/useFields.js'
import { SUPPORT_TYPES, external } from './useSupportConstants.js'

const { validationRules, createField } = useFields()

// Configuración de campos por tipo
const FIELD_CONFIG = {
  base: [
    'type',
    'client',
    'branch',
    'technician',
    'state',
    'municipality',
    'district',
    'status',
    'description',
    'address',
    'solution',
    'comments',
  ],
  contract: ['profile', 'initial_date', 'final_date', 'node', 'equipment'],
  service: ['service'],
  pricing: ['price'],
}

const { base, contract, service, pricing } = FIELD_CONFIG
const T = SUPPORT_TYPES

export const FIELDS_BY_TYPE = {
  [T.INTERNET_INSTALLATION]: [...base, ...contract, ...pricing],
  [T.IPTV_INSTALLATION]: [...base, ...contract, ...pricing],
  [T.INTERNET_SUPPORT]: [...base, ...service],
  [T.IPTV_SUPPORT]: [...base, ...service],
  [T.INTERNET_RENEWAL]: [...base, ...service, ...contract, ...pricing],
  [T.IPTV_RENEWAL]: [...base, ...service, ...contract, ...pricing],
  [T.CHANGE_ADDRESS]: [...base, ...service, 'node', 'equipment'],
  [T.EQUIPMENT_SALE]: [...base, ...service],
  [T.UNINSTALLATION]: [...base, ...service],
}

// Nombre completo del cliente (el soporte devuelve name y surname por separado)
export const clientLabel = (client) => [client?.name, client?.surname].filter(Boolean).join(' ')

// Helpers para definir campos de forma compacta
const select = (label, options, required = true) => ({ label, type: 'select', required, options })
const date = (label) => ({ label, type: 'date', required: true })
const textarea = (label, required = true) => ({ label, type: 'textarea-md', required })

const fieldDefs = {
  type: select('Tipo de soporte', () => external.types),
  client: {
    label: 'Cliente',
    type: 'select-filter',
    required: true,
    options: () => external.filtered_client,
    optionLabel: clientLabel,
  },
  service: select('Servicio', () => external.services),
  profile: select('Perfil de navegación', () => external.profiles),
  price: select('Costo de instalación', () => external.price),
  initial_date: date('Fecha de inicio del contrato'),
  final_date: date('Fecha caducidad del contrato'),
  node: select('Nodo', () => external.nodes, false),
  equipment: select('Equipo', () => external.equipments, false),
  branch: select('Sucursal', () => external.branches),
  technician: select('Técnico', () => external.technicians, false),
  state: select('Departamento', () => external.states),
  municipality: select('Municipio', () => external.municipalities),
  district: select('Distrito', () => external.districts),
  status: select('Estado', () => external.statuses),
  description: textarea('Descripción del soporte'),
  address: textarea('Dirección'),
  solution: textarea('Solución', false),
  comments: textarea('Observaciones', false),
}

export const createFieldsForType = (supportType) => {
  const fieldsToCreate = supportType ? FIELDS_BY_TYPE[supportType] || ['type'] : ['type']
  const newFields = {}

  fieldsToCreate.forEach((fieldName) => {
    const def = fieldDefs[fieldName]

    const config = {}
    if (def.options) config.options = def.options
    if (def.optionLabel) config.optionLabel = def.optionLabel

    newFields[fieldName] = createField(
      def.label,
      def.type,
      def.required ? [validationRules.select_required] : [],
      false,
      '',
      config,
    )
  })

  return newFields
}

export const fieldOrder = [
  'type',
  'client',
  'service',
  'profile',
  'price',
  'initial_date',
  'final_date',
  // 'node',
  // 'equipment',
  'branch',
  'technician',
  'state',
  'municipality',
  'district',
  'status',
]

export const textOrder = ['description', 'address', 'solution', 'comments']

export const useSupportFields = () => {
  const fields = reactive(createFieldsForType(null))
  return { fields }
}
