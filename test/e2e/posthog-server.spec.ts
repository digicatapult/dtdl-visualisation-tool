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

test.describe('PostHog Server-Side Events', () => {
  test.use({ baseURL: `http://localhost:${visualisationUIWiremockPort}` })

  test('should have captured events from container startup and other tests', async () => {
    // Query mock server for all events captured during the test run
    // This runs alongside other tests and checks that events have been captured
    const response = await fetch(`${POSTHOG_MOCK_URL}/test/events`)
    const events = await response.json()

    // Should have captured events from container startup and other tests
    expect(events.length).toBeGreaterThan(0)

    // Find uploadOntology events
    const uploadEvents = events.filter((e: { event: string }) => e.event === 'uploadOntology')
    expect(uploadEvents.length).toBeGreaterThan(0)
  })

  test('should capture updateOntologyView event with searchTerm', async ({ page }) => {
    // Navigate to the sample ontology
    await page.goto('http://localhost:3000/')

    // Wait for the diagram to render
    await page.waitForSelector('#mermaid-output', { timeout: 10000 })

    // Find and use the search input
    const searchInput = page.locator('input[name="searchTerm"]')
    if (await searchInput.isVisible()) {
      await searchInput.fill('Terminal')
      await searchInput.press('Enter')

      // The server SDK posts from the app container, so the browser never sees that request; poll the mock instead
      await expect
        .poll(
          async () => {
            const response = await fetch(`${POSTHOG_MOCK_URL}/test/events`)
            const events = await response.json()
            return events.some(
              (e: { event: string; properties?: { searchTerm?: string } }) =>
                e.event === 'updateOntologyView' && e.properties?.searchTerm === 'Terminal'
            )
          },
          { timeout: 15000 }
        )
        .toBe(true)
    }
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
