---
title: Overview
description: Branchable Postgres in your own cloud — a real, isolated database branch for every pull request, preview, and coding agent.
---

Zettabranch gives every developer, pull request, and AI agent its own **real Postgres
branch** — an instant, isolated, production-like copy of a database. Spin one up in
seconds, work against it without touching production, then throw it away. Idle branches
sleep and wake on the next query, and the whole platform runs **inside your own cloud
account**, on vanilla Postgres.

Think of it as `git branch` for your database: cheap, instant, disposable copies that all
share the same underlying data until they diverge.

## Why Zettabranch is different

- **It runs in your cloud, on vanilla Postgres.** One deploy stands the whole platform up
  inside your own account. Your data never leaves it, and every branch is ordinary Postgres
  — nothing proprietary to migrate onto or off of.
- **Optimized compute.** Active branches run on inexpensive, ephemeral local-NVMe instances
  — even a single node — instead of large, durable, always-on storage. An idle branch turns
  its Postgres off and costs nothing to run, so the instance only carries the branches
  actually in use.
- **Optimized storage.** A branch on the cold tier keeps a copy on cloud object storage (S3,
  GCS, or Azure) as it goes. Evacuating it — before a node goes down, or whenever you want
  the NVMe back — releases the local copy and leaves it at object-storage prices, so keeping
  hundreds of idle branches around costs almost nothing. They come back on demand, and an
  evacuated branch survives even if that ephemeral instance goes away.
- **Safe by construction for agents.** Give a coding agent its own branch and let it run
  wild — migrations, deletes, bad queries. It's an isolated copy; production is never in
  reach. When the agent is done, delete the branch.
- **Instant, copy-on-write forks.** A branch shares storage with its parent until it's
  written to, so forking a large database is a snapshot, not a copy — seconds, not hours.
- **One connection string per branch.** A branch can be asleep or awake; its connection
  string stays the same and the first query wakes it. CI jobs and agents just hold a URL.

The compute and storage savings are extra steps Zettabranch takes for you — but they're
**optional**. Run the object tier and idle branches cost next to nothing; skip it and every
branch stays hot on NVMe for maximum, uniform performance. It's one choice at deploy time.

## Core concepts

| Term | Meaning |
|------|---------|
| **Project** | The root of a branch tree for one organization or database. |
| **Branch** | A full Postgres database — an isolated, copy-on-write copy of its parent. |
| **Version** | A named snapshot of a branch. Children fork from a version. |
| **Fork** | A new branch created from a parent's version (or a point in time). |
| **Hot / Cold** | Hot = live on fast local storage. Cold = parked on cloud object storage. |

## The branch lifecycle

A branch starts **hot** — live and fast. When you're done with it for a while, it can move
to the **cold** tier: parked on cheap object storage with its fast storage freed. The next
query brings it back automatically, and its connection string never changed. When you no
longer need it at all, delete it and both the database and its storage go away.

This is what makes it practical to give every pull request, preview environment, and agent
its own branch: active ones are fast, idle ones are nearly free, and there's no cleanup tax.

## How it works

One deploy provisions two things inside your cloud account:

- A **control plane** that turns your branches into real Postgres databases and routes each
  connection to the right one — waking a sleeping branch on the first query.
- A **storage engine** with a fast local tier for active branches and an object-storage cold
  tier for idle ones.

A branch is a real Postgres database running on a copy-on-write copy of its parent's storage.
That's the whole model — everything else is convenience on top of it.

## Supported clouds

Zettabranch deploys into **AWS, GCP, or Azure**, and uses that cloud's own object storage
(S3, Google Cloud Storage, or Azure Blob) for the cold tier.

## Try it

Ready to stand one up? [Get started](/docs/getting-started/) — one command deploys the
platform, and you'll create and fork your first branch in a few minutes. The
[`zettab` CLI reference](/docs/cli/) covers every command.
