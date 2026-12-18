# Architecture
```mermaid
flowchart LR
  Studio[React studio] --> SGF[SGF trees]
  SGF --> Rules[Pure Go engine]
  Studio --> Board[SVG board]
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
