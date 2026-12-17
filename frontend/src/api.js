export const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message); this.status = status
  }
}

export async function request(path, {token, method = 'GET', data, blob = false, signal} = {}) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (data !== undefined) headers['Content-Type'] = 'application/json'
  let response
  try {
    response = await fetch(API_BASE + path, {
      method, headers, cache: 'no-store', signal,
      ...(data === undefined ? {} : {body: JSON.stringify(data)})
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('Cannot reach the backend. Start Flask and check your connection.')
  }
  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    const unavailable = [502, 503, 504].includes(response.status) || (response.status >= 500 && !(response.headers.get('content-type') || '').includes('json'))
    throw new ApiError(result.error || (unavailable ? 'The Flask backend is unavailable.' : 'Request failed (' + response.status + ').'), unavailable ? 0 : response.status)
  }
  if (response.status === 204) return null
  if (blob) return response.blob()
  const type = response.headers.get('content-type') || ''
  if (!type.includes('json')) throw new ApiError('The backend did not return JSON. Check the Flask server address.', 0)
  return response.json()
}
