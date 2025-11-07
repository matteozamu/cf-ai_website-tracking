import { Env } from '../types'

/**
 * WebsiteMonitor Durable Object
 *
 * Manages persistent state and autonomous monitoring for a single website.
 * Each website gets its own DO instance with:
 * - URL to monitor
 * - Previous content hash
 * - Monitoring schedule (via alarms)
 */
export class WebsiteMonitor {
	private state: DurableObjectState
	private env: Env
	private realtimeSessionId?: string

	constructor(state: DurableObjectState, env: Env) {
		this.state = state
		this.env = env
	}

	/**
	 * Fetch handler - receives commands from the Agent SDK
	 */
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url)

		if (url.pathname === '/start') {
			return this.handleStartMonitoring(request)
		} else if (url.pathname === '/stop') {
			return this.handleStopMonitoring()
		} else if (url.pathname === '/status') {
			return this.handleGetStatus()
		} else if (url.pathname === '/alerts') {
			return this.handleGetAlerts()
		}

		return new Response('Not Found', { status: 404 })
	}

	/**
	 * Start monitoring a website
	 */
	private async handleStartMonitoring(request: Request): Promise<Response> {
		try {
			const body = (await request.json()) as {
				url: string
				realtimeSessionId: string
				checkIntervalMinutes?: number
			}

			const { url: websiteUrl, realtimeSessionId, checkIntervalMinutes = 10 } = body

			// Validate URL
			if (!websiteUrl) {
				return new Response(JSON.stringify({ error: 'URL is required' }), {
					status: 400,
					headers: { 'Content-Type': 'application/json' }
				})
			}

			// Store monitoring configuration
			await this.state.storage.put('url', websiteUrl)
			await this.state.storage.put('realtimeSessionId', realtimeSessionId)
			await this.state.storage.put('checkIntervalMinutes', checkIntervalMinutes)
			await this.state.storage.put('isActive', true)

			this.realtimeSessionId = realtimeSessionId

			// Schedule first check immediately
			await this.state.storage.setAlarm(Date.now() + 5000) // 5 seconds from now

			console.log(`Started monitoring ${websiteUrl} with ${checkIntervalMinutes}min interval`)

			return new Response(
				JSON.stringify({
					success: true,
					message: `Monitoring started for ${websiteUrl}`,
					checkIntervalMinutes
				}),
				{
					headers: { 'Content-Type': 'application/json' }
				}
			)
		} catch (error) {
			return new Response(
				JSON.stringify({
					error: 'Failed to start monitoring',
					details: (error as Error).message
				}),
				{
					status: 500,
					headers: { 'Content-Type': 'application/json' }
				}
			)
		}
	}

	/**
	 * Stop monitoring
	 */
	private async handleStopMonitoring(): Promise<Response> {
		await this.state.storage.put('isActive', false)
		await this.state.storage.deleteAlarm()

		const url = await this.state.storage.get<string>('url')

		return new Response(
			JSON.stringify({
				success: true,
				message: `Monitoring stopped for ${url}`
			}),
			{
				headers: { 'Content-Type': 'application/json' }
			}
		)
	}

	/**
	 * Get monitoring status
	 */
	private async handleGetStatus(): Promise<Response> {
		const url = await this.state.storage.get<string>('url')
		const isActive = await this.state.storage.get<boolean>('isActive')
		const lastCheck = await this.state.storage.get<number>('lastCheckTime')
		const lastStatus = await this.state.storage.get<number>('lastStatus')
		const checkCount = (await this.state.storage.get<number>('checkCount')) || 0

		return new Response(
			JSON.stringify({
				url,
				isActive,
				lastCheck: lastCheck ? new Date(lastCheck).toISOString() : null,
				lastStatus,
				checkCount
			}),
			{
				headers: { 'Content-Type': 'application/json' }
			}
		)
	}

	/**
	 * Get recent alerts (for local dev polling)
	 */
	private async handleGetAlerts(): Promise<Response> {
		const alerts = (await this.state.storage.get<any[]>('recentAlerts')) || []
		// Clear alerts after fetching
		await this.state.storage.put('recentAlerts', [])

		return new Response(JSON.stringify({ alerts }), {
			headers: { 'Content-Type': 'application/json' }
		})
	}

	/**
	 * Alarm handler - executes autonomous website check
	 * This is the "brain" of the autonomous monitoring
	 */
	async alarm(): Promise<void> {
		try {
			const isActive = await this.state.storage.get<boolean>('isActive')

			if (!isActive) {
				console.log('Monitoring is inactive, skipping check')
				return
			}

			const url = await this.state.storage.get<string>('url')
			if (!url) {
				console.error('No URL configured for monitoring')
				return
			}

			console.log(`[ALARM] Checking website: ${url}`)

			// Perform the website check
			await this.performWebsiteCheck(url)

			// Schedule next check
			const checkIntervalMinutes = (await this.state.storage.get<number>('checkIntervalMinutes')) || 10
			const nextCheckTime = Date.now() + checkIntervalMinutes * 60 * 1000
			await this.state.storage.setAlarm(nextCheckTime)

			console.log(`Next check scheduled for ${new Date(nextCheckTime).toISOString()}`)
		} catch (error) {
			console.error('[ALARM] Error during website check:', error)

			// Schedule retry in 1 minute on error
			await this.state.storage.setAlarm(Date.now() + 60000)
		}
	}

	/**
	 * Perform the actual website check and analysis
	 */
	private async performWebsiteCheck(url: string): Promise<void> {
		const checkCount = ((await this.state.storage.get<number>('checkCount')) || 0) + 1
		await this.state.storage.put('checkCount', checkCount)
		await this.state.storage.put('lastCheckTime', Date.now())

		try {
			// Fetch the website
			const response = await fetch(url, {
				headers: {
					'User-Agent': 'Cloudflare-Website-Monitor/1.0'
				}
			})

			const status = response.status
			await this.state.storage.put('lastStatus', status)

			// Check if site is down
			if (status !== 200) {
				await this.sendAlert({
					type: 'status_error',
					message: `⚠️ Website ${url} returned status ${status}`,
					url,
					status,
					timestamp: new Date().toISOString()
				})
				return
			}

			// Get HTML content
			const newHtml = await response.text()
			const newHash = await this.hashContent(newHtml)

			// Get previous hash
			const previousHash = await this.state.storage.get<string>('contentHash')

			if (!previousHash) {
				// First check - just store the hash
				await this.state.storage.put('contentHash', newHash)
				await this.state.storage.put('previousHtml', newHtml)

				await this.sendAlert({
					type: 'monitoring_started',
					message: `✅ Monitoring established for ${url} (baseline captured)`,
					url,
					timestamp: new Date().toISOString()
				})
				return
			}

			// Check if content has changed
			if (newHash !== previousHash) {
				console.log(`Content changed for ${url}`)

				const previousHtml = (await this.state.storage.get<string>('previousHtml')) || ''

				// Analyze the change using LLM
				const analysis = await this.analyzeContentChange(previousHtml, newHtml)

				// Store new content
				await this.state.storage.put('contentHash', newHash)
				await this.state.storage.put('previousHtml', newHtml)

				// Send proactive alert
				await this.sendAlert({
					type: 'content_change',
					message: `🔄 Content changed on ${url}: ${analysis}`,
					url,
					analysis,
					timestamp: new Date().toISOString()
				})
			} else {
				console.log(`No changes detected for ${url}`)
			}
		} catch (error) {
			console.error('Error checking website:', error)
			await this.sendAlert({
				type: 'check_error',
				message: `❌ Error checking ${url}: ${(error as Error).message}`,
				url,
				error: (error as Error).message,
				timestamp: new Date().toISOString()
			})
		}
	}

	/**
	 * Hash content for comparison
	 */
	private async hashContent(content: string): Promise<string> {
		const encoder = new TextEncoder()
		const data = encoder.encode(content)
		const hashBuffer = await crypto.subtle.digest('SHA-256', data)
		const hashArray = Array.from(new Uint8Array(hashBuffer))
		return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
	}

	/**
	 * Analyze content change using Workers AI (Llama 3.3)
	 */
	private async analyzeContentChange(oldHtml: string, newHtml: string): Promise<string> {
		try {
			// Truncate HTML to avoid token limits (keep first 5000 chars of each)
			const truncatedOld = oldHtml.substring(0, 5000)
			const truncatedNew = newHtml.substring(0, 5000)

			const prompt = `You are a website analyst. Compare the following two versions of a webpage's HTML. Summarize the semantic difference in one concise sentence. Focus on changes to the main content or marketing message, not minor code changes.

Old HTML:
${truncatedOld}

New HTML:
${truncatedNew}

Provide a brief, one-sentence summary of the key changes:`

			const response = await this.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
				prompt,
				max_tokens: 150,
				temperature: 0.3
			})

			// Extract the response text
			const analysis = (response as any).response || 'Content has changed'
			return analysis.trim()
		} catch (error) {
			console.error('Error analyzing content with LLM:', error)
			return 'Content has been modified (analysis unavailable)'
		}
	}

	/**
	 * Send alert to user via Realtime
	 */
	private async sendAlert(alert: any): Promise<void> {
		try {
			// Store alert locally for polling (local dev workaround)
			const alerts = (await this.state.storage.get<any[]>('recentAlerts')) || []
			alerts.push({ ...alert, timestamp: new Date().toISOString() })
			// Keep only last 10 alerts
			if (alerts.length > 10) alerts.shift()
			await this.state.storage.put('recentAlerts', alerts)

			console.log('Alert stored:', alert.type, alert.message)

			// Try to send via Realtime (production only)
			const realtimeSessionId = await this.state.storage.get<string>('realtimeSessionId')

			if (!realtimeSessionId) {
				console.warn('No Realtime session ID found')
				return
			}

			if (this.env.REALTIME) {
				await this.env.REALTIME.send(
					realtimeSessionId,
					JSON.stringify({
						type: 'alert',
						data: alert
					})
				)
				console.log('Alert sent via Realtime:', alert.type)
			}
		} catch (error) {
			console.error('Error sending alert:', error)
		}
	}
}
