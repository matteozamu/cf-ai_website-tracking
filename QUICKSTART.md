# Quick Start Guide

Get your Autonomous Website Monitor running in 5 minutes!

## Prerequisites Checklist

- [ ] Cloudflare account ([Sign up free](https://dash.cloudflare.com/sign-up))
- [ ] Node.js installed (v18+)
- [ ] Git installed

## Step-by-Step Setup

### 1. Install Wrangler CLI

```bash
npm install -g wrangler
```

### 2. Login to Cloudflare

```bash
wrangler login
```

This will open your browser to authorize Wrangler.

### 3. Install Dependencies

```bash
npm install
```

### 4. Test Locally

```bash
npm run dev
```

You should see:

```
⛅️ wrangler 3.x.x
------------------
⎔ Starting local server...
[wrangler] Ready on http://localhost:8787
```

### 5. Test the Worker

Open a new terminal and test:

```bash
# Health check
curl http://localhost:8787/health

# Send a command
curl -X POST http://localhost:8787/agent \
  -H "Content-Type: application/json" \
  -d '{
    "message": "monitor example.com",
    "sessionId": "test123"
  }'
```

### 6. Deploy to Cloudflare

```bash
npm run deploy
```

You'll get a URL like:

```
https://autonomous-website-monitor.your-subdomain.workers.dev
```

### 7. Update Frontend

Edit `public/index.html` line 199:

```javascript
const WORKER_URL = 'https://autonomous-website-monitor.your-subdomain.workers.dev'
```

### 8. Deploy Pages

```bash
npm run deploy:pages
```

### 9. Open Your App

Visit your Pages URL (shown after deployment) and start monitoring!

## First Commands to Try

1. **Start monitoring**:

   ```
   monitor news.ycombinator.com
   ```

2. **Check status**:

   ```
   status news.ycombinator.com
   ```

3. **Get help**:
   ```
   help
   ```

## Verifying It Works

### Check Durable Object Created

```bash
wrangler tail
```

You should see logs like:

```
[AGENT] Received command: "monitor example.com" from session: xyz
Started monitoring https://example.com with 10min interval
```

### Check Alarm Scheduled

Wait 5 seconds, you should see:

```
[ALARM] Checking website: https://example.com
```

### Check Workers AI Call

After first alarm:

```
Analyzing content with Llama 3.3...
Alert sent via Realtime: monitoring_started
```

## Troubleshooting

### "Cannot find module '@cloudflare/agents'"

This is expected in local dev. The module is available in Cloudflare's runtime.

**Solution**: Deploy to test, or install if available:

```bash
npm install @cloudflare/agents
```

### "Durable Object not found"

Make sure you've deployed the Worker first:

```bash
npm run deploy
```

### "Workers AI quota exceeded"

You're on the free tier. Limits:

- 10,000 requests/day
- Resets daily

**Solution**:

- Reduce check frequency
- Monitor fewer sites
- Upgrade plan

### "Alarm not firing"

Check Durable Objects are enabled:

```bash
wrangler whoami
```

Make sure you're on a paid plan (Workers Paid or Bundled).

### Frontend can't connect

Check CORS headers and Worker URL:

1. Verify Worker is deployed
2. Update `WORKER_URL` in `index.html`
3. Check browser console for errors

## Configuration Options

### Change Check Frequency

Edit `src/durable-objects/WebsiteMonitor.ts` line 63:

```typescript
checkIntervalMinutes: 10 // Change to 5, 15, 30, 60, etc.
```

### Change LLM Model

Edit `src/durable-objects/WebsiteMonitor.ts` line 258:

```typescript
await this.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
	// Or try: '@cf/meta/llama-3.1-8b-instruct'
})
```

### Change HTML Truncation

Edit `src/durable-objects/WebsiteMonitor.ts` line 254:

```typescript
const truncatedOld = oldHtml.substring(0, 5000) // Increase/decrease
const truncatedNew = newHtml.substring(0, 5000)
```

## Monitoring & Logs

### View Live Logs

```bash
wrangler tail
```

### View Durable Object State

```bash
wrangler dev --inspector
```

Then visit the inspector URL shown.

### Check Workers AI Usage

Visit [Cloudflare Dashboard](https://dash.cloudflare.com) → Workers → AI

## Cost Estimation

### Free Tier (per day)

- Worker requests: 100,000 ✓
- Durable Object requests: 1,000,000 ✓
- Workers AI requests: 10,000 ✓
- Storage: 1 GB ✓

### Monitoring 10 Websites

- Checks per day: 144 (every 10 min) × 10 = 1,440
- LLM calls (avg): ~20/day (only on changes)
- Storage: ~100 KB per site = 1 MB total

**Conclusion**: Easily fits in free tier! 🎉

### Paid Plan Costs (if you scale up)

**100 websites, 5-min checks**:

- Checks/day: 288 × 100 = 28,800
- LLM calls: ~500/day
- Cost: ~$5-10/month

## Next Steps

1. **Add Authentication**: Use Cloudflare Access
2. **Email Alerts**: Integrate SendGrid/Mailgun
3. **Dashboard**: Build analytics page
4. **Multiple Users**: Add user management
5. **Advanced Analysis**: Screenshot comparison

## Getting Help

- **Cloudflare Docs**: https://developers.cloudflare.com
- **Workers Discord**: https://discord.gg/cloudflaredev
- **Workers AI Docs**: https://developers.cloudflare.com/workers-ai
- **Durable Objects**: https://developers.cloudflare.com/durable-objects

## Common Commands

```bash
# Development
npm run dev              # Start local dev server
wrangler tail            # View live logs

# Deployment
npm run deploy           # Deploy Worker
npm run deploy:pages     # Deploy Pages frontend

# Testing
curl http://localhost:8787/health
curl -X POST http://localhost:8787/agent -H "Content-Type: application/json" -d '{"message":"help","sessionId":"test"}'

# Debugging
wrangler dev --inspector  # Enable DevTools
```

## Success Indicators

✅ Worker deployed successfully  
✅ Can send commands via curl  
✅ Durable Objects created  
✅ Alarms firing every 10 minutes  
✅ LLM analysis working  
✅ Logs showing monitoring activity

## What You've Built

🎯 **Autonomous System**: Monitors websites 24/7 without intervention  
🤖 **AI-Powered**: Uses Llama 3.3 for semantic analysis  
⚡ **Real-time Alerts**: Proactive notifications on changes  
🌍 **Edge Computing**: Runs globally on Cloudflare's network  
💾 **Persistent State**: Survives restarts and deployments  
📊 **Scalable**: Each site gets isolated compute + storage

Congratulations! You've built a production-ready autonomous monitoring system! 🚀
