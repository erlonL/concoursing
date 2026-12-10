# Stage 5 Initial Zoom Out — Inventive Catalyst Goldfish

**Mode:** REVIEW

## Finding 1

- **Severity:** Nit
- **Affected Scope:** Evidence and cache; Local services and data protection.
- **False Compromise:** The design gives source bodies and threads no automatic expiry and plans no automatic backup deletion so past answers remain inspectable. It applies indefinite retention uniformly, although caches, unreferenced run artifacts, cited evidence, and learner-authored threads have different durability needs. Preserving a citation across normal restarts does not require keeping every derived or redundant record forever; the current choice trades away bounded storage and data minimization without defining a limit or cleanup path.
- **Proposed Resolution:** Apply **Segmentation** to storage lifecycle. Keep a source snapshot while a retained thread or result cites it; give regenerable answer-cache entries and unreferenced research artifacts an explicit expiry; define backup rotation and user-controlled archive/deletion for old threads and their evidence. Preserve citation metadata and content hashes when a full body is removed, and make the UI state when a passage can no longer be inspected or must be fetched again.
- **Secondary Liabilities:** Lifecycle rules and reference checks add implementation work. Expiring a snapshot or rotating backups can reduce the ability to inspect older answers or restore to an older point, so expiry and deletion must update or visibly mark affected citations rather than silently breaking them.
