# Study guide
Trace the snapback fixture in packages/go-engine/game.test.ts. Black captures one stone, then White captures two. A ban on immediate recapture would reject this legal move. Comparing complete positions distinguishes snapback from ko.

Follow replay in packages/sgf. Undo shortens a path and leaves sibling continuations intact. Replay trades CPU for simple branch isolation. Caching positions at branch points could reduce repeated work.

Compare the classroom revision with the engine position history. The revision orders network actions. The history detects repeated board configurations. Neither can replace the other.
