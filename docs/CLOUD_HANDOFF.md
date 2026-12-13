# Cloud session handoff

## Entry branch

Select a branch containing these Cloud instructions when opening a session. Before the tooling PR lands, use `agent-memory`. After it lands, prefer `pivot/2027-2127`. A checkout of an older branch cannot discover new instructions by itself. If switching to a branch without the helper, copy `scripts/session.mjs` to a temporary file before switching and run that copy from the new checkout root. Preserve the printed memory SHA. Never start a product branch from the memory snapshot.

## Start automatically

1. Run `node scripts/session.mjs read` in the city2127 checkout. It fetches the separate `agent-memory` branch even in a single-branch checkout. Keep the printed memory SHA for this session. The branch holds a snapshot of the tooling and the latest note. Use the live product or task branch for code.
2. Compare the note with local edits, remote pivot and task SHAs, and the relevant GitHub PRs, including open drafts. Check merge state, base and head. A merged PR may be squash-merged. Start fresh work from current pivot. For dependent work on a pending PR, preserve the dependency on a separate task branch and identify it to rex. Never treat a target, passing CI or a note as merge permission.
3. Read the relevant art or technical references and the latest user attachments. Retrieve a named screenshot with `git show <memory-sha>:artifacts/<task>/<name>.jpg > /tmp/reference.jpg`. Use the recorded capture settings to reproduce missing views. If Git access fails, try the GitHub connector for the same branch and file. Report stale or inaccessible context, continue independent work and avoid overwriting unseen notes.
4. In Cloud, rex handles Gemini. Inspect any supplied target against the matching baseline and translate it into achievable changes inside the performance budget. When waiting for a target, give rex the exact reference and copy-ready English prompt as needed. Resume straight from an attached target when the request authorizes implementation.

## Checkpoint automatically

At significant review or blocked milestones and before ending a working session, push intended code to its review branch and record the verified PR and SHA. Keep unfinished local changes clearly identified. An interrupted session can resume only from published checkpoints. Read-only questions need no write.

Start with `git show <memory-sha>:CURRENT_STATE.md > /tmp/city-note.md`. Update the four sections below, keeping other pending tasks and owner decisions. Preserve history via Git. Use a concise project summary and durable references. Exclude credentials, chat transcripts and private attachments. Keep original images and videos outside Git. For approved project records, publish selected JPEGs with `scripts/publish-evidence.mjs` and use stable video links when available. Otherwise record the route, options, times, tool and known caveats.

- **## Work** — task, repository, branch, base, exact pushed SHA, PR, checks and pending work.
- **## Decisions** — rex's feedback, approved and rejected directions, open questions, separate merge status.
- **## Evidence** — reference paths, test results, budget, reproducible capture recipe, limitations and relevant files.
- **## Next** — first concrete action, inputs already supplied and any genuine dependency.

Run `node scripts/session.mjs save <memory-sha> /tmp/city-note.md` from the repo root. Append any newly published JPEG paths as individual arguments. This commits the specified files directly to the dedicated memory branch. The current checkout and its staging area stay separate. Verify the result with another read. If someone wrote first, re-read, reconcile both changes and retry from the new SHA. For denied writes, keep the note locally and report the failed checkpoint. Never force push or merge the memory branch.

To inspect earlier checkpoints use `git log origin/agent-memory -- CURRENT_STATE.md` and `git show <revision>:CURRENT_STATE.md`. The workflow runs through repository instructions at agent entry and checkpoints. There is no background process on sudden session termination.
