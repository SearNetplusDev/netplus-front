<script setup>
import { useQuasar } from 'quasar'
import { reactive, computed, ref, watch } from 'vue'
import { api } from 'src/utils/api.js'
import { useNotifications } from 'src/utils/notification.js'
import { useDateFormatter } from 'src/utils/composables/useDateFormatter.js'

const props = defineProps({
  service: { type: Number, required: true },
  // 'inalambrico' | 'fibra'
  technology: { type: String, default: 'inalambrico' },
})

const $q = useQuasar()
const { showNotification } = useNotifications()
const { formatLongDate } = useDateFormatter()

const ui_data = reactive({
  loading: false,
  data: [],
})

const columns = [
  { name: 'type', label: 'Tipo soporte' },
  { name: 'date', label: 'Fecha solución' },
]

// Umbrales en dBm. Ajustarlos según los equipos instalados.
const SIGNAL_LEVELS = {
  inalambrico: (v) => {
    if (v >= -65) return { label: 'Buena', color: 'positive' }
    if (v >= -75) return { label: 'Regular', color: 'warning' }
    return { label: 'Débil', color: 'negative' }
  },
  fibra: (v) => {
    if (v > -8) return { label: 'Saturada', color: 'negative' }
    if (v >= -25) return { label: 'Buena', color: 'positive' }
    if (v >= -27) return { label: 'Al límite', color: 'warning' }
    return { label: 'Crítica', color: 'negative' }
  },
}

const getSignal = (raw) => {
  if (raw === null || raw === undefined || raw === '') {
    return { value: 'N/A', unit: '', label: 'Sin medición', color: 'grey' }
  }

  // Acepta un valor ("-65") o varios separados por "/" ("-65/-69")
  const values = String(raw)
    .replace(/dbm/gi, '')
    .split('/')
    .map((v) => v.trim())

  // Cualquier otro texto se muestra tal cual, sin etiqueta de estado
  if (!values.every((v) => /^-?\d+(\.\d+)?$/.test(v))) {
    return { value: raw, unit: '', label: null, color: 'grey' }
  }

  const classify = SIGNAL_LEVELS[props.technology] ?? SIGNAL_LEVELS.inalambrico

  // Con varios valores, el estado lo define el más bajo
  return { value: values.join(' / '), unit: 'dBm', ...classify(Math.min(...values.map(Number))) }
}

const rows = computed(() =>
  ui_data.data.map((support) => ({ ...support, signalInfo: getSignal(support.signal) })),
)

const getHistory = async () => {
  const uri = '/api/v1/services/supports/history'
  try {
    ui_data.loading = true
    ui_data.data = []

    const { data } = await api.post(uri, { service_id: props.service, _method: 'POST' })
    ui_data.data = data.supports ?? []
  } catch (err) {
    showNotification(
      'Error',
      err.response?.data?.message ?? err.message ?? 'Error inesperado',
      'red-10',
    )
  } finally {
    ui_data.loading = false
  }
}

const getItemsPerPage = () => {
  if ($q.screen.lt.sm) return 3
  if ($q.screen.lt.md) return 6

  return 9
}

const pagination = ref({
  page: 1,
  rowsPerPage: getItemsPerPage(),
})

const rowsPerPageOptions = computed(() =>
  $q.screen.gt.xs ? ($q.screen.gt.sm ? [3, 6, 9] : [3, 6]) : [3],
)

const hideBottom = computed(
  () => rows.value.length > 0 && rows.value.length <= pagination.value.rowsPerPage,
)

watch(
  () => $q.screen.name,
  () => {
    pagination.value.rowsPerPage = getItemsPerPage()
  },
)

watch(
  () => props.service,
  () => {
    pagination.value.page = 1
    getHistory()
  },
  { immediate: true },
)
</script>

<template>
  <div>
    <!-- Carga -->
    <div v-if="ui_data.loading" class="row">
      <div v-for="n in 3" :key="n" class="col-12 col-sm-6 col-md-4 q-pa-xs">
        <q-card flat bordered>
          <q-card-section>
            <q-skeleton type="text" width="45%" />
            <q-skeleton type="QBadge" width="35%" />
          </q-card-section>
          <q-card-section class="column items-center">
            <q-skeleton type="text" width="50%" height="48px" />
            <q-skeleton type="text" width="30%" />
          </q-card-section>
        </q-card>
      </div>
    </div>

    <q-table
      v-else
      grid
      flat
      :rows="rows"
      :columns="columns"
      row-key="ticket_number"
      hide-header
      :hide-bottom="hideBottom"
      v-model:pagination="pagination"
      :rows-per-page-options="rowsPerPageOptions"
      rows-per-page-label="Registros por página"
    >
      <template #item="scope">
        <div class="col-12 col-sm-6 col-md-4 q-pa-xs">
          <q-card
            flat
            bordered
            class="signal-card full-height"
            :class="`signal-card--${scope.row.signalInfo.color}`"
          >
            <q-card-section class="row items-center justify-between no-wrap q-gutter-x-sm">
              <div class="text-subtitle2 ellipsis">Ticket {{ scope.row.ticket_number }}</div>
              <q-badge
                v-if="scope.row.type"
                class="q-px-sm q-py-xs text-weight-bold"
                :label="scope.row.type.name"
                :style="{ backgroundColor: scope.row.type.badge_color, color: '#fff' }"
              />
            </q-card-section>

            <q-card-section class="text-center q-py-sm">
              <div>
                <span class="text-h3 text-weight-medium">{{ scope.row.signalInfo.value }}</span>
                <span class="text-subtitle1 text-grey q-ml-xs">
                  {{ scope.row.signalInfo.unit }}
                </span>
              </div>
              <q-chip
                v-if="scope.row.signalInfo.label"
                dense
                outline
                icon="signal_cellular_alt"
                :color="scope.row.signalInfo.color"
                :label="scope.row.signalInfo.label"
              />
            </q-card-section>

            <q-separator />

            <q-card-section class="q-py-sm text-caption text-grey">
              <div class="row items-center no-wrap">
                <q-icon name="engineering" size="16px" class="q-mr-xs" />
                <span class="ellipsis">
                  {{ scope.row.technician?.user?.name ?? 'Sin técnico asignado' }}
                </span>
              </div>
              <div class="row items-center no-wrap q-mt-xs">
                <q-icon name="event" size="16px" class="q-mr-xs" />
                <span>
                  {{
                    scope.row.closed_at
                      ? formatLongDate(scope.row.closed_at)
                      : 'Sin fecha de solución'
                  }}
                </span>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </template>

      <template #no-data>
        <div class="full-width column flex-center q-pa-xl text-grey">
          <q-icon name="history" size="48px" />
          <div class="q-mt-sm">Este servicio no tiene historial de señal</div>
        </div>
      </template>
    </q-table>
  </div>
</template>

<style scoped lang="sass">
.signal-card
  border-top-width: 4px

  &--positive
    border-top-color: var(--q-positive)

  &--warning
    border-top-color: var(--q-warning)

  &--negative
    border-top-color: var(--q-negative)
</style>
