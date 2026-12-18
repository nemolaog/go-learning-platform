# Classroom synchronization
```mermaid
sequenceDiagram
  Teacher->>Server: Create room with size
  Server-->>Teacher: Code and revision 0
  Student->>Server: Join by code
  Server-->>Student: Full snapshot
  Teacher->>Server: Grant moves at revision 0
  Server-->>Student: Snapshot 1
  Student->>Server: Move at revision 1
  Server->>Server: Check membership, permission and legality
  Server-->>Teacher: Snapshot 2
  Student->>Server: Retry revision 1
  Server-->>Student: Current snapshot 2
```
Use Socket.IO auth.key and the action event with op, code, v and optional i, n or sgf. Listen for state and denied. Only the current revision mutates the room. Rejoining restores the latest snapshot during the server lifetime. Classroom permission applies to the room. Private play reserves White for the first guest. Other guests observe. No chat is provided.
