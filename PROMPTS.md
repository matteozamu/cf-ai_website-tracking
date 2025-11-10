# AI Assistance Notes

During development, I used AI assistance for specific coding tasks and debugging. Below are some of the key prompts used.

## Durable Object Alarm Implementation

```
How do I implement the alarm() method in a Durable Object to run checks every 10 minutes?
```

## Workers AI Integration

```
How do I call Workers AI with Llama 3.3 to compare two HTML snapshots and detect meaningful changes?
```

```
What's the best way to structure the LLM prompt for content analysis?
```

## Polling Implementation

```
Need help implementing a polling system to fetch alerts from the Worker every few seconds
```

## CORS Configuration

```
Getting CORS errors when frontend tries to connect to Worker, how to fix?
```

## LLM Prompts Used in the Application

The application itself uses this prompt for content analysis:

```typescript
const prompt = `You are a website analyst. Compare the following two versions 
of a webpage's HTML. Summarize the semantic difference in one concise sentence. 
Focus on changes to the main content or marketing message, not minor code changes.

Old HTML:
${truncatedOld}

New HTML:
${truncatedNew}

Provide a brief, one-sentence summary of the key changes:`
```

**Model**: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`  
**Temperature**: 0.3 (for consistent, factual analysis)  
**Max Tokens**: 150
