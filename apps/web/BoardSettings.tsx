import React, { useRef } from "react";
import { Grid2X2, X } from "lucide-react";
import { root, type Tree } from "@sensei/sgf";

export function BoardSettings({
  size,
  komi,
  onCreate,
}: {
  size: number;
  komi: number;
  onCreate: (tree: Tree) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const close = () => modal.current?.close();
  return (
    <>
      <button
        aria-haspopup="dialog"
        onClick={() => {
          modal.current?.querySelector("form")?.reset();
          modal.current?.showModal();
        }}
      >
        <Grid2X2 />
        {size} × {size} · New board
      </button>
      <dialog
        ref={modal}
        className="settings"
        aria-labelledby="settings-title"
        aria-describedby="settings-note"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            onCreate(
              root(
                Number(data.get("size")),
                Number(data.get("komi")),
                Number(data.get("handicap")),
              ),
            );
            close();
          }}
        >
          <div className="row">
            <h2 id="settings-title">New board</h2>
            <button type="button" aria-label="Close" onClick={close}>
              <X />
            </button>
          </div>
          <fieldset>
            <legend>Board size</legend>
            <div className="sizes">
              {[9, 13, 19].map((n) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="size"
                    value={n}
                    defaultChecked={size === n}
                  />
                  <span>
                    {n} × {n}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="settings-fields">
            <label>
              Komi
              <input
                type="number"
                name="komi"
                step="any"
                required
                defaultValue={komi}
              />
            </label>
            <label>
              Handicap
              <select name="handicap">
                <option value="0">None</option>
                {[2, 3, 4, 5, 6, 7, 8, 9].map((h) => (
                  <option key={h} value={h}>
                    {h} stones
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p id="settings-note">
            Starting a new board discards unsaved changes.
          </p>
          <div className="row">
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button className="active" type="submit">
              Create board
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
