# MindFlow prompts

Copy one block into Codex. Replace bracketed values with a module (PRD-01), slice (PRD-01/S01), Git reference or task description. Use the approval prompts only when ready to authorize the actions they name.

## Start or resume

```text
Read docs/PROGRESS.md and check the branch, local changes and latest relevant merge. In five lines, tell me what exists, what is in progress, what is blocked, what to do next and which prompt to use. Flag any mismatch before editing.
```

```text
Resume the active slice from its recorded base. Check its approval and last test against Git. If they agree, continue the first unfinished acceptance case and verify it. If the base or scope differs, show me the conflict first.
```

## Plan a module

```text
$write-prd Revise [module] for [outcome]. Preserve stable IDs and deferred scope. Include one successful journey and one failure case. Summarize changed IDs and unresolved decisions.
```

```text
$grill-module Review PRD-01 against Q21, Q15 and the accepted auth decisions. Ask one blocking question at a time with a recommendation and trade-offs. Record confirmed answers. Stop at scope approval.
```

```text
$plan-module Update the plan for [module]. Map every requirement to a slice, partial outcome or deferral. Preserve completed work. Identify the smallest dependency-ready slice and explain why it comes first.
```

## Deliver a slice

```text
$plan-slice Prepare the tracked brief for [slice] against [base]. Check prerequisites in code, link the brief from PLAN.md and include success, failure and relevant permission or retry cases. Leave it in draft for my review.
```

```text
I approve [slice] as written against [base]. $implement-slice Record approval, work on a dedicated branch and implement only this brief. Run focused tests and verification. Report the diff, results and review findings before publishing.
```

```text
$verify-slice Check [slice] against [base], including local edits. Map each acceptance case to evidence, run the applicable checks and request independent review. Report failures, skipped checks and blockers first.
```

## Ask for a focused second opinion

```text
Delegate to requirements_reader. For [requirement or question], find the latest confirmed decision and cite the relevant PRD and decision log. Give one testable example and flag uncertainty.
```

```text
Delegate to architect. Compare [option A] and [option B] for [decision] against current code and accepted ADRs. Explain migration cost, rollback and the conditions that would change your recommendation.
```

```text
Have change_reviewer independently review [slice] against [base], including uncommitted changes. Return concrete regressions with file, line, impact and a missing test. Keep the review read-only.
```

```text
Have security_reviewer inspect [diff or PR] and its tests. Trace the affected trust boundaries, especially workspace isolation, worker retries, credential exposure and citation access where applicable. Report evidence and verification gaps.
```

## Debug or hand off

```text
Reproduce [failure] using [command or steps]. Expected [behavior]. Find the first failing boundary, add a regression test, fix the cause and rerun the relevant checks. Summarize the evidence.
```

```text
Pause this slice. Update the active entry in docs/PROGRESS.md with the brief, branch, base, latest check, blocker and next action. Give me a one-sentence prompt to resume in a fresh session.
```

## Publish and close

```text
$close-slice Prepare the PR summary for [slice] against [target]. Include requirement IDs, test evidence, migration impact and remaining risks. Show me the summary and stop before publishing.
```

```text
I approve publishing [slice]. Check the complete diff against [target], commit only the reviewed files, push the feature branch and open a draft PR. Return the URL and check status.
```

```text
I approve merging [PR] at [reviewed commit] into [target] and deleting its feature branch. Confirm the head, required checks and reviews first. If clear, merge, verify the result and delete only the merged local and remote feature branch. Preserve unrelated work.
```

```text
$close-slice Confirm [PR] merged into [target]. Reconcile PLAN.md and docs/PROGRESS.md on a follow-up branch. Link the merge evidence, count the slice once and identify the next eligible slice. Show the local tracking diff.
```
