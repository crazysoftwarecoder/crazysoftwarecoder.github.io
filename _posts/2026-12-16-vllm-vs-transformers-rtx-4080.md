---
layout: post
date: 2026-12-16
title: "How quickly can my RTX 4080 answer 128 questions?"
tags: [ai, llm, vllm, python, benchmarking]
excerpt: "I ran Qwen3-4B on a single RTX 4080 with vLLM and Hugging Face Transformers. The interesting bit was what happened to the person waiting for one answer."
comments: true
---

I wanted to see how much more throughput I could get out of vLLM. Before I changed a line of code I figured I should probably find out how fast it was to begin with. And while I was at it, what would I get if I ran the same model without vLLM?

I gave my desktop 128 questions. When I waited for each answer before asking the next question, vLLM took just over four minutes. When I let it work on up to 64 questions at a time, it got through the lot in **10.38 seconds**.

The tempting headline here is a 23.5x speedup. There's a catch. Both those numbers came from vLLM.

## What did vLLM actually buy me?

I ran Qwen3-4B again, this time using Hugging Face Transformers directly. I used its continuous batching feature. In plain English, as soon as one question finishes, another one can take its place while the rest are still being answered. Both setups had that advantage.

At 64 questions in flight, Transformers took **12.30 seconds**. So switching to vLLM saved about **1.92 seconds** on that batch. That's about **19% more answers per second**. The much bigger gain came from letting the GPU work on several questions together in the first place.

![Throughput, batch time and individual response times on the RTX 4080](/images/vllm-vs-transformers-rtx-4080.png)

## How I counted the questions

I wrote 32 prompts. Here are three of them.

- “Write a Python function that returns the first repeated element in a list. Include a short example.”
- “What is the probability of rolling a sum of seven with two fair six-sided dice? Explain briefly.”
- “Write a two-sentence story that ends with the word lighthouse.”

If I only had 32 questions, I couldn't try 64 at once. So I put the same list in the queue four times. I switched off prompt sharing so the engines couldn't just reuse work from the previous copy.

I picked a limit of 1, 2, 4, 8, 16, 32 or 64 outstanding questions. At a limit of 8, for example, I'd send the first eight. Whichever answer came back first made room for question nine. I stopped the clock when all 128 answers were back. I ran each test three times on each engine.

Average seconds to finish 128 requests, across three runs per setting.

| Questions at once | vLLM | Transformers |
|---:|---:|---:|
| 1 | 244.32 | 287.82 |
| 2 | 129.26 | 154.20 |
| 4 | 66.59 | 79.32 |
| 8 | 34.61 | 41.94 |
| 16 | 20.13 | 24.48 |
| 32 | 14.14 | 16.65 |
| 64 | 10.38 | 12.30 |

## What if I'm the one waiting?

With vLLM, the median answer took 1.71 seconds when I sent one question at a time. At 64 in flight it took 2.33 seconds. The slow end moved too. At 64 in flight, 95% of answers came back within 7.78 seconds, compared with 6.12 seconds one at a time.

For a pile of work I need to finish in the background, I'd start with 64. If someone is sitting there watching a chat window, I'd want one more measurement before deciding. How long does it take for the **first word** to show up? I only timed complete answers here.

## A wrinkle in the results

Even with temperature set to zero, the two engines didn't always write the same number of words. The answers also changed with batch size. I let each answer run to a maximum of 512 tokens. Out of 2,688 measured requests per engine, 84 hit that limit with vLLM and 93 with Transformers. I counted those responses in the timing. I didn't score their correctness.

That's why I also looked at generated tokens per second. At 64 in flight the card produced about 1,766 tokens a second with vLLM and 1,474 with Transformers. That's across everyone using the card. One person won't see text appearing at that rate.

## The setup

I used a 16 GB RTX 4080 on Windows with Ubuntu under WSL2. Both runs used the same BF16 Qwen3-4B weights, FlashAttention 2, thinking disabled and the same local HTTP client. I ran the engines separately. I excluded model loading, compilation and warm-up requests. The clock included the local HTTP round trip and any time spent waiting in a queue.

I used vLLM at commit `8bbca5e111` and Transformers 5.27.1 with a small Python HTTP server. This compares those two complete setups. The server code and scheduling differ, so the timings can't tell me which bit of vLLM accounts for the difference.

My next test would be to keep the queue full for several minutes. With only 128 questions and 64 in flight, I start running out of work halfway through the test. I'd then try higher limits to see where throughput levels off.
