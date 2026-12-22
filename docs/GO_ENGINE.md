# Go engine

## Fixed handicap

The placement order follows [GTP version 2 draft 2, section 4.1.1](https://www.lysator.liu.se/~gunnar/gtp/gtp2-spec-draft2/gtp2-spec.html). Read the corner column from left to right for two through four stones. Five adds the center. Six uses four corners and the horizontal pair. Eight adds the vertical pair to six. Seven and nine add the center to six and eight respectively.

| Board | Corners | Horizontal | Vertical | Center |
| --- | --- | --- | --- | --- |
| 9 | C3 G7 C7 G3 | C5 G5 | E3 E7 | E5 |
| 13 | D4 K10 D10 K4 | D7 K7 | G4 G10 | G7 |
| 19 | D4 Q16 D16 Q4 | D10 Q10 | K4 K16 | K10 |

White plays first after fixed placement. The initial position key includes every handicap stone. Handicap does not change komi. New games default to 6.5 unless explicitly configured. Imported records without KM retain the parser default of zero. Export includes HA, explicit AB and PL for handicap games.

## Repetition regression

On 9×9, start from empty and alternate at row-major indices 3, 0, 11, 2, 6, 10, 8, 5, 16, 15, 75, 72, 65, 74, pass, 64. Three independent ko shapes now exist. Play 1, 7, 73, 2, 6. White at 74 would recreate the complete starting position of this cycle and must be rejected. This fixture builds its own history through legal play. The separate older injected-history test isolates the lookup condition.

## Traversal and scoring
Each point is row × width + column, starting at the upper left. Neighbors respect row boundaries. A Set doubles as the traversal queue and visited set. Separate sets deduplicate liberties and bordering colors. The move transaction copies cells, removes adjacent opponent groups without liberties, then tests self-capture and positional superko. A rejected move leaves the parent intact.

Exact board strings avoid hash collisions. For N cells and H prior positions the worst case comparison cost is O(NH). Passes bypass repetition checks. Two passes pause play for a shared dead-group selection. Both players review the displayed area and confirm together. Undo to resume a dispute. Each live stone counts one, single-color empty regions count for their border color and White receives komi. Mixed and unbordered regions count for neither side. Life and death require human judgment. This is a custom area ruleset.
