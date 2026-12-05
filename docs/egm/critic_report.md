# Stage 7: Critic Review

Target: feature specification, lines 1–133. Three independent Luna xhigh Goldfish reviewed design, structure, and style with the local reading list. External URLs were excluded.

  ## Design critic

### Major: Full local stack lacks a cost comparison

The spec chooses Next.js, FastAPI, SQLite, Postgres, SearXNG, Langfuse Lite, and a worker for one learner and 70 questions. It compares agent logic inside Next.js but not simpler storage, search, or tracing choices. Explain the required capability behind each service or stage it after the study flow.

### Major: CLI isolation is too vague in the feature spec

“Restricted environment,” sandbox paths, and designated tools do not establish an enforceable boundary for local CLIs that read untrusted research material. Define OS-level filesystem and network limits, strip secrets, and fail closed when isolation is unavailable. The detailed plan mentions `bubblewrap`; carry the required boundary into the feature spec.

### Major: Source fetch boundary is underspecified

“Allowed public sources” does not state how redirects, DNS changes, private addresses, response type, size, or timeouts are checked. A matching quote alone does not make a source official. Specify an authority registry and destination checks at every fetch step. The detailed plan contains parts of this requirement; expose the invariant in the feature spec.

### Major: Data movement and retention are unspecified

The spec sends question and answer context to hosted providers and keeps threads and full source bodies indefinitely. It does not say what leaves the machine, how provider choice affects that, or how retained threads, evidence, traces, and backups can be deleted.

### Nit: Local annulment evidence is incomplete

The local key image and text show question 30 as `*`, but do not include the key legend. The audit should preserve the official legend and notice passage before freezing scoring.

## Structural critic

### Major: Alternatives cite an author without a decision record

Four alternatives say “Rejected by author” or “The author chose” without a linked issue, discussion, or PR. Remove those attributions or add a decision record. The trade-off rationales are present.

### Nit: Risks and limits lack a heading

Security, failure behavior, and operational limits are dispersed through architecture and journeys. A dedicated section would make them easier to audit. Heading hierarchy and Markdown syntax are otherwise sound.

## Style critic

### Major: Citation scope shifts

The spec alternates between linking “important claims” and the agent’s “claims.” State which factual claims based on external evidence require citations.

### Major: Usage tracking and limit enforcement are conflated

“Records enough usage to cap” does not specify enforcement. State that the service enforces per-run limits and records usage against them.

### Nits: Imprecise workload and phrasing

“About 20,” “top-ranked,” “several agents,” and “shorter operation” do not define comparable bounds. “A bare model response is not enough” and “defined server-side boundary” can be replaced with the concrete behavior already described. Claims that automatic explanations “would” add latency or cost should state that they can.

## Review limits

The local data confirms 70 objective questions, five options each, category counts of 20/10/40, and `*` for question 30. The reviewers did not inspect the official PDF linked on the web.
