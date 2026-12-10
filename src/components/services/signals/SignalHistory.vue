<script setup>
import { useQuasar } from 'quasar'
import { reactive, onMounted, computed, ref, watch } from 'vue'
import { api } from 'src/utils/api.js'
import { useLoading } from 'src/utils/loader.js'
import { useNotifications } from 'src/utils/notification.js'
import { useDateFormatter } from 'src/utils/composables/useDateFormatter.js'

const props = defineProps({
  service: { type: Number, required: true },
})
const $q = useQuasar()
const { showLoading, hideLoading } = useLoading()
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
const getHistory = async () => {
  const uri = '/api/v1/services/supports/history'
  try {
    ui_data.loading = true
    showLoading()

    const { data } = await api.post(uri, { service_id: props.service, _method: 'POST' })
    if (data.supports) {
      ui_data.data = data.supports
    }
  } catch (err) {
    showNotification(
      'Error',
      err.response?.data?.message ?? err.message ?? 'Error inesperado',
      'red-10',
    )
  } finally {
    setTimeout(() => {
      hideLoading()
      ui_data.loading = false
    }, 150)
  }
}
const cardContainer = computed(() =>
  $q.screen.gt.xs ? 'grid-masonry grid-masonry--' + ($q.screen.gt.sm ? '3' : '2') : null,
)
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

watch(
  () => $q.screen.name,
  () => {
    pagination.value.rowsPerPage = getItemsPerPage()
  },
)

onMounted(async () => {
  await getHistory()
})
</script>

<template>
  <!--  <div>-->
  <!--    {{ ui_data.data }}-->
  <!--  </div>-->

  <div>
    <q-table
      grid
      flat
      bordered
      :card-container-class="cardContainer"
      :rows="ui_data.data"
      :columns="columns"
      row-key="name"
      hide-header
      v-model:pagination="pagination"
      :rows-per-page-options="rowsPerPageOptions"
    >
      <template #item="props">
        <div class="q-pa-xs col-xs-12 col-sm-6 col-md-4">
          <q-card flat bordered>
            <q-card-section class="text-left" style="line-height: 0.5em">
              <p>
                Ticket: <span class="text-subtitle2">{{ props.row.ticket_number }}</span>
              </p>

              <p>
                <q-badge
                  class="q-pa-xs text-weight-bold"
                  :label="props.row.type?.name"
                  :style="{ backgroundColor: props.row.type?.badge_color, color: '#fff' }"
                />
              </p>

              <p>
                Fecha solución:
                <span class="text-caption text-italic">
                  {{ formatLongDate(props.row.closed_at) }}
                </span>
              </p>
            </q-card-section>

            <q-separator />

            <q-card-section class="flex flex-center">
              <span class="text-h4">{{ props.row.signal ?? 'N/A' }}</span>
            </q-card-section>
          </q-card>
        </div>
      </template>
    </q-table>
  </div>
</template>

<style scoped lang="sass">
.grid-masonry
  flex-direction: column
  height: 700px

  &--2
    > div
      &:nth-child(2n+1)
        order: 1

      &:nth-child(2n)
        order: 2

    &:before
      content: ''
      flex: 1 0 100% !important
      width: 0 !important
      order: 1

  &--3
    > div
      &:nth-child(3n+1)
        order: 1

      &:nth-child(3n+2)
        order: 2

      &:nth-child(3n)
        order: 3

    &:before,
    &:after
      content: ''
      flex: 1 0 100% !important
      width: 0 !important
      order: 2
</style>
