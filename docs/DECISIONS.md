# Decisions
- Share one engine across browser and server to keep capture and repetition behavior consistent.
- Keep authored paths in JSON arrays and compile an ordered trie in memory. The first reply is deterministic and alternatives remain selectable. Reject ambiguous terminal prefixes on publication. Preserve historical records without rewriting them.
- Separate practice mode from submission status. A read-only review cursor keeps the learner's working line intact. A stable request identifier scoped to the lesson and learner makes retry safe after a lost response.
- A custom SGF reader keeps the tree shape directly usable for teaching. Revisit a mature parser before broad interoperability claims.
- Keep exercise snapshots in lessons so historical attempts reference stable content. Normalize reusable collections when cross-lesson editing is added.
- Use a single room authority. Redis alone would not serialize conflicting writes across replicas. Define ownership or transactional version checks first.
- Pin patched deepmerge-ts and effect versions through npm overrides for Prisma 6. Recheck when upgrading Prisma.
