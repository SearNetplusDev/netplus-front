import { getSupportData } from 'src/utils/composables/getData.js'
import { useNotify } from 'src/utils/composables/outsideNotification.js'
import {
  SUPPORT_TYPES,
  TYPES_WITH_NODES,
  TYPES_WITH_SERVICE,
  external,
} from './useSupportConstants.js'

const { showNotification } = useNotify()

const fetchList = (endpoint) => getSupportData(`/api/v1/general/${endpoint}`)

// Carga genérica: guarda el resultado en external[target]
const loadData = async (endpoint, target) => {
  try {
    external[target] = await fetchList(endpoint)
  } catch (err) {
    console.error(`Error loading ${target}:`, err)
    showNotification('Error', `Error al cargar ${target}.`, 'red-10')
  }
}

const PROFILE_KIND = {
  [SUPPORT_TYPES.INTERNET_INSTALLATION]: 'internet',
  [SUPPORT_TYPES.INTERNET_RENEWAL]: 'internet',
  [SUPPORT_TYPES.IPTV_INSTALLATION]: 'iptv',
  [SUPPORT_TYPES.IPTV_RENEWAL]: 'iptv',
}

export const loaders = {
  loadStates: () => loadData('states', 'states'),
  loadMunicipalities: (state) =>
    state
      ? loadData(`state/${state}/municipalities`, 'municipalities')
      : (external.municipalities = []),
  loadDistricts: (municipality) =>
    municipality
      ? loadData(`municipality/${municipality}/districts`, 'districts')
      : (external.districts = []),
  loadNodes: () => loadData('infrastructure/nodes', 'nodes'),
  loadEquipments: (nodeId) =>
    nodeId
      ? loadData(`infrastructure/node/${nodeId}/equipment`, 'equipments')
      : (external.equipments = []),
  loadClientServices: (clientId) =>
    clientId ? loadData(`../services/client/${clientId}`, 'services') : (external.services = []),
  loadProfiles: async (supportType) => {
    const kind = PROFILE_KIND[supportType]
    if (kind) await loadData(`profiles/select/${kind}`, 'profiles')
  },
  loadPrice: async () => {
    external.price = await getSupportData('/api/v1/supports/prices/catalog')
  },

  // Consulta (sin tocar external) si el cliente ya tiene servicios
  clientHasServices: async (clientId) => {
    const services = await fetchList(`../services/client/${clientId}`)
    return Array.isArray(services) && services.length > 0
  },
}

export const loadInitialData = async () => {
  const [branches, statuses, technicians, types] = await Promise.all([
    getSupportData('/api/v1/general/branches'),
    getSupportData('/api/v1/general/supports/status'),
    getSupportData('/api/v1/general/management/users/technicians'),
    getSupportData('/api/v1/general/supports/types'),
    loaders.loadStates(),
    loaders.loadPrice(),
  ])

  Object.assign(external, { branches, statuses, technicians, types })
}

export const loadDataForEdit = async (data) => {
  const promises = []

  if (data.type_id) {
    promises.push(loaders.loadProfiles(data.type_id))

    if (TYPES_WITH_NODES.includes(data.type_id)) {
      promises.push(loaders.loadNodes())
      if (data.details?.node_id) {
        promises.push(loaders.loadEquipments(data.details.node_id))
      }
    }
  }

  if (data.client_id && TYPES_WITH_SERVICE.includes(data.type_id)) {
    promises.push(loaders.loadClientServices(data.client_id))
  }

  if (data.state_id) {
    promises.push(loaders.loadMunicipalities(data.state_id))
    if (data.municipality_id) {
      promises.push(loaders.loadDistricts(data.municipality_id))
    }
  }

  await Promise.all(promises)
}
