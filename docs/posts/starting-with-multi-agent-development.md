---
title: "How We Started Using Multi-Agent Development"
slug: starting-with-multi-agent-development
summary: "Our first Codex trial on the AI Trading Agent showed how three specialists can investigate separate questions in parallel and bring their findings back to one orchestrator."
tags: [AI Agents, Codex, Software Engineering]
---

We’ve started using multiple AI agents in our development workflow. Our first project for this approach is the AI Trading Agent, where a change can raise different questions about scanner behavior, market data, and historical replay. We wanted to see whether specialists could investigate those questions at the same time and give one orchestrator enough evidence to verify the combined result.

## Five roles, three workers at a time

We configured five Codex profiles covering scanner engineering, data and integration, quantitative research, QA, and code review. The orchestrator selects the roles that fit the task and gives each worker a specific assignment. Our initial setup is configured for up to three workers at a time, alongside the orchestrator.

Workers report back to the orchestrator, which passes findings between them when one task depends on another. During implementation, the orchestrator assigns ownership to prevent overlapping edits, reviews the combined changes, and runs the relevant tests. We keep the role guides in Markdown so we can reuse them independently of the Codex configuration.

## What the first trial showed

We gave three workers independent, read-only assignments. The scanner specialist checked an entry-rule boundary. The data specialist confirmed how the validator handles timestamps without a UTC offset. The quantitative researcher checked how historical replay excludes data that arrived after a decision cutoff.

The first run used explicit role guides. In a follow-up, we launched the same three specialists by their registered Codex profiles. All three ran concurrently and identified their own role guidance from the same prompt. The orchestrator checked their findings against the source, and 45 offline checks passed. Both trials focused on development and verification and took place without live trading.

## What we’ll measure next

The trial established that three specialists could work concurrently and return findings the orchestrator could verify. We still need a sequential comparison to measure any time savings. On future runs, we’ll track time to a verified result and how much rework the handoffs create. That will help us decide when parallel investigation is worth the coordination and when a single agent can finish the job more simply.
