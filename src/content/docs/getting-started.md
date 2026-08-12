---
title: Getting Started
description: Deploy the Zettabranch platform into your own cloud with one command, then create and fork branches.
---

Zettabranch deploys as a single unit: one command provisions the MayaScale storage,
the Kubernetes control plane, and the branching API into your own cloud account. After
that you work through the [`zettab` CLI](/docs/cli/), the REST API, or the live console.

## Prerequisites

- `terraform`, `git`, and `jq` on your machine.
- Cloud credentials for the target account — `gcloud auth application-default login`,
  `aws configure`, or `az login`.
- An SSH key (`-k`); on AWS the EC2 key-pair name is taken from the file's basename.

There is nothing to prepare in the cloud. The deploy creates the storage node, and — unless
you point it at a Kubernetes cluster you already run — a client host with a single-node k3s
on it. Community images are published in each cloud's public catalog and the deployer picks
the right one.

## Step 1: Deploy

Get the deployer:

```bash title="Clone the repo"
git clone https://github.com/zettalane-systems/zettabranch
cd zettabranch
```

Then pick your cloud. This is the free Community Edition; add `--marketplace` for high
availability.

```bash title="AWS"
./deploy-zettabranch.sh --cloud aws -k ~/.ssh/mykey.pem -n zb1
```

```bash title="Azure"
./deploy-zettabranch.sh --cloud azure -p <subscription-id> -g <resource-group> \
    -l westus -k ~/.ssh/id_rsa.pub -n zb1
```

```bash title="GCP"
./deploy-zettabranch.sh --cloud gcp -p <project-id> -z us-central1-a \
    -k ~/.ssh/id_rsa.pub -n zb1
```

The whole thing takes a few minutes. It finishes by printing your admin token, the console
URL, and the Postgres gateway endpoint.

### Deploy options

| Flag | Description |
|------|-------------|
| `--cloud <aws\|gcp\|azure>` | Target cloud — required |
| `-n <name>` | Deployment name; becomes the namespace — required |
| `-k <key>` | SSH key — required |
| `-p` / `-g` / `-l` / `-z` | Project or subscription, resource group, region, zone — per cloud |
| `--marketplace` | Paid edition: two-node active-active with automatic failover |
| `-b 2` | Enable the object cold tier — a licensed option, see below |
| `--aks` / `--gke` / `--eks` `[name]` | Install onto a Kubernetes cluster you already run |
| `--destroy` | Tear the deployment down |

:::note[Editions]
Community Edition is the default and carries no software licence fee: single storage node,
with branching, versions, revert, and sleep/wake. High availability needs `--marketplace`.
The **object cold tier is a licensed option** and is not enabled by the Community licence —
email [hello@zettabranch.ai](mailto:hello@zettabranch.ai) for an evaluation licence.
:::

### Already running AKS, GKE or EKS?

Add `--aks`, `--gke` or `--eks` with the cluster's name and Zettabranch installs there
instead. The storage joins your cluster's own network, so branches reach it by ordinary
routing — no peering, and nothing exposed outside the network you already run.

```bash title="Install onto your own cluster"
./deploy-zettabranch.sh --cloud aws -n zb1 -l us-east-1 -k ~/.ssh/key.pem --eks my-cluster
```

Leave the name off and the deploy creates a cluster too, and removes it on `--destroy` —
but only ever one it created itself.

## Step 2: Get Your Endpoint and Token

When the deploy finishes it prints the console URL, the admin token, and the namespace:

```text frame="none"
console   : http://<client-ip>:30099
token     : zb_...
namespace : cnpg-mydb
```

Point the CLI at them once:

```bash title="Configure the CLI"
zettab login --api http://<client-ip>:30099 --token zb_... --project mydb
```

`login` saves the endpoint, token, and default project to `~/.config/zettab/config.yaml`,
so later commands need no flags. See the [CLI Reference](/docs/cli/) to build the binary.

## Step 3: Create a Project and a Branch

```bash title="First project and branch"
zettab project create mydb
zettab login --project mydb        # make it the default for the commands below
zettab create branch main
```

The deploy logs the CLI in without a project, since none exists yet. Setting a default
once is what lets the rest of these commands run bare — otherwise every command needs
`-p mydb`.

A new branch is **hot** by default — live on NVMe. `create branch` returns as soon as the
branch is provisioning.

## Step 4: Version and Fork

To fork, the parent needs a **version** (a named snapshot) first. Cut one, then fork a child
from it — the fork is an instant copy-on-write clone:

```bash title="Version the parent, then fork a child"
zettab version main --label v1
zettab create branch pr-1234 --from mydb-main --at v1
```

You can also fork as of a point in time:

```bash title="Fork as of a point in time"
zettab create branch debug --from mydb-main --at @2026-07-28T12:00:00Z
```

:::tip
`--from` takes the full parent branch ID (`mydb-main`), which is what `zettab branch tree`
prints. Short names like `pr-1234` are for the new branch you are creating.
:::

## The console

Everything above is also visible in the web console — the branch tree, each branch's tier
and phase, its connection string, and the fork, hibernate and delete actions.

![The Zettabranch console showing a project with a base branch and two forks, each hot on
NVMe, with the selected branch's storage, compute, fork point and connection string](../../assets/console-branches.png)

The console runs on the client host, on the private address the deploy printed
(`http://<client-ip>:30099`). Reach it from your machine with an SSH tunnel:

```bash title="Tunnel to the console"
ssh -L 9099:localhost:30099 <ssh-user>@<client-public-ip>
```

Then open **http://localhost:9099** and paste the admin token when it asks for it. The
token is kept in your browser, so you are only asked once.

## Step 5: Connect

Get a psql connection string for any branch. If the branch is asleep, requesting its URL
wakes it:

```bash title="Connect a client, CI job, or agent to a branch"
export DATABASE_URL="$(zettab branch url pr-1234)"
psql "$DATABASE_URL" -c 'select now();'
```

The connection string is stable — it keeps working across sleep and wake, so CI and agents
can hold one URL per branch.

## Step 6: Park Idle Branches

When you are done with a branch for a while, hibernate it. That turns its Postgres off and
leaves the data where it is, so the next query brings it straight back:

```bash title="Hibernate and wake"
zettab hibernate pr-1234     # compute off, data stays on NVMe
zettab branch url pr-1234    # the next connection wakes it
```

Sleep has two depths, and in normal use you only ask for the first:

| | what it does | what waking costs |
|---|---|---|
| **park** — `hibernate` | compute off, the branch keeps its NVMe copy | seconds |
| **evacuate** — `drain` | releases the NVMe copy; the data lives on the object pool | the wake serves from object storage until you `rehydrate` |

Evacuating happens when you drain a node — before shutting it down, say — not on a timer.
Until then a parked branch still holds its NVMe, and that is the trade that keeps waking
fast.

```bash title="Freeing NVMe before a node goes down"
zettab drain                 # evacuate parked branches to the object pool
zettab rehydrate pr-1234     # promote an object-backed branch back to hot NVMe
```

:::note[Needs the cold tier]
Evacuating requires a cold object pool — a deployment created with `-b`, on a licence that
carries replication. Without one, `hibernate` still parks the branch and `drain` leaves it
on NVMe, because there is nowhere else for the data to go.
:::

When a branch is no longer needed, delete it — this tears down both its Postgres and its
storage:

```bash title="Delete a branch"
zettab branch rm pr-1234
```

## What Gets Deployed

- A MayaScale storage node (single) or an active-active pair, with a hot NVMe pool and, when
  `-b` is set, a cold object pool over cloud buckets.
- A Kubernetes control plane on the client: the branch operator, the wake-on-query gateway,
  CloudNativePG, the ZettaLane CSI driver, and the REST API plus live console.
- Object storage buckets for the cold tier (with cloud-appropriate auth — IAM role on AWS,
  HMAC on GCP, managed identity on Azure).

### The two StorageClasses

| StorageClass | pool | branches on it |
|---|---|---|
| `cnpg-mayascale` | hot NVMe only | park on `hibernate`, and stay on NVMe — there is nowhere to evacuate to |
| `cnpg-mayascale-cold` | hot NVMe, with an object twin | park the same way, and can be evacuated to object by `drain` |

`cnpg-mayascale` is always created. `cnpg-mayascale-cold` is created only when the deploy
provisioned buckets (`-b`), and when it exists it becomes the **default**, so branches are
durable without anyone choosing a tier.

You do not pick a tier per branch. The deployment sets one default for every project, so
on a cold deployment every branch gets its object twin at creation without asking. The
`--cold` flag on `zettab create branch` only names the cold StorageClass explicitly, which
is already the default there — and on a hot-only deployment that StorageClass does not
exist, so the branch would never provision.

## Next Steps

- [CLI Reference](/docs/cli/) — every `zettab` command.
- [Overview](/docs/overview/) — architecture and the branch lifecycle.
