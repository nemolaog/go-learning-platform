# Tsumego training

## Snapshots and the solution tree

Lessons retain their existing JSON puzzle snapshot. A puzzle has title, hint, category, level, black and white setup lists, turn (1 for Black or 2 for White) and lines. An omitted size means 9×9. Points run from 0 through 80 in row order from the top left. Each line contains alternating intersections, starting and ending with the learner. Pass and resignation are outside this format.

The shared compiler inserts each line into a trie. Each edge is an intersection. A node owns an insertion-ordered map of children and a terminal flag. Two lines starting with the same moves share nodes until their first difference. Terminal nodes cannot have descendants. The learner may play any authored continuation. The first distinct reply in author order is automatic. When several replies exist, **Opponent reply** replaces only the latest response before the learner continues. The board is replayed from that branch's prefix. Review exposes every complete line in author order.

## Validation and interpretation

The editor checks candidate lines and the publication form checks the full snapshot. The API repeats validation after checking teacher ownership. Limits are 50 lines of at most 81 moves each. The compiler checks the schema, setup uniqueness, overlap, group liberties and player. It replays each line independently through the Go engine, checking boundaries, occupancy, capture, suicide and positional superko for both sides. Empty paths, duplicates, terminal prefix conflicts and endings on the opponent's turn are rejected.

A legal move outside the authored tree records a non-match and leaves the practice position available for another choice. An illegal move records nothing. Intermediate matches trigger a reply without recording an attempt. Only reaching a terminal counts as solved. Authors remain responsible for tactical quality, alternative defenses and completeness. No search or life-and-death proof is performed.

## Practice and review

```mermaid
stateDiagram-v2
  [*] --> Playing
  Playing --> Playing: Legal non-match or continuation
  Playing --> Solved: Terminal match
  Playing --> Reviewing: Solution
  Solved --> Reviewing: Solution
  Reviewing --> Playing: Return to unfinished line
  Reviewing --> Solved: Return to solved line
  Solved --> Playing: Retry
  Reviewing --> Playing: Retry
```

Hints toggle independently. Review holds a separate variation index and step. It opens at the end of the first line. Choosing a variation resets the cursor to the initial setup. Buttons jump to setup, first move, adjacent moves or the end. Each view replays only the selected prefix so captures, turn, last move and repetition history are branch-specific. Review never creates an attempt. Return restores the practice line. Retry starts at setup. Switching exercises creates a fresh session.

## Homework integrity

The submission state is independent of the practice mode. A completed or unmatched learner move starts a pending request. Pending and failed requests lock placement. An explicit retry of a failed submission reuses its line and identifier. Regular Retry starts a new practice run and is disabled while pending. Only a response for the active request in the mounted session can update its status. Failure leaves the position and displays an unconfirmed submission. Success requires the server result to match the expected outcome.

The API checks class membership and uses the stored snapshot. The prefix must be authored, the last move legal, and the result either terminal or a non-match on the final learner edge. The server computes solved independently. New clients send a UUID scoped by student and lesson in the existing attempt primary key. Insert-on-conflict preserves the original attempt on retries. Reusing the identifier with another line fails. Legacy requests without identifiers remain supported without retry deduplication.

Existing history and snapshots are never migrated. Incompatible lessons display a teacher review notice and cannot accept new attempts until replaced with a valid assignment. Answers are visible to clients. Fresh identifiers can create separate attempts. Counts describe guided practice and cannot certify independent performance. Daily history stays in the browser.

## Cost and extensions

For S total authored moves, the trie takes O(S) space and expected O(S) map operations. Validation additionally replays S moves. With N intersections and maximum line length L, the engine's exact history checks can take O(NL) per move. Replaying k moves can take O(Nk²) time and O(Nk) history space. Each render reconstructs a bounded prefix. Larger problems could use cached branch positions. Future reply policies should select only validated child edges and preserve deterministic tests.
