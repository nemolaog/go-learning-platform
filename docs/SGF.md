# SGF subset
The scoped parser follows the [FF4 tree model](https://www.red-bean.com/sgf/). A single UTF-8 Go tree supports square 9, 13 or 19 boards, KM, HA, explicit AB/AW/AE, PL, B/W including empty passes, comments, labels and point markers. Unknown uppercase properties generally round-trip as strings. Export normalizes formatting. Select child indexes to replay a path.

Limits are 500,000 characters, 1,000 nodes and 100 nested branch levels. Import replays every branch with the local rules. Unsupported cases include collections, rectangular boards, compressed setup ranges, legacy pass coordinates, encoding conversion and ruleset-specific exceptions. Property semantics and duplicate properties are not exhaustively validated. Classroom transfer has a smaller payload budget.
