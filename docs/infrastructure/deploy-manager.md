# Deploy Manager

[Back to documentation index](README.md)

Deploy Manager v2.0.1 supports manual releases. It validates prerequisites, updates the configured source branch without rewriting history, builds release artifacts and records outcomes. Backend deployment builds runtime and migration images, backs up PostgreSQL, applies migrations, recreates the backend and checks health. Frontend deployment builds static assets, validates the output and switches the active release.

| Command (authorized operator only) | Purpose |
| --- | --- |
| `sudo artemida-deploy help` | Command help |
| `sudo artemida-deploy check` | Prerequisite validation |
| `sudo artemida-deploy status` | Infrastructure and backend health |
| `sudo artemida-deploy version` | Version and artifact information |
| `sudo artemida-deploy logs` | Recent deployment logs |
| `sudo artemida-deploy history` | Operation history |
| `sudo artemida-deploy releases` | Release inventory |
| `sudo artemida-deploy backend` | Deploy backend |
| `sudo artemida-deploy frontend` | Deploy frontend |
| `sudo artemida-deploy all` | Deploy backend then frontend |
| `sudo artemida-deploy rollback backend` | Activate previous backend image |
| `sudo artemida-deploy rollback frontend` | Activate previous frontend release |
| `sudo artemida-deploy cleanup` | Preview release cleanup |
| `sudo artemida-deploy cleanup --apply` | Apply reviewed cleanup |

A full deployment is sequential, not a distributed transaction. Backend rollback requires confirmation and does not undo migrations; verify schema compatibility before proceeding. Preview cleanup before authorizing removal. Demo seed is never automatically executed. Installation and live configuration are internal.


## Build deadlines and cancellation

`BUILD_TIMEOUT_SECONDS=900` bounds **each** Docker build target. `BUILD_KILL_GRACE_SECONDS=15` allows graceful TERM cancellation before KILL. Both are positive integer seconds in the root-owned `/var/lib/artemida-deploy/config`; omitted values use these defaults. GNU coreutils `timeout` is required. The existing frontend build uses the same helper because it holds the same deployment lock; frontend application logic is unchanged.

The manager logs stage start/end, configured bounds, original exit code and elapsed seconds. It also logs source commit, selected backend Dockerfile/context paths and the Dockerfile SHA-256. `--progress=plain` makes Docker's console transcript useful; capture stdout/stderr with an operator-controlled `tee` for complete build logs. Stage metadata is persisted in the existing deploy log.

Each build has a separate timeout process group and no inherited lock fd 9. TERM is followed by KILL after the grace period; remaining members of that build group are also reaped if the CLI exits before a plugin. HUP/INT/TERM handlers cancel the build and record exit statuses 129/130/143. Normal deadline exit is 124; 137 means a forced kill (including a possible external SIGKILL), so inspect the stage log. The EXIT handler preserves status, explicitly releases flock and closes its descriptor. A second invocation is rejected and cannot unlock the first. **The lock file is never deleted.**

Both backend builds must succeed before recovery retagging, backup, Prisma migration, container recreation or state-file updates. Build failure leaves the existing backend and PostgreSQL untouched. There is no automatic retry, daemon restart, Docker cleanup or database rollback. Cancellation bounds local client processes, not the daemon's server-side work. Inspect remaining builder sessions before retrying. SIGKILL cannot run shell traps, and no userspace timeout can recover kernel uninterruptible I/O or a host soft lockup; closing fd 9 in build children still prevents inherited-lock retention after a manager crash.

## Incident audit - 14 December 2026

### Confirmed evidence

- The supplied VPS transcript advances to **Building migration image**, then reports BuildKit **session** healthcheck/transport errors, including `only one connection allowed`. This is a builder RPC/session failure, not proof that the old backend container's application healthcheck failed.
- The supplied report says the existing backend/PostgreSQL/Redis stayed healthy and does not show migration application. The packaged manager's ordering is consistent with migration/activation not being reached. That conclusion for production remains conditional on matching the installed manager.
- Comparing `77d3efce856b4f4d8d9114aa63353dbe9a201527` with `b9ab3e49e35d0e4c0e4ed91d481da68593e07f3f` found no change to the documented deployment Dockerfile, ignore file or manager. The backend package change adds test scripts; dependency declarations and lockfile did not change across these commits.
- The original manager waits on unbounded builds while holding flock and passes fd 9 to children. A controlled blocked-build test fails against v2.0.0 because the configured one-second deadline has no effect. These are confirmed supervision defects, separate from the unknown trigger of the session failure.
- No VPS connection was made. Reference configurations are not proof of installed files. This audit does not claim that a particular Docker/BuildKit upgrade fixes the incident.

### Hypotheses, not established causes

A BuildKit/Buildx session/transport defect, host scheduling/resource pressure and the separately reported kernel soft lockup are plausible explanations. The transcript cannot distinguish them. Installed-file hashes, Docker/kernel journals and process states are needed for a definitive trigger analysis. There is no evidence that `npm prune` caused the failure. If the installed flow matches the packaged one, the migration-build log implies the prior runtime-build command returned successfully. Two sequential builds do not themselves establish an invalid build graph.

### Dockerfile, cache, lockfile and Prisma review

The manager selects **`$BACKEND_DIR/Dockerfile`** with **`$BACKEND_SOURCE`** as context. The reference config maps these to `/srv/artemida/backend/Dockerfile` and `/srv/artemida/source/Backend/artemida_backend`. It does not automatically select `Backend/artemida_backend/Dockerfile`. That source-directory file is a legacy Node 20/Alpine definition with `dist/server.js` and no explicit Prisma 7 config; it was not substituted into the maintained deployment process.

The maintained recipe uses Node 24, Debian Bookworm and OpenSSL. Its graph is `builder -> dependencies -> runtime`, with `builder -> migration` as a separate branch. The migration image retains dev dependencies, Prisma CLI, config and migration files. Runtime copies production dependencies and compiled `dist`, including the generated Prisma client. Pruning the dependencies-stage snapshot does not mutate builder. BuildKit can reuse common builder layers between invocations; see [Docker's stage dependency documentation](https://docs.docker.com/build/building/multi-stage/).

A separate production-only `npm ci --omit=dev` stage is possible, but adds another network/native-module install and is not justified as an incident fix without evidence against pruning. **The Dockerfile and `npm prune` are retained.** Manifests, lockfile and Prisma generation are audited without dependency upgrades. The ignore example additionally excludes `.temp`/`.tmp` test databases, tools and TLS fixtures. Install the matching `Dockerfile.dockerignore` beside the actual deployment Dockerfile; Git ignore rules do not control Docker build contexts.

## Isolated verification

The regression suite runs the actual manager with real Linux Bash, GNU timeout, process groups and flock. Only external Docker/Git/systemd commands are replaced at executable boundaries. The test container has no Docker socket or production resources. Cases cover both deadlines, TERM resistance, orphan plugins, preserved error codes, HUP/INT/TERM cancellation/restart, lock exclusion/inode preservation, invalid settings and the barrier before activation.

Run only in a disposable Linux container with Python 3, Bash, GNU coreutils and util-linux:

```bash
docker run --rm --init \
  --mount "type=bind,src=$PWD,dst=/repo,readonly" \
  -e ARTEMIDA_DEPLOY_TEST_SANDBOX=1 \
  ubuntu:24.04 bash -c 'apt-get update -qq &&
    apt-get install -y --no-install-recommends python3 >/dev/null &&
    bash -n /repo/docs/infrastructure/scripts/artemida-deploy &&
    python3 /repo/docs/infrastructure/scripts/tests/test_deploy.py'
```

Run from the repository root. The suite requires explicit opt-in, a root test user and a container marker; otherwise it skips. Its config and process fixtures exist only in the disposable container. The command uses outbound networking only to install Python in the disposable Ubuntu container; the manager sees executable test doubles, no Docker socket and no service credentials. An existing Linux test image with Python can run the Python command with `--network none`. Never run these fixtures on the VPS.

Real image checks use the maintained recipe and unique audit tags:

```bash
for pass in 1 2; do
  for target in runtime migration; do
    docker build --progress=plain \
      -f docs/infrastructure/configs/backend.Dockerfile \
      --target "$target" -t "artemida-audit-$target:buildkit-timeout" \
      Backend/artemida_backend || exit
  done
done
```

Do not clear caches. The second pass should reuse layers. Runtime startup/client checks must use a separate test network and disposable PostgreSQL/Redis with in-memory storage, never the configured project database or production credentials. Test images are retained; this procedure does not prune images, volumes or backups.

### Results recorded in this audit

| Check | Result |
| --- | --- |
| Original blocked-build regression | Failed as expected against v2.0.0: exceeded the six-second harness bound despite the one-second setting |
| Orphan-plugin regression | Failed before scoped group cleanup; passed after it |
| Deploy regressions | **12 passed** in disposable Ubuntu 24.04; also 12 passed in Debian 13 |
| Bash syntax | Passed for the changed manager |
| Runtime build | `npm ci`, Prisma 7.10.1 generation, Nest compilation and `npm prune --omit=dev` completed; image assembly failed writing BuildKit `metadata_v2.db`: **read-only file system** |
| Migration image build | Attempted; blocked by local containerd metadata `meta.db`: **read-only file system** |
| Cached runtime and migration repeats | Both attempted; blocked by the same local read-only metadata store |
| Runtime startup / runtime Prisma-client import and DB connection | **Not executed**: no completed audit runtime image was available |
| Live installed-file equivalence / original VPS session failure | **Not verified**: no VPS access was permitted |

Local Docker Desktop reported Engine **29.6.2** / BuildKit **0.31.2**, different from the supplied VPS Engine 29.10.1 / BuildKit 0.35.1. The first metadata pull also encountered a TLS handshake timeout; a bounded connectivity check subsequently returned npm registry HTTP 200 and image pulling succeeded. A later local builder-storage failure is not proof of the original VPS trigger. No daemon restart, global cleanup, image/volume deletion, application activation or database migration was performed to work around it. The required completed-image/cache/startup checks must be rerun in a healthy isolated Docker environment before production rollout.

The existing dependency graph emitted npm audit diagnostics (the pruned graph reported 3 high and 1 critical advisory). No dependency upgrade or `npm audit fix` was applied under this deployment-reliability scope; these diagnostics require a separate dependency review.

## Safe application after manual review

1. An authorized operator must compare the installed manager, selected `BACKEND_DIR`/`BACKEND_SOURCE`, Dockerfile and adjacent ignore-file paths/hashes with the reviewed artifacts. Confirm the installed flow matches; this cannot be verified remotely under the no-VPS-access constraint.
2. Save rollback copies of manager/config/Dockerfile/ignore file. Confirm no deploy is active and inspect the actual lock owner using process/lock tools. Do not remove the lock inode. Validate the candidate with `bash -n`, verify its packaged checksum and review the 900s/15s settings against normal VPS build durations.
3. Install the reviewed manager using existing root ownership and 0700 mode. Preserve private config; merge only the timeout settings if non-defaults are wanted. Install the reviewed ignore changes beside the Dockerfile actually selected. There is no functional Dockerfile change to install blindly.
4. Review the normal preflight/check output, then arrange a monitored deployment in an authorized window and capture plain progress plus stage/exit/elapsed metadata. This audit does not execute that deployment.
5. Retain recovery/baseline/previous images and backups. Verify services around the authorized release and follow existing migration compatibility rules.

## Recovery if another build stalls

- Verify the exact manager PID and its build process group from ancestry. Send TERM to that manager, not a global Docker/Buildx match. The manager cancels its build and releases its lock after the grace period. Check recorded stage/exit and process state before retrying.
- Confirm the existing backend/PostgreSQL/Redis remain healthy. For a build failure before backup/migration/activation, leave those containers running; no database rollback is needed.
- Preserve the transcript, installed hashes, Docker/Buildx/BuildKit versions, `docker system df`, disk/inode/memory information and kernel/Docker journals. Investigate soft-lockup evidence separately. Bound diagnostic Docker CLI calls with short GNU timeouts if the daemon itself is unresponsive.
- Inspect remaining builder sessions/client/plugin processes. A released flock is not proof server-side work stopped. Do not overlap retries, globally prune Docker, remove volumes, delete the lock file or stop healthy database/backend containers as a build-recovery shortcut.
- A Docker daemon restart can affect healthy services and is not automated. If daemon/kernel health remains bad, escalate for a separately approved maintenance window after collecting diagnostics and checking service/backup impact.
- If logs show migration/activation already happened, stop blind retries and inspect compatibility before the existing manual backend rollback. No automatic migration reversal, reset or data restore is added.

Implementation references: [flock inheritance](https://man7.org/linux/man-pages/man1/flock.1.html), [GNU timeout supervision](https://github.com/coreutils/coreutils/blob/master/src/timeout.c). Process-group cleanup additionally covers the CLI exiting before a TERM-ignoring plugin, after which timeout alone no longer supervises that orphan.
