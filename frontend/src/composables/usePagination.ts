import { ref, reactive } from 'vue'

export function usePagination(defaultLimit = 20) {
  const page = ref(1)
  const limit = ref(defaultLimit)
  const total = ref(0)
  const search = ref('')

  const params = reactive({
    get page() { return page.value },
    get limit() { return limit.value },
    get search() { return search.value || undefined },
  })

  function setPage(p: number) {
    page.value = p
  }

  function setTotal(t: number) {
    total.value = t
  }

  function reset() {
    page.value = 1
    search.value = ''
  }

  const totalPages = () => Math.ceil(total.value / limit.value)
  const hasNext = () => page.value < totalPages()
  const hasPrev = () => page.value > 1

  return { page, limit, total, search, params, setPage, setTotal, reset, totalPages, hasNext, hasPrev }
}
