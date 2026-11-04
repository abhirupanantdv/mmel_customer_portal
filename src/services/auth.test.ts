// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiUrl, authApi, methodUrl } from './auth'

function jsonResponse(message: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify({ message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  }))
}

afterEach(() => {
  delete window.__MMEL_PORTAL_CONFIG__
  vi.restoreAllMocks()
})

describe('dynamic Frappe API client', () => {
  it('uses a runtime API origin and normalises method paths', () => {
    window.__MMEL_PORTAL_CONFIG__ = { apiBaseUrl: 'https://erp.example.test/' }
    expect(apiUrl(methodUrl('moneygram.moneygram.api.customer_portal_auth.me')))
      .toBe('https://erp.example.test/api/method/moneygram.moneygram.api.customer_portal_auth.me')
  })

  it('logs in, resolves the linked customer and obtains a CSRF token', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() => jsonResponse('Logged In'))
      .mockImplementationOnce(() => jsonResponse({ user: 'member@example.com', customer_id: 'CUST-1', full_name: 'Member', email: 'member@example.com' }))
      .mockImplementationOnce(() => jsonResponse({ csrf_token: 'csrf-1' }))

    const customer = await authApi.signIn(' MEMBER@EXAMPLE.COM ', 'secret')

    expect(customer.customer_id).toBe('CUST-1')
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/method/login')
    expect(fetchMock.mock.calls[1][0]).toBe('/api/method/moneygram.moneygram.api.customer_portal_auth.me')
    expect(fetchMock.mock.calls[2][0]).toBe('/api/method/moneygram.moneygram.api.allow_login.get_csrf_token')
  })

  it('logs out a Frappe user when no customer profile is linked', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() => jsonResponse('Logged In'))
      .mockImplementationOnce(() => jsonResponse('No customer profile is linked to this account.', 403))
      .mockImplementationOnce(() => jsonResponse('Logged Out'))

    await expect(authApi.signIn('operator@example.com', 'secret')).rejects.toThrow('No customer profile is linked')
    expect(fetchMock.mock.calls[2][0]).toBe('/api/method/logout')
  })
})
