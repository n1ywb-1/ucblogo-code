---
name: session-retrospective
description: "Produce a concise evidence-based retrospective after a coding or workflow session. Use when: the user asks for a session retrospective, uncommitted or unsaved work, defect resolution status, QA/approval status, or an Andon handoff."
---

# Session Retrospective

Use read-only evidence from Git, workflow records, QA reports, and the conversation. Do not infer approvals, stage completion, unsaved editor state, or defect resolution.

## Report

- **Outcome:** completed work and work not completed.
- **Repository state:** branch, HEAD, ahead/behind, staged, unstaged, untracked, and recent commits.
- **Unsaved/uncommitted work:** Git state plus explicit uncertainty about unsaved editor buffers.
- **QA and review:** exact agent requested, verdict, revision/artifact, and whether evidence was recorded.
- **Defects and decisions:** for every defect or process finding, include:
  - **Observed:** what happened;
  - **Resolution status:** resolved, partially resolved, pending, blocked, or none identified;
  - **Work toward resolution:** evidence, diagnosis, repairs, checks, or remaining next action.
- **Andon:** process defects remain stop-the-line findings. If a product defect escaped a passed gate, report both the product escape and the process defect that permitted or failed to detect it.
- **Historical scope:** preserve earlier records unchanged; never retroactively relabel them.
- **Next state:** remaining work, approvals, push/deployment status, and explicit limits.

Official QA/review require their named agents. Owner spot-checks are not substitutes. A report delivered is not stage approval. A test or QA result applies only to its exact artifact/revision.

<!-- Co-authored by GitHub Copilot (MAI Code 2 Flash; reasoning effort unavailable). Scope: concise session-retrospective guidance. -->
