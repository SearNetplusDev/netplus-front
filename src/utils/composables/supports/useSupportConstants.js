import { reactive } from 'vue'

export const SUPPORT_TYPES = {
  INTERNET_INSTALLATION: 1,
  IPTV_INSTALLATION: 2,
  INTERNET_SUPPORT: 3,
  IPTV_SUPPORT: 4,
  CHANGE_ADDRESS: 5,
  INTERNET_RENEWAL: 6,
  IPTV_RENEWAL: 7,
  UNINSTALLATION: 8,
  EQUIPMENT_SALE: 9,
}

const T = SUPPORT_TYPES

// Instalaciones: sin servicio previo, la dirección sale del cliente
export const INSTALLATION_TYPES = [T.INTERNET_INSTALLATION, T.IPTV_INSTALLATION]

// Tipos que requieren infraestructura (nodo / equipo)
export const TYPES_WITH_NODES = [
  T.INTERNET_INSTALLATION,
  T.IPTV_INSTALLATION,
  T.CHANGE_ADDRESS,
  T.INTERNET_RENEWAL,
  T.IPTV_RENEWAL,
]

// Tipos que requieren seleccionar un servicio existente del cliente
export const TYPES_WITH_SERVICE = [
  T.INTERNET_SUPPORT,
  T.IPTV_SUPPORT,
  T.CHANGE_ADDRESS,
  T.INTERNET_RENEWAL,
  T.IPTV_RENEWAL,
  T.UNINSTALLATION,
  T.EQUIPMENT_SALE,
]

export const external = reactive({
  branches: [],
  price: [],
  districts: [],
  equipments: [],
  filtered_client: [],
  municipalities: [],
  nodes: [],
  profiles: [],
  services: [],
  states: [],
  statuses: [],
  technicians: [],
  types: [],
})
