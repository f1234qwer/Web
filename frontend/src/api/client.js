export async function api(path, options = {}) {
  const { body, headers: inputHeaders, ...init } = options
  const headers = new Headers(inputHeaders)
  headers.set('Accept', 'application/json')
  const isJson = body != null && !(body instanceof FormData)
  if (isJson) headers.set('Content-Type', 'application/json')

  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers,
    body: isJson ? JSON.stringify(body) : body,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data == null) {
    const error = new Error(data?.error?.message || '서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.')
    error.status = response.status
    error.code = data?.error?.code
    throw error
  }
  return data
}
