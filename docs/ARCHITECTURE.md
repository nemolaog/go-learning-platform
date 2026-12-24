# Architecture
```mermaid
flowchart LR
  Studio[React studio] --> SGF[SGF trees]
  SGF --> Rules[Pure Go engine]
  Studio --> Board[SVG board]
  Studio --> Training[Practice and read-only review]
  Training --> Exercises
  Training --> Board
  Editor[Teacher editor] --> Exercises
  Studio -->|HTTP| API[NestJS]
  Studio <-->|Socket.IO| Rooms[Room authority]
  Rooms --> Rules
  API --> SGF
  API --> Exercises[Authored exercises]
  Exercises --> Rules
  API --> Prisma --> PostgreSQL
```

```mermaid
erDiagram
  User ||--o{ Class : teaches
  User ||--o{ Membership : joins
  Class ||--o{ Membership : includes
  Class ||--o{ Lesson : publishes
  Lesson ||--o{ Attempt : receives
  User ||--o{ Attempt : submits
  User ||--o{ Record : saves
```

Membership queries constrain student access. Each lesson holds a deadline and a JSONB snapshot of one exercise. Attempts link the learner to the lesson and store the submitted sequence. Record stores a complete SGF string.

## Tsumego

The [training module](TSUMEGO.md) compiles puzzle snapshots in memory. The editor, practice UI and API share the compiler. Pure transitions control board access and review navigation. React handles storage and network effects. PostgreSQL enforces uniqueness for retried homework requests through the existing attempt key.
