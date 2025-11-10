import { Env } from './types'
import { WebsiteMonitor } from './durable-objects/WebsiteMonitor'

/**
 * Main Worker - Orchestrates the entire system
 *
 * Flow:
 * 1. Receives messages from Cloudflare Realtime (user commands via chat)
 * 2. Interprets commands and coordinates actions
 * 3. Routes requests to appropriate Durable Objects
 * 4. Durable Objects perform autonomous monitoring with alarms
 */

export { WebsiteMonitor }

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url)

		// Handle CORS preflight
		if (request.method === 'OPTIONS') {
			return new Response(null, {
				headers: {
					'Access-Control-Allow-Origin': '*',
					'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
					'Access-Control-Allow-Headers': 'Content-Type'
				}
			})
		}

		// Realtime WebSocket connection endpoint
		if (url.pathname === '/realtime') {
			return handleRealtimeConnection(request, env)
		}

		// Agent command endpoint (from Realtime messages)
		if (url.pathname === '/agent' && request.method === 'POST') {
			return handleAgentCommand(request, env)
		}

		// Poll for alerts endpoint
		if (url.pathname === '/alerts' && request.method === 'GET') {
			return handleGetAlerts(request, env)
		}

		// Health check
		if (url.pathname === '/health') {
			return new Response(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }), {
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			})
		}

		// Serve simple info page
		return new Response(
			JSON.stringify({
				message: 'Autonomous Website Monitor & Analyst',
				endpoints: {
					realtime: '/realtime',
					agent: '/agent',
					health: '/health'
				}
			}),
			{
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			}
		)
	}
}

/**
 * Handle Realtime WebSocket connection
 */
async function handleRealtimeConnection(request: Request, env: Env): Promise<Response> {
	// This is a simplified example - actual Realtime implementation may vary
	// based on Cloudflare's Realtime API

	const upgradeHeader = request.headers.get('Upgrade')
	if (!upgradeHeader || upgradeHeader !== 'websocket') {
		return new Response('Expected Upgrade: websocket', { status: 426 })
	}

	// In production, you would handle the WebSocket upgrade here
	// For now, return a placeholder response
	return new Response('WebSocket endpoint - use Cloudflare Realtime client', {
		status: 200,
		headers: { 'Content-Type': 'text/plain' }
	})
}

/**
 * Handle Agent commands using the Agents SDK
 * This is the "brain" that interprets user commands and orchestrates actions
 */
async function handleAgentCommand(request: Request, env: Env): Promise<Response> {
	try {
		const body = (await request.json()) as {
			message: string
			sessionId: string
		}

		const { message, sessionId } = body

		console.log(`[AGENT] Received command: "${message}" from session: ${sessionId}`)

		// Interpret the command (simple pattern matching)
		const interpretation = await interpretCommand(message, env)

		if (interpretation.action === 'monitor') {
			return await startMonitoring(interpretation.url!, sessionId, env)
		} else if (interpretation.action === 'stop') {
			return await stopMonitoring(interpretation.url!, env)
		} else if (interpretation.action === 'status') {
			return await getMonitoringStatus(interpretation.url!, env)
		} else if (interpretation.action === 'help') {
			return new Response(
				JSON.stringify({
					success: true,
					message: `Available commands:
• monitor <url> - Start monitoring a website
• stop <url> - Stop monitoring
• status <url> - Check status
          
Example: "monitor example.com"`
				}),
				{
					headers: {
						'Content-Type': 'application/json',
						'Access-Control-Allow-Origin': '*'
					}
				}
			)
		} else {
			return new Response(
				JSON.stringify({
					success: false,
					error: 'Unknown command. Try "monitor <url>" or type "help"'
				}),
				{
					status: 400,
					headers: {
						'Content-Type': 'application/json',
						'Access-Control-Allow-Origin': '*'
					}
				}
			)
		}
	} catch (error) {
		console.error('[AGENT] Error:', error)
		return new Response(
			JSON.stringify({
				success: false,
				error: 'Failed to process command',
				details: (error as Error).message
			}),
			{
				status: 500,
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			}
		)
	}
}

/**
 * Interpret user command using simple pattern matching
 * In production, you could use the LLM for more sophisticated interpretation
 */
async function interpretCommand(
	message: string,
	env: Env
): Promise<{
	action: string
	url?: string
}> {
	const lowerMessage = message.toLowerCase().trim()

	// Monitor command
	const monitorMatch = lowerMessage.match(/monitor\s+(\S+)/)
	if (monitorMatch) {
		let url = monitorMatch[1]
		// Add https:// if no protocol specified
		if (!url.startsWith('http://') && !url.startsWith('https://')) {
			url = 'https://' + url
		}
		return { action: 'monitor', url }
	}

	// Stop command
	const stopMatch = lowerMessage.match(/stop\s+(\S+)/)
	if (stopMatch) {
		let url = stopMatch[1]
		if (!url.startsWith('http://') && !url.startsWith('https://')) {
			url = 'https://' + url
		}
		return { action: 'stop', url }
	}

	// Status command
	const statusMatch = lowerMessage.match(/status\s+(\S+)/)
	if (statusMatch) {
		let url = statusMatch[1]
		if (!url.startsWith('http://') && !url.startsWith('https://')) {
			url = 'https://' + url
		}
		return { action: 'status', url }
	}

	// Help command
	if (lowerMessage.includes('help')) {
		return { action: 'help' }
	}

	return { action: 'unknown' }
}

/**
 * Start monitoring a website by creating/getting its Durable Object
 */
async function startMonitoring(url: string, sessionId: string, env: Env): Promise<Response> {
	try {
		// Create a unique DO ID based on the URL hostname
		const hostname = new URL(url).hostname
		const doId = env.WEBSITE_MONITOR.idFromName(hostname)
		const stub = env.WEBSITE_MONITOR.get(doId)

		// Tell the DO to start monitoring
		const response = await stub.fetch('http://do/start', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				url,
				realtimeSessionId: sessionId,
				checkIntervalMinutes: 10
			})
		})

		const result = await response.json()

		return new Response(JSON.stringify(result), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*'
			}
		})
	} catch (error) {
		return new Response(
			JSON.stringify({
				success: false,
				error: 'Failed to start monitoring',
				details: (error as Error).message
			}),
			{
				status: 500,
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			}
		)
	}
}

/**
 * Stop monitoring a website
 */
async function stopMonitoring(url: string, env: Env): Promise<Response> {
	try {
		const hostname = new URL(url).hostname
		const doId = env.WEBSITE_MONITOR.idFromName(hostname)
		const stub = env.WEBSITE_MONITOR.get(doId)

		const response = await stub.fetch('http://do/stop', {
			method: 'POST'
		})

		const result = await response.json()

		return new Response(JSON.stringify(result), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*'
			}
		})
	} catch (error) {
		return new Response(
			JSON.stringify({
				success: false,
				error: 'Failed to stop monitoring',
				details: (error as Error).message
			}),
			{
				status: 500,
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			}
		)
	}
}

/**
 * Get monitoring status for a website
 */
async function getMonitoringStatus(url: string, env: Env): Promise<Response> {
	try {
		const hostname = new URL(url).hostname
		const doId = env.WEBSITE_MONITOR.idFromName(hostname)
		const stub = env.WEBSITE_MONITOR.get(doId)

		const response = await stub.fetch('http://do/status')
		const result = (await response.json()) as any

		// Check if monitoring is active
		if (!result.url) {
			return new Response(
				JSON.stringify({
					success: false,
					error: `No monitoring configured for ${url}. Use "monitor ${url}" to start.`
				}),
				{
					status: 404,
					headers: {
						'Content-Type': 'application/json',
						'Access-Control-Allow-Origin': '*'
					}
				}
			)
		}

		// Format a nice status message
		const statusMessage = result.isActive
			? `✅ Monitoring ${result.url}\n` +
			  `Last check: ${result.lastCheck || 'Never'}\n` +
			  `Status: ${result.lastStatus || 'N/A'}\n` +
			  `Total checks: ${result.checkCount || 0}`
			: `⏸️ Monitoring paused for ${result.url}`

		return new Response(
			JSON.stringify({
				success: true,
				message: statusMessage,
				data: result
			}),
			{
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			}
		)
	} catch (error) {
		return new Response(
			JSON.stringify({
				success: false,
				error: 'Failed to get status',
				details: (error as Error).message
			}),
			{
				status: 500,
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			}
		)
	}
}

/**
 * Get alerts from all monitored websites
 */
async function handleGetAlerts(request: Request, env: Env): Promise<Response> {
	try {
		const url = new URL(request.url)
		const websites = url.searchParams.get('websites')?.split(',') || []

		if (websites.length === 0) {
			return new Response(JSON.stringify({ alerts: [] }), {
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			})
		}

		// Fetch alerts from each DO
		const allAlerts: any[] = []

		for (const website of websites) {
			try {
				const hostname = new URL(website.startsWith('http') ? website : `https://${website}`).hostname
				const doId = env.WEBSITE_MONITOR.idFromName(hostname)
				const stub = env.WEBSITE_MONITOR.get(doId)

				const response = await stub.fetch('http://do/alerts')
				const data = (await response.json()) as any

				if (data.alerts && data.alerts.length > 0) {
					allAlerts.push(...data.alerts)
				}
			} catch (error) {
				console.error(`Error fetching alerts for ${website}:`, error)
			}
		}

		return new Response(JSON.stringify({ alerts: allAlerts }), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*'
			}
		})
	} catch (error) {
		return new Response(
			JSON.stringify({
				alerts: [],
				error: (error as Error).message
			}),
			{
				status: 500,
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*'
				}
			}
		)
	}
}
