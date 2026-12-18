# Decisions
- Share one engine across browser and server to keep capture and repetition behavior consistent.
- Store authored paths as arrays with common prefixes. Prefix filtering accepts multiple solutions and chooses the first authored reply. A custom SGF reader keeps the tree shape directly usable for teaching. Revisit a mature parser before broad interoperability claims.
- Keep exercise snapshots in lessons so historical attempts reference stable content. Normalize reusable collections when cross-lesson editing is added.
- Use a single room authority. Redis alone would not serialize conflicting writes across replicas. Define ownership or transactional version checks first.
- Pin patched deepmerge-ts and effect versions through npm overrides for Prisma 6. Recheck when upgrading Prisma.
