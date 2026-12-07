import { computed } from 'vue'
import { fieldOrder, textOrder } from './useSupportFields.js'

export const useSupportUtils = (fields) => {
  const regularFields = computed(() =>
    fieldOrder
      .map((name) => [name, fields[name]])
      .filter(([, field]) => field && !field.type.includes('textarea')),
  )

  const textAreaFields = computed(() =>
    textOrder
      .map((name) => [name, fields[name]])
      .filter(([, field]) => field && field.type.includes('textarea')),
  )

  return { regularFields, textAreaFields }
}
