---
title: zettab CLI
description: Command reference for zettab, the Zettabranch command-line client for terminals, CI, and coding agents.
---

`zettab` is a thin, git-shaped client over the Zettabranch REST API (`/v1`). Use it to
create and fork branches, get connection URLs, and drive the cold tier — from a terminal,
a CI pipeline, or a coding agent. It is a single static Go binary.

## Install

`zettab` builds from the [`zettab`](https://github.com/zettalane-systems/zettab) module
with Go 1.22+:

```bash title="Build the binary"
cd zettab
go mod tidy      # writes go.sum on first build
go build -o zettab .
```

Drop the resulting binary on any client, CI runner, or agent image.

## Configuration

Every setting resolves in this order: **flag > environment variable > config file**.

| Setting | Flag | Environment | Saved by |
|---------|------|-------------|----------|
| API URL | `--api` | `ZETTAB_API` | `zettab login` |
| Token | `--token` | `ZETTAB_TOKEN` | `zettab login` |
| Project | `-p`, `--project` | `ZETTAB_PROJECT` | `zettab login` |
| Current branch | (positional arg) | — | `zettab branch checkout` |

`login` writes `~/.config/zettab/config.yaml` (mode `0600` — it holds a bearer token), so
later commands need no flags:

```bash title="One-time setup"
zettab login --api http://<console>:30099 --token zb_... --project mydb
```

:::tip
Add `--json` to any read command (`branch tree`, `branch url`, `token create`) for machine
output in CI and agents.
:::

## Commands

| Command | Description |
|---------|-------------|
| `login` | Save API endpoint, token, and default project to `~/.config/zettab` |
| `project create <name>` | Create a project (the root of a branch tree) |
| `create branch <name>` | Create a base branch (hot by default) |
| `create branch <name> --from <parent> --at <version\|@time>` | Fork a branch (instant copy-on-write) |
| `branch tree` | List branches with parent, state, phase, and versions |
| `branch url [branch]` | Print the psql connection URL (wakes the branch if asleep) |
| `branch checkout <branch>` | Set the current branch for commands that omit the arg |
| `branch rm <branch> [-r]` | Delete a branch (tears down compute and storage); `-r` also deletes its forks |
| `version [branch] --label <v>` | Cut a version (snapshot) — the fork point for children |
| `revert [branch] --to <v>` | Restore a branch in place to a version |
| `hibernate [branch]` | Park a branch on the object pool (frees NVMe) |
| `wake [branch]` | Wake a hibernated branch |
| `rehydrate [branch]` | Promote a woken, object-backed branch fully back to hot NVMe |
| `token create --projects <a,b>` | Mint a project-scoped token (shown once) |

Commands that take an optional `[branch]` fall back to the branch set with
`zettab branch checkout`.

## project

Create a project — the org-scoped root of a branch tree. A project does not create a branch
automatically; create one with `zettab create branch`.

```bash title="Create a project"
zettab project create mydb
zettab project create mydb --display "My Database" --tier standard
```

## create branch

Create a base branch, or fork one from a parent. New branches are **hot** (on local NVMe)
by default.

```bash title="Base branch"
zettab create branch main
```

Fork with `--from <parent>` and `--at`. The parent must have a **version** first (see
[`version`](#version)); `--at v1` forks from that version, `--at @<time>` forks as of a
point in time.

```bash "--from mydb-main" "--at v1"
zettab version main --label v1
zettab create branch pr-1234 --from mydb-main --at v1
```

```bash title="Fork as of a point in time"
zettab create branch debug --from mydb-main --at @2026-07-28T12:00:00Z
```

| Flag | Description | Default |
|------|-------------|---------|
| `--from <id>` | Parent branch ID to fork from (e.g. `mydb-main`) | — |
| `--at <v\|@time>` | Fork point: a version label, or `@<RFC3339 time>` | — |
| `--size <GiB>` | Volume size | `4` |
| `--cold` | Create on the cold StorageClass instead of hot | off |

:::note
`--from` takes the full parent ID (`mydb-main`) as printed by `branch tree`. The positional
name is the new branch you are creating.
:::

## branch tree

List the project's branches with their parent, hot/cold state, phase, and versions.

```bash frame="none"
zettab branch tree
```

```text frame="none"
BRANCH   PARENT     STATE  PHASE    VERSIONS
main     -          hot    Ready    v1
pr-1234  mydb-main  hot    Ready
```

## branch url

Print the psql connection URL for a branch. Requesting the URL of a sleeping branch wakes
it. The connection string is stable across sleep and wake — hold one URL per branch.

```bash title="Feed the URL to a client, CI job, or agent"
export DATABASE_URL="$(zettab branch url pr-1234)"
psql "$DATABASE_URL" -c 'select now();'
```

## branch checkout

Set the "current" branch. Commands that take an optional `[branch]` use it when you omit the
argument.

```bash frame="none"
zettab branch checkout pr-1234
zettab branch url            # -> pr-1234's URL
zettab hibernate             # hibernates pr-1234
```

## branch rm

Delete a branch. This tears down its Postgres cluster, its storage volume and its versions.

```bash frame="none"
zettab branch rm pr-1234
```

A branch that still has branches forked from it cannot be deleted on its own — a fork
shares the parent's data until it diverges, so removing the parent first would take the
child's data with it. Zettabranch refuses and names the forks:

```
Error: branch acme-main has 1 fork(s): acme-dev1 -- delete them first
  (use -r to delete this branch and its forks)
```

Use `-r` to delete a branch together with everything forked from it, children first:

```bash frame="none"
zettab branch rm acme-main -r
```

:::caution
`-r` deletes every branch beneath the one you name, and their data, with no further
prompt. Run `zettab branch tree` first to see what that covers.
:::

## version

Cut a named version (snapshot) of a branch. A version is the fork point for children — a
branch must have one before you can fork from it.

```bash frame="none"
zettab version main --label v1
```

## revert

Restore a branch in place to one of its versions.

```bash frame="none"
zettab revert main --to v1
```

## hibernate / wake / rehydrate

Move a branch through the cold tier. `hibernate` evacuates a branch to the object pool and
frees its NVMe; the next query (or `wake`) brings it back online as an object-backed clone;
`rehydrate` promotes it fully back to hot NVMe.

```bash title="Cold-tier lifecycle"
zettab hibernate pr-1234     # evacuate to the object pool
zettab wake pr-1234          # bring back online (also automatic on the next query)
zettab rehydrate pr-1234     # promote fully back to hot NVMe
```

## token create

Mint a project-scoped access token for CI or an agent. The token is shown once — capture it
immediately.

```bash title="Mint a token scoped to one or more projects"
zettab token create --projects mydb --label ci
zettab token create --projects mydb,web --label agents
```

If you omit `--projects`, the default project (`-p` or config) is used.
