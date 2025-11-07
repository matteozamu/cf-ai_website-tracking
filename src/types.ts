// Type definitions for the Worker environment
export interface Env {
	AI: Ai
	REALTIME: RealtimeNamespace
	WEBSITE_MONITOR: DurableObjectNamespace
}

export interface RealtimeNamespace {
	send(sessionId: string, message: string): Promise<void>
	broadcast(channel: string, message: string): Promise<void>
}
