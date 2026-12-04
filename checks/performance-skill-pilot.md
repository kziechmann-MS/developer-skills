# Web performance skill: synthetic reasoning pilot

The skill arm met **16 of 24 evidence checks**, versus **9 of 24** without the
skill. Both arms selected the right main decision in all six runs. The added
value was more complete evidence and validation, not a different first choice.

## What ran

[Three fictional scenarios and their rubric](performance-skill-pilot-cases.json)
were committed in `fc071e3` before running cases. The
[runner](performance-skill-pilot.mjs) sent each task twice per arm in fresh
GitHub Copilot CLI sessions: once control-first and once skill-first. Each
pair got the same task and observations; the skill arm also got the full
`SKILL.md` as methodology in the prompt. No tools were used. The recorded
model was `gpt-5.3-codex`, reasoning effort `low`, on Copilot CLI `1.0.119-3`.
An initial batch was unscored after the CLI auto-updated. The scored results
are the complete rerun with the original CLI version pinned.

This pilot used fictional routes, timings, artifacts and configuration.
It did not use product source, real traces, internal endpoints or customer data.

## Results

Each cell is checks met out of four. The author scored the
[complete scored-batch responses](performance-skill-pilot-results.jsonl)
against the frozen rubric with arm labels removed before scoring. A check
required all of its listed elements.

| Fictional case | Pair | Without skill | With skill | Additional checks met |
|---|---:|---:|---:|---|
| Lending index | 1 | 2 | 3 | Comparator |
| Lending index | 2 | 2 | 3 | Comparator |
| Seed catalog | 1 | 1 | 2 | Outcomes |
| Seed catalog | 2 | 1 | 2 | Outcomes |
| Trail kiosk | 1 | 2 | 3 | Experiment |
| Trail kiosk | 2 | 1 | 3 | Contention, experiment |

Both lending-index skill answers gave the exact merge-base-plus-candidate
alternative instead of relying on the older release. Both seed-catalog skill
answers explicitly kept the timeouts. Both trail-kiosk skill answers required
a verified post-paint boundary for the optional work.

Neither arm met every check. In particular, neither gave the slow trace's
110 ms of slack or made the 85 ms ceiling conditional on the request actually
finishing that much earlier. Neither explicitly included both the decoded-map
and working-navigation checks in the kiosk validation plan.

The predeclared submission rule required all six pairs, correct decisions in
every skill-arm run, wins in at least two different cases, and no losses. The
pilot met that rule with six wins across three cases. This is a small,
author-scored comparison on tasks aimed at the skill's use case. It does not
test automatic skill discovery, compare against another performance specialist,
or establish runtime performance gains or general model uplift.

## Reproduce

Use Node and a signed-in GitHub Copilot CLI that supports the runner's flags.
Use a pinned CLI installation; if using the Windows shim, point
`COPILOT_CLI_DIST_DIR` at the intended local CLI distribution. This command makes
13 inference calls and saves the answers and input digests in a new directory:

```powershell
node .\checks\performance-skill-pilot.mjs gpt-5.3-codex "$env:TEMP\performance-skill-pilot-1"
```

Input SHA-256 digests (LF-normalized):

- `SKILL.md`: `ab2c66aaee2a38efdc9a8cef052ace1e56b071f937bed29c607f3ba2bad58a36`
- Cases and rubric: `4b9bd87b6a301bb230d5fdf4cdf7c742e9d353a9cce240c3c1c0cad69c77f9a6`
