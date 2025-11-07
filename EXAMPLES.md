# Example LLM Prompts and Responses

This file demonstrates the LLM interaction patterns used in the website monitoring system.

## Prompt Template

```
You are a website analyst. Compare the following two versions of a webpage's HTML.
Summarize the semantic difference in one concise sentence. Focus on changes to the
main content or marketing message, not minor code changes.

Old HTML:
[old_html_content]

New HTML:
[new_html_content]

Provide a brief, one-sentence summary of the key changes:
```

## Example 1: Homepage Banner Change

**Old HTML** (excerpt):

```html
<div class="hero">
	<h1>Welcome to AcmeCorp</h1>
	<p>Leading provider of enterprise solutions</p>
	<button>Learn More</button>
</div>
```

**New HTML** (excerpt):

```html
<div class="hero">
	<h1>Welcome to AcmeCorp - Now with AI!</h1>
	<p>Leading provider of AI-powered enterprise solutions</p>
	<button>Try AI Features</button>
</div>
```

**Llama 3.3 Response**:

```
"Homepage updated to emphasize new AI features in headline and call-to-action."
```

## Example 2: Pricing Change

**Old HTML**:

```html
<div class="pricing">
	<div class="plan">
		<h3>Pro Plan</h3>
		<p class="price">$99/month</p>
		<ul>
			<li>100 users</li>
			<li>1TB storage</li>
		</ul>
	</div>
</div>
```

**New HTML**:

```html
<div class="pricing">
	<div class="plan">
		<h3>Pro Plan</h3>
		<p class="price">$149/month</p>
		<ul>
			<li>Unlimited users</li>
			<li>5TB storage</li>
			<li>Priority support</li>
		</ul>
	</div>
</div>
```

**Llama 3.3 Response**:

```
"Pro Plan price increased to $149/month with added unlimited users, increased storage to 5TB, and priority support."
```

## Example 3: New Product Announcement

**Old HTML**:

```html
<section class="products">
	<h2>Our Products</h2>
	<div class="product">Product A</div>
	<div class="product">Product B</div>
</section>
```

**New HTML**:

```html
<section class="products">
	<h2>Our Products</h2>
	<div class="product featured">Product A</div>
	<div class="product">Product B</div>
	<div class="product new">Product C - Revolutionary AI Assistant</div>
</section>
```

**Llama 3.3 Response**:

```
"New product 'Product C - Revolutionary AI Assistant' added to the product lineup."
```

## Example 4: Minor Code Changes (Should Ignore)

**Old HTML**:

```html
<div class="container" id="main-content">
	<p>Same content here</p>
</div>
```

**New HTML**:

```html
<div class="container" id="main-content" data-analytics="v2">
	<p>Same content here</p>
</div>
```

**Llama 3.3 Response**:

```
"No significant content changes detected, only minor attribute modifications."
```

## Example 5: Blog Post Update

**Old HTML**:

```html
<article>
	<h1>How to Improve Productivity</h1>
	<p>Published: Jan 1, 2024</p>
	<p>Use these 5 tips to boost your productivity...</p>
</article>
```

**New HTML**:

```html
<article>
	<h1>How to Improve Productivity with AI</h1>
	<p>Updated: Nov 7, 2024</p>
	<p>Use these 10 AI-powered tips to boost your productivity...</p>
</article>
```

**Llama 3.3 Response**:

```
"Article updated with AI focus, title changed to include 'with AI', and tips expanded from 5 to 10."
```

## Temperature Settings

We use `temperature: 0.3` for analysis to ensure:

- **Consistent** outputs
- **Factual** summaries
- **Less creative** (we want accuracy, not creativity)
- **Deterministic** results for similar changes

Higher temperature (0.7-1.0) would be appropriate for:

- Creative content generation
- Varied responses
- Brainstorming

Lower temperature (0.0-0.3) is better for:

- Classification tasks
- Fact extraction
- Summarization (our use case)
- Consistent analysis

## Token Optimization

**Input Truncation**:

```typescript
const truncatedOld = oldHtml.substring(0, 5000)
const truncatedNew = newHtml.substring(0, 5000)
```

**Why 5000 characters?**

- Llama 3.3 context: 128k tokens
- Average: 4 chars per token
- 5000 chars ≈ 1250 tokens per HTML
- Total: ~2500 tokens for both
- - 100 tokens for prompt
- - 150 tokens for response
- **Total: ~2750 tokens per analysis**

This leaves plenty of room while keeping costs low.

## Error Handling

**If LLM call fails**:

```typescript
try {
	const analysis = await this.analyzeContentChange(oldHtml, newHtml)
} catch (error) {
	console.error('Error analyzing content with LLM:', error)
	return 'Content has been modified (analysis unavailable)'
}
```

**Fallback message**: Generic notification that change occurred.

## Advanced Prompt Engineering (Future)

**Few-shot learning** (provide examples):

```
Compare these HTMLs and summarize changes:

Example 1:
Old: <h1>Price: $50</h1>
New: <h1>Price: $75</h1>
Summary: "Price increased from $50 to $75"

Example 2:
Old: <button>Learn More</button>
New: <button>Buy Now</button>
Summary: "Call-to-action changed from 'Learn More' to 'Buy Now'"

Now analyze:
Old HTML: [content]
New HTML: [content]
Summary:
```

**Chain-of-thought prompting**:

```
Analyze these HTML changes step by step:
1. First, identify what sections changed
2. Then, determine if changes are content or just formatting
3. Finally, summarize the meaningful content changes in one sentence
```

**Structured output**:

```
Analyze and respond in JSON format:
{
  "changeType": "pricing|content|layout|minor",
  "severity": "critical|important|minor",
  "summary": "one sentence description"
}
```

## Model Comparison

**Why Llama 3.3 70B?**

- Best accuracy for analysis tasks
- Fast inference on Cloudflare edge
- Good balance of speed and quality
- Excellent at instruction following

**Alternatives**:

- Llama 3.1 8B: Faster, less accurate
- Mistral 7B: Good for simple tasks
- GPT-3.5 (external): Higher latency, more cost

## Monitoring LLM Quality

Track these metrics:

```typescript
{
  "analysis": "...",
  "confidence": 0.95,
  "tokensUsed": 2750,
  "latency": 180ms,
  "timestamp": "2024-11-07T12:00:00Z"
}
```

Set up alerts for:

- Latency > 500ms
- Generic responses (quality check)
- Token usage spikes
- Error rate > 5%
