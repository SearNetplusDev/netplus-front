import { watch, nextTick } from 'vue'
import { api } from 'src/utils/api.js'
import {
  handleSubmissionError,
  resetFieldErrors,
  buildFormData,
} from 'src/utils/composables/useFormHandler.js'
import { useNotify } from 'src/utils/composables/outsideNotification.js'
import { useLoading } from 'src/utils/loader.js'
import {
  INSTALLATION_TYPES,
  TYPES_WITH_NODES,
  TYPES_WITH_SERVICE,
  external,
} from './useSupportConstants.js'
import { loaders, loadDataForEdit } from './useSupportLoaders.js'
import { createFieldsForType, clientLabel } from './useSupportFields.js'

const { showNotification } = useNotify()
const { showLoading, hideLoading } = useLoading()

// Reemplaza los campos reactivos por los del tipo indicado
const replaceFields = (fields, type) => {
  const newFields = createFieldsForType(type)
  Object.keys(fields).forEach((key) => delete fields[key])
  Object.assign(fields, newFields)
}

export const useSupportForm = (fields, uiStates, props) => {
  let isLoadingExistingData = false
  let isApplyingAddress = false

  const toggleLoading = (loading) => {
    uiStates.loading = loading
    loading ? showLoading() : setTimeout(hideLoading, 250)
  }

  // Título del dialog: "Modificar Soporte · <ticket> · <cliente>"
  const setSupportTitle = (support) => {
    const parts = [support?.ticket_number, clientLabel(support?.client)].filter(Boolean)
    uiStates.title = ['Modificar Soporte', ...parts].join(' - ')
  }

  // ---------------------------------------------------------------
  // Direcciones
  // ---------------------------------------------------------------

  // Aplica una dirección (state/municipality/district/address) a los campos.
  // La bandera evita que los watchers de ubicación limpien los valores.
  const applyAddress = async (addr) => {
    if (!addr) return
    isApplyingAddress = true

    try {
      if (addr.state_id) await loaders.loadMunicipalities(addr.state_id)
      if (addr.municipality_id) await loaders.loadDistricts(addr.municipality_id)

      await nextTick()

      const values = {
        state: addr.state_id,
        municipality: addr.municipality_id,
        district: addr.district_id,
        address: addr.address,
      }
      Object.entries(values).forEach(([key, value]) => {
        if (fields[key] && value) fields[key].data = value
      })

      // Deja que los watchers corran (y salgan por la bandera) antes de bajarla
      await nextTick()
    } finally {
      isApplyingAddress = false
    }
  }

  // Dirección del servicio (soportes sobre un servicio existente)
  const loadServiceAddress = async (serviceId) => {
    try {
      const { data } = await api.get(`/api/v1/services/${serviceId}/address`)
      await applyAddress(data.address)
    } catch (err) {
      console.error('Error loading service address:', err)
      showNotification('Error', 'Error al cargar la dirección del servicio', 'red-10')
    }
  }

  // Dirección registrada en los datos del cliente
  const loadClientAddress = async (clientId) => {
    try {
      const { data } = await api.post(`/api/v1/clients/addresses/data`, {
        clientID: clientId,
        _method: 'POST',
      })
      const addresses = data.response || []
      await applyAddress(addresses.find((a) => a.status_id) ?? addresses[0])
    } catch (err) {
      console.error('Error loading client address:', err)
      showNotification('Error', 'Error al cargar la dirección del cliente', 'red-10')
    }
  }

  // Instalación + cliente sin servicios => usar la dirección del cliente
  const fillInstallationAddress = async (clientId) => {
    if (!clientId || !INSTALLATION_TYPES.includes(fields.type?.data)) return

    try {
      if (await loaders.clientHasServices(clientId)) return
    } catch (err) {
      console.error('Error checking client services:', err)
      return
    }

    await loadClientAddress(clientId)
  }

  const loadClientBranch = async (clientId) => {
    try {
      const { data } = await api.get(`/api/v1/clients/${clientId}/branch`)
      if (data.branch && fields.branch) {
        fields.branch.data = data.branch.id
      }
    } catch (err) {
      console.error('Error cargando la sucursal: ', err)
    }
  }

  // ---------------------------------------------------------------
  // Edición / creación
  // ---------------------------------------------------------------

  const populateFields = (data) => {
    isLoadingExistingData = true

    replaceFields(fields, data.type_id)

    const simpleMappings = {
      type: data.type_id,
      client: data.client_id,
      service: data.service_id,
      branch: data.branch_id,
      technician: data.technician_id,
      state: data.state_id,
      municipality: data.municipality_id,
      district: data.district_id,
      status: data.status_id,
      address: data.address,
      description: data.description,
      solution: data.solution,
      comments: data.comments,
      price: data.price_id,
    }

    Object.entries(simpleMappings).forEach(([fieldKey, value]) => {
      if (fields[fieldKey] && value !== undefined && value !== null) {
        fields[fieldKey].data = value
      }
    })

    if (data.details) {
      const profileId = data.details.internet_profile_id || data.details.iptv_profile_id
      if (fields.profile && profileId) fields.profile.data = profileId
      if (fields.node && data.details.node_id) fields.node.data = data.details.node_id
      if (fields.equipment && data.details.equipment_id) {
        fields.equipment.data = data.details.equipment_id
      }
    }

    if (data.contract) {
      if (fields.initial_date && data.contract.contract_date) {
        fields.initial_date.data = data.contract.contract_date
      }
      if (fields.final_date && data.contract.contract_end_date) {
        fields.final_date.data = data.contract.contract_end_date
      }
    }

    // Pequeño delay para asegurar que Vue procese los cambios
    setTimeout(() => {
      isLoadingExistingData = false
    }, 100)
  }

  const presetForCreate = async ({ client, type } = {}) => {
    if (!type) return

    isLoadingExistingData = true

    replaceFields(fields, type)
    if (fields.type) fields.type.data = type

    await loaders.loadProfiles(type)
    if (TYPES_WITH_NODES.includes(type)) await loaders.loadNodes()

    if (client && fields.client) {
      external.filtered_client = [client]
      fields.client.data = client.id

      await loadClientBranch(client.id)

      if (TYPES_WITH_SERVICE.includes(type)) {
        await loaders.loadClientServices(client.id)
      }

      await fillInstallationAddress(client.id)
    }

    setTimeout(() => {
      isLoadingExistingData = false
    }, 150)
  }

  const getData = async () => {
    if (props.id <= 0) return

    toggleLoading(true)
    try {
      const { data } = await api.post('/api/v1/supports/edit', { id: props.id })

      // Cargar datos dependientes PRIMERO
      await loadDataForEdit(data.support)

      // Luego poblar los campos
      populateFields(data.support)

      if (data.support.client) {
        external.filtered_client = [data.support.client]
      }

      setSupportTitle(data.support)
    } catch (err) {
      showNotification('Error', err.response?.data?.message || 'Error al cargar datos', 'red-10')
    } finally {
      toggleLoading(false)
    }
  }

  const sendData = async () => {
    toggleLoading(true)
    try {
      resetFieldErrors(fields)
      const isUpdate = props.id > 0
      const params = buildFormData(fields, { _method: isUpdate ? 'PUT' : 'POST' })
      const { data } = await api.post(`/api/v1/supports/${isUpdate ? props.id : ''}`, params)

      if (data.saved) {
        // El cliente de la respuesta mantiene visible el label del select
        if (data.support?.client) external.filtered_client = [data.support.client]

        setSupportTitle(data.support)
        showNotification('Exito', 'Registro almacenado correctamente', 'blue-grey-10')
      } else {
        showNotification('Error', 'Verifica la información ingresada', 'teal-10')
      }
    } catch (err) {
      handleSubmissionError(err, fields)
      showNotification('Error', err.response?.data?.message || 'Error al guardar', 'red-10')
    } finally {
      toggleLoading(false)
    }
  }

  // Búsqueda de clientes. Siempre conserva el cliente ya seleccionado en la
  // lista; si no, el select pierde la opción y el label desaparece.
  const selectClient = (val, update) => {
    const selected = external.filtered_client.find((c) => c.id === fields.client?.data)

    if (!val || val.length < 4) {
      update(() => {
        external.filtered_client = selected ? [selected] : []
      })
      return
    }

    update(async () => {
      try {
        const { data } = await api.post('/api/v1/clients/search/', { client: val })
        const results = data.clients || []
        const keepSelected = selected && !results.some((c) => c.id === selected.id)
        external.filtered_client = keepSelected ? [selected, ...results] : results
      } catch (err) {
        showNotification('Error', err.response?.data?.message || 'Error inesperado', 'red-10')
      }
    })
  }

  // ---------------------------------------------------------------
  // Watchers
  // ---------------------------------------------------------------

  const setupWatchers = () => {
    const isBusy = () => isLoadingExistingData || isApplyingAddress

    // Tipo de soporte
    watch(
      () => fields.type?.data,
      async (newType, oldType) => {
        if (newType === oldType || isLoadingExistingData) return

        // Guardar valores actuales antes de recrear campos
        const currentValues = {}
        Object.keys(fields).forEach((key) => {
          currentValues[key] = fields[key]?.data
        })

        replaceFields(fields, newType)

        // Restaurar valores donde sea posible
        Object.keys(currentValues).forEach((key) => {
          if (fields[key] && currentValues[key] !== undefined) {
            fields[key].data = currentValues[key]
          }
        })

        external.profiles = []
        external.nodes = []
        external.equipments = []
        external.services = []

        await loaders.loadProfiles(newType)
        if (TYPES_WITH_NODES.includes(newType)) await loaders.loadNodes()

        const clientId = fields.client?.data
        if (clientId) {
          if (TYPES_WITH_SERVICE.includes(newType)) await loaders.loadClientServices(clientId)
          await fillInstallationAddress(clientId)
        }
      },
    )

    // Helper para watchers de selects dependientes
    const createWatcher = (fieldName, loadFn, clearFields = []) => {
      watch(
        () => fields[fieldName]?.data,
        async (newVal, oldVal) => {
          if (newVal === oldVal || isBusy()) return
          if (newVal) await loadFn(newVal)
          clearFields.forEach((field) => fields[field] && (fields[field].data = null))
        },
      )
    }

    createWatcher('node', loaders.loadEquipments, ['equipment'])
    createWatcher('state', loaders.loadMunicipalities, ['municipality', 'district'])
    createWatcher('municipality', loaders.loadDistricts, ['district'])

    // Cliente
    watch(
      () => fields.client?.data,
      async (newClient, oldClient) => {
        if (newClient === oldClient || isBusy()) return

        if (newClient) {
          await loadClientBranch(newClient)

          if (TYPES_WITH_SERVICE.includes(fields.type?.data)) {
            await loaders.loadClientServices(newClient)
          }

          await fillInstallationAddress(newClient)
        } else {
          external.services = []
        }

        if (fields.service) fields.service.data = null
      },
    )

    // Servicio: dirección automática
    watch(
      () => fields.service?.data,
      async (newService, oldService) => {
        if (newService === oldService || isBusy()) return

        if (newService && TYPES_WITH_SERVICE.includes(fields.type?.data)) {
          await loadServiceAddress(newService)
        }
      },
    )
  }

  return {
    getData,
    sendData,
    selectClient,
    setupWatchers,
    toggleLoading,
    populateFields,
    presetForCreate,
    loadServiceAddress,
    loadClientAddress,
    loadClientBranch,
  }
}
