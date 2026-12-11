import { useState } from "react";
import { SAVE } from "../content/burrow";
import type { SaveState } from "./useSave";

/** Save my rabbit, at the bottom of the burrow: get a save code, or bring a rabbit over by its code (src/ui/useSave.ts). */
export function SaveBox({ save }: { save: SaveState }) {
  const [typed, setTyped] = useState("");
  // the code box waits behind I HAVE A CODE, so GET A SAVE CODE shows without scrolling the burrow
  const [typing, setTyping] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = (code: string) =>
    navigator.clipboard?.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => {},
    );
  const haveOne = !typing && (
    <button className="save-have" onClick={() => setTyping(true)}>
      {SAVE.haveOne}
    </button>
  );
  return (
    <section className="save-box" aria-label={SAVE.title}>
      <p className="burrow-row-title">{SAVE.title}</p>
      {save.code ? (
        <>
          <p className="save-code-row">
            <span className="save-code">{save.code}</span>
            {navigator.clipboard && (
              <button className="save-copy" onClick={() => copy(save.code!)} aria-label="Copy your save code">
                {copied ? SAVE.copied : SAVE.copy}
              </button>
            )}
          </p>
          <p className="save-words">{SAVE.have}</p>
          {haveOne && <div className="save-buttons">{haveOne}</div>}
        </>
      ) : (
        <>
          <p className="save-words">{SAVE.none}</p>
          <div className="save-buttons">
            <button onClick={save.start} disabled={save.busy}>
              {save.busy ? SAVE.busy : SAVE.get}
            </button>
            {haveOne}
          </div>
        </>
      )}
      {typing && (
        <form
          className="save-use"
          onSubmit={(e) => {
            e.preventDefault();
            save.use(typed);
          }}
        >
          <label>
            {SAVE.other}
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={SAVE.example}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button type="submit" disabled={save.busy || !typed.trim()}>
            {SAVE.use}
          </button>
        </form>
      )}
      {save.error && (
        <p className="save-error" role="alert">
          {save.error}
        </p>
      )}
    </section>
  );
}
