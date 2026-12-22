# SGF subset
The scoped parser follows the [FF4 tree model](https://www.red-bean.com/sgf/). A single UTF-8 Go tree supports square 9, 13 or 19 boards, KM, HA, explicit AB/AW/AE, PL, B/W including empty passes, comments, labels and point markers. Unknown uppercase properties generally round-trip as strings. Export normalizes formatting. Select child indexes to replay a path.

## Storage and limits

Input and serialized output each allow 500,000 UTF-16 code units, 1,000 nodes across the whole tree and 100 nested branch levels below the root. Escaping counts toward output length. Input nesting counts parentheses. Export collapses single-child sequences. Import replays every branch with local rules.

Studio edits copy the modified path and check serialized capacity before replacing the working tree. Navigation only replays the selected path. Saving reparses the complete candidate. A failed write leaves the previous record in place. If loading fails, use Download original to recover the stored text before replacing it.

## Concurrent saves (GS-SGF-004)

Each tab remembers the exact SGF string it loaded or last saved, including null for an absent record. Studio checks this value before prompting for replacement. Confirmation happens outside the lock, so another tab can save while the dialog is open.

When Web Locks are available, Studio requests the exclusive same-origin lock `gosensei:study` for the final comparison and write, including first saves. It reads the current value again immediately before writing. A mismatch stops the save and preserves the working tree. Use the SGF button to export unsaved edits before reloading the latest version.

Without Web Locks, Studio yields after the dialog to let queued updates run and repeats the comparison before writing. This fallback is non-atomic. Two simultaneous writers can both pass the check before either write becomes visible. Locks also cannot coordinate other clients that bypass the lock. Comparing content cannot detect a change followed by restoration of identical text.

## Editing during a save (GS-SGF-005)

Save captures the current immutable tree and serializes it before waiting for the lock. One editor can have only one save pending. Editing and SGF export remain available. A successful write advances the stored baseline to the snapshot that was actually written. Studio reports a fully saved state only if the current tree is the captured tree or serializes to the same SGF.

If the tree changed while waiting, the earlier version remains on disk and the newer edits remain in the editor. Save again to persist them or export the working SGF before reloading. Reloading restores the last successful write.

## Text and validation

Following [FF4 Text](https://www.red-bean.com/sgf/sgf4.html), escaped LF, CR, LFCR and CRLF disappear. Unescaped breaks normalize to LF. Closing brackets and backslashes round-trip through escaping. The reader rejects repeated identifiers, conflicting setup intersections, invalid supported point coordinates, invalid PL, incompatible setup and moves, and multiple values on supported single-value properties. Unknown uppercase properties retain their value lists under the same escape handling.

This is a subset. Collections, rectangular boards, compressed setup ranges, legacy pass coordinates, encoding conversion and ruleset-specific exceptions remain unsupported. Metadata, composed text and property semantics are not exhaustively validated. Classroom transfer has a smaller payload budget.
