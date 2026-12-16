import type { Route } from './types.ts'

// Every route stays its own file, so the entry chunk carries only their addresses, not their texts. The routes are
// fetched as JSON rather than imported: a browser keeps a failed dynamic import of a module for good, so "Try again"
// after a dropped connection failed again without asking the network; a fetch that failed is simply made again.
const routeUrls = import.meta.glob<string>('./routes/*.json', { query: '?url', import: 'default', eager: true })

export async function loadRoute(cityId: string): Promise<Route> {
  const url = routeUrls[`./routes/${cityId}.json`]
  if (!url) throw new Error(`Unknown route "${cityId}"`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Route "${cityId}" did not load: ${response.status}`)
  return (await response.json()) as Route
}
