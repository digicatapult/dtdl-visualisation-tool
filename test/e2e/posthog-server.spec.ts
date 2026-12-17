/**
 * E2E Tests for Server-Side PostHog Events
 *
 * These tests verify that server-side PostHog events are properly sent
 * by triggering actions and checking the mock server's captured events.
 *
 * NOTE: These tests run in chromium only and verify server-side tracking
 * via the mock PostHog server.
 */

import { expect, test } from '@playwright/test'
import { POSTHOG_MOCK_PORT } from '../constants.js'
import { visualisationUIWiremockPort } from '../globalSetup.js'

const POSTHOG_MOCK_URL = `http://localhost:${POSTHOG_MOCK_PORT}`
const EVENT_TIMEOUT_MS = 15000

test.describe('PostHog Server-Side Events', () => {
  test.use({ baseURL: `http://localhost:${visualisationUIWiremockPort}` })

  test('should capture updateOntologyView event with searchTerm', async ({ page }) => {
    // Navigate to the sample ontology; the root redirects to /ontology/{id}/view
    await page.goto('./')
    await page.waitForURL(/\/ontology\/[^/]+\/view/)
    const ontologyId = new URL(page.url()).pathname.split('/')[2]

    await page.waitForSelector('#mermaid-output', { timeout: 10000 })

    const searchInput = page.locator('#search')
    await expect(searchInput).toBeVisible()
    await searchInput.fill('Terminal')
    await searchInput.press('Enter')

    // The server SDK posts from the app container, so the browser never sees that request; poll the mock instead
    await expect
      .poll(
        async () => {
          const response = await fetch(`${POSTHOG_MOCK_URL}/test/events`)
          const events = await response.json()
          return events.some(
            (e: { event: string; properties?: { ontologyId?: string; searchTerm?: string } }) =>
              e.event === 'updateOntologyView' &&
              e.properties?.ontologyId === ontologyId &&
              e.properties?.searchTerm === 'Terminal'
          )
        },
        { timeout: EVENT_TIMEOUT_MS }
      )
      .toBe(true)
  })

  test('should have captured identify events', async () => {
    // Query mock server
    const response = await fetch(`${POSTHOG_MOCK_URL}/test/events`)
    const events = await response.json()

    // Should have $identify events from user authentication
    const identifyEvents = events.filter((e: { event: string }) => e.event === '$identify')
    expect(identifyEvents.length).toBeGreaterThan(0)
  })
})
