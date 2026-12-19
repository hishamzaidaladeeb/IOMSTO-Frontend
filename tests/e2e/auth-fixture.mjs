export async function installMockAuthSession(page) {
  await page.addInitScript(() => {
    sessionStorage.setItem('iomsto-auth-session', JSON.stringify({
      accessToken: 'mock-e2e-access-token',
      tokenType: 'Bearer',
      expiresAt: '2099-01-01T00:00:00.000Z',
      mustChangePassword: false,
    }))
  })
}
