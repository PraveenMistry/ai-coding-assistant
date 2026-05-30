# Provider Reference Guide

## Complete Provider List

---

# 🥇 Tier 1: Best Free Tiers

## Google Gemini

* **Free Tier:** 250,000 tokens/minute
* **Models:** gemini-2.0-flash-exp, gemini-2.0-pro-exp
* **Best For:** General coding, reasoning
* **Limits:** 60 requests/minute

## Groq

* **Free Tier:** 10,000 tokens/minute
* **Models:** mixtral-8x7b-32768, llama3-70b-8192
* **Best For:** Fast responses
* **Speed:** ~200ms response time

---

# 🥈 Tier 2: Generous Free Tiers

## OpenRouter

* **Free Tier:** 20 requests/minute + $5 credit
* **Models:** 100+ models
* **Best For:** Model variety
* **Note:** Credits never expire

## Cerebras

* **Free Tier:** Unlimited (rate limited)
* **Models:** llama2-7b
* **Best For:** Batch processing
* **Note:** No hard token limits

---

# 🥉 Tier 3: Backup Providers

## Cohere

* **Free Tier:** 100k tokens/month
* **Models:** command, command-light
* **Best For:** Summarization

## Together.ai

* **Free Tier:** $5 free credit
* **Models:** 50+ models
* **Best For:** Open-source models

## Cloudflare Workers AI

* **Free Tier:** 10k requests/day
* **Models:** 20+ models
* **Best For:** Edge computing

---

# 📊 Provider Comparison Matrix

| Provider   | Tokens/Month* | Speed     | Reliability | Setup Difficulty |
| ---------- | ------------- | --------- | ----------- | ---------------- |
| Gemini     | 10M+          | Fast      | High        | Easy             |
| Groq       | 5M+           | Very Fast | High        | Easy             |
| OpenRouter | 1M+           | Medium    | Medium      | Easy             |
| Cerebras   | Unlimited     | Medium    | Medium      | Medium           |
| Cohere     | 100k          | Medium    | High        | Easy             |
| Cloudflare | 300k          | Fast      | High        | Medium           |

*Approximate free-tier equivalents.

---

# ⚙️ Configuration Examples

## Minimal Setup

```bash
GEMINI_API_KEY=xxx
GEMINI_PRIORITY=1

GROQ_API_KEY=xxx
GROQ_PRIORITY=2
```

## Maximum Setup

```bash
GEMINI_API_KEY=xxx
GROQ_API_KEY=xxx
OPENROUTER_API_KEY=xxx
CEREBRAS_API_KEY=xxx
COHERE_API_KEY=xxx
TOGETHER_API_KEY=xxx
DEEPINFRA_API_KEY=xxx
LEPTON_API_KEY=xxx
CLOUDFLARE_API_KEY=xxx
HUGGINGFACE_API_KEY=xxx
MANCER_API_KEY=xxx
FIREWORKS_API_KEY=xxx
PERPLEXITY_API_KEY=xxx
ANYSCALE_API_KEY=xxx
```

---

# 💡 Provider Health Tips

* Always configure at least 3 providers
* Monitor usage with `stats`
* Rotate API keys periodically
* Check provider-specific limits regularly

---

# 🛠️ Troubleshooting

## Gemini

* Verify API key
* Ensure billing is enabled
* Confirm model names

## Groq

* 10k tokens/minute
* 100 requests/minute
* Limits reset every minute

## OpenRouter

* Check credit balance
* Use free models when possible

---

*Last updated: 2026*
