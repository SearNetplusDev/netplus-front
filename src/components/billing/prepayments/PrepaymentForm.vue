<script setup>
import { reactive, onMounted } from 'vue'
import { api } from 'src/utils/api.js'
import { getSupportData } from 'src/utils/composables/getData.js'
import { useNotifications } from 'src/utils/notification.js'
import { useLoading } from 'src/utils/loader.js'
import { useFields } from 'src/utils/composables/useFields.js'
import {
  resetFieldErrors,
  handleSubmissionError,
  buildFormData,
} from 'src/utils/composables/useFormHandler.js'
import { useDateFormatter } from 'src/utils/composables/useDateFormatter.js'
import { useFieldFilters } from 'src/utils/composables/operations/useFieldFilters.js'

/**
 * CONSTANTES
 */
const MONEY_INPUT_FIELDS = ['amount']
const uri = 'api/v1/billing/prepayments/'

const { showLoading, hideLoading } = useLoading()
const { showNotification } = useNotifications()
const { createField, createToggle, validationRules } = useFields()
const { formatLongDate } = useDateFormatter()
const props = defineProps({
  prepayment: { type: Number, required: true },
  client: { type: Number, required: true },
  visible: { type: Boolean, required: true },
})
const emit = defineEmits(['hide'])
const states = reactive({
  isVisible: props.visible,
  loading: false,
  title: 'Registrar abono',
})

/**
 * HELPERS DE DINERO
 */
const formatMoney = (val) => {
  if (val === null || val === undefined || val === '') return val
  const num = Number(String(val).replace(/[,\s$]/g, ''))
  return Number.isFinite(num) && num >= 0 ? num.toFixed(2) : val
}

/**
 * CAMPOS
 */
const amountRules = [
  validationRules.text_required,
  (val) => /^\d{1,4}(\.\d{1,2})?$/.test(String(val ?? '').trim()) || 'Formato inválido',
]
const fields = reactive({
  amount: createField('Cantidad a abonar', 'text', amountRules),
  payment_method: createField(
    'Método de pago',
    'select',
    [validationRules.select_required],
    false,
    '',
    {
      options: [],
    },
  ),
  comments: createField('Observaciones', 'textarea', []),
  status: createToggle('Estado'),
})
const { normalFields, textAreaFields } = useFieldFilters(fields)

const onFieldBlur = (key) => {
  if (MONEY_INPUT_FIELDS.includes(key)) {
    fields[key].data = formatMoney(fields[key].data)
  }
}

/**
 * DATOS
 */
const loadSelectsData = async () => {
  try {
    const methods = await getSupportData('/api/v1/general/billing/payment-methods')
    fields.payment_method.options = methods.map((itm) => ({ label: itm.name, value: itm.id }))
  } catch (err) {
    showNotification(
      'Error',
      err.response?.data?.message ?? err.message ?? 'Error inesperado',
      'red-10',
    )
  }
}
const getData = async () => {
  try {
    const { data } = await api.post(`${uri}data`, {
      prepayment: props.prepayment,
      _method: 'POST',
    })

    if (data.prepayment) {
      let item = data.prepayment
      fields.amount.data = formatMoney(item.amount)
      fields.payment_method.data = item.payment_method_id
      fields.comments.data = item.comments
      fields.status.data = item.status_id
      states.title = `Editar datos del abono registrado el ${formatLongDate(item.payment_date)}`
    }
  } catch (err) {
    showNotification(
      'Error',
      err.response?.data?.message ?? err.message ?? 'Error inesperado',
      'red-10',
    )
  }
}
const getInitialData = async () => {
  states.loading = true
  showLoading()
  try {
    await loadSelectsData()
    if (props.prepayment > 0) {
      await getData()
    }
  } finally {
    setTimeout(() => {
      states.loading = false
      hideLoading()
    }, 150)
  }
}
const sendData = async () => {
  states.loading = true
  showLoading()
  resetFieldErrors(fields)
  fields.amount.data = formatMoney(fields.amount.data)
  let request = props.prepayment > 0 ? `${uri}${props.prepayment}` : uri
  let method = props.prepayment > 0 ? 'PUT' : 'POST'
  let params = buildFormData(fields, { _method: method, client: props.client })

  try {
    const { data } = await api.post(request, params)
    if (data.saved) {
      showNotification('Éxito', 'Abono registrado correctamente', 'blue-grey-10')
      emit('hide')
    } else {
      showNotification('Error', 'Algo ha salido mal.', 'red-10')
    }
  } catch (err) {
    handleSubmissionError(err, fields)
    showNotification(
      'Error',
      err.response?.data?.message ?? err.message ?? 'Error inesperado',
      'red-10',
    )
  } finally {
    setTimeout(() => {
      states.loading = false
      hideLoading()
    }, 150)
  }
}
onMounted(getInitialData)
</script>

<template>
  <q-dialog
    v-model="states.isVisible"
    persistent
    transition-show="slide-up"
    transition-hide="slide-down"
    backdrop-filter="blur(4px) saturate(150%)"
    @hide="emit('hide')"
  >
    <q-card
      dark
      flat
      class="custom-cards"
      style="width: 50vw !important; max-width: 50vw !important"
    >
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6 text-white">{{ states.title }}</div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <q-form greedy @submit="sendData">
          <div class="row content-start items-start q-pa-sm fit">
            <div
              class="col-xs-12 col-sm-12 col-md-4 col-lg-4 q-pa-sm"
              v-for="(field, index) in normalFields"
              :key="index"
            >
              <template v-if="field.type === 'text'">
                <q-input
                  v-model="field.data"
                  dark
                  dense
                  outlined
                  clearable
                  lazy-rules
                  v-if="!states.loading"
                  :label="field.label"
                  :rules="field.rules"
                  :error="field.error"
                  :error-message="field['error-message']"
                  :disable="field.disabled"
                  :mask="field.mask"
                  @blur="onFieldBlur(index)"
                />
              </template>

              <template v-if="field.type === 'select'">
                <q-select
                  v-model="field.data"
                  dark
                  dense
                  outlined
                  clearable
                  color="white"
                  emit-value
                  map-options
                  transition-show="flip-up"
                  transition-hide="flip-down"
                  lazy-rules
                  v-if="!states.loading"
                  :label="field.label"
                  :rules="field.rules"
                  :error="field.error"
                  :error-message="field['error-message']"
                  :options="field.options"
                />
              </template>

              <template v-if="field.type === 'toggle'">
                <q-toggle
                  v-model="field.data"
                  :label="field.label"
                  checked-icon="check"
                  unchecked-icon="clear"
                  size="lg"
                  color="primary"
                  v-if="!states.loading"
                  :error="field.error"
                  :error-message="field['error-message']"
                />
              </template>

              <q-skeleton
                v-if="states.loading"
                class="q-my-xs"
                dark
                animation="fade"
                type="QInput"
              />
            </div>
          </div>

          <div class="row content-start items-start q-pa-sm fit">
            <div
              class="col-xs-12 col-sm-12 col-md-12 col-lg-12 q-pa-sm"
              v-for="(field, index) in textAreaFields"
              :key="index"
            >
              <template v-if="field.type === 'textarea'">
                <q-input
                  v-model="field.data"
                  type="textarea"
                  dark
                  dense
                  outlined
                  clearable
                  rows="4"
                  color="white"
                  v-if="!states.loading"
                  :label="field.label"
                  :rules="field.rules"
                  :error="field.error"
                  :error-message="field['error-message']"
                  :disable="field.disabled || states.loading"
                />
              </template>

              <q-skeleton
                v-if="states.loading"
                class="q-my-xs"
                dark
                animation="fade"
                type="QInput"
              />
            </div>
          </div>
          <div class="row content-end justify-end">
            <q-btn flat label="Cancelar" v-close-popup />
            <q-btn flat label="Ingresar Abono" type="submit" />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<style scoped></style>
