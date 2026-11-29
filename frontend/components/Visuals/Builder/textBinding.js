// Live editing of a code file: each file is a Y.Text named `file:<id>` in the
// visual's room, which the collab server seeds from the file's row and writes
// back to it (keystone/collab/visualFiles.js). YQ binds the same texts.
//
// This is y-monaco without the remote carets. y-monaco imports the
// `monaco-editor` package itself, which the builder doesn't bundle: its Monaco
// comes from the self-hosted loader (MonacoPythonEditor).

/**
 * Keeps a Monaco editor and a Y.Text in step, both ways.
 *
 * @param {import("yjs").Text} text
 * @param {object} editor - The Monaco editor instance from `onMount`.
 * @returns {() => void} Unbinds.
 */
export function bindEditorToText(text, editor) {
  const model = editor.getModel();
  // Tags this binding's own transactions so it doesn't apply them twice.
  const origin = {};
  let applyingRemote = false;

  const edit = (start, end, newText) => {
    const from = model.getPositionAt(start);
    const to = model.getPositionAt(end);
    model.applyEdits([
      {
        range: {
          startLineNumber: from.lineNumber,
          startColumn: from.column,
          endLineNumber: to.lineNumber,
          endColumn: to.column,
        },
        text: newText,
      },
    ]);
  };

  applyingRemote = true;
  model.setValue(text.toString());
  applyingRemote = false;

  const onText = (event, transaction) => {
    if (transaction.origin === origin) return;
    applyingRemote = true;
    // Applied op by op, so each index is into the model as it now stands.
    let index = 0;
    for (const op of event.delta) {
      if (op.retain) {
        index += op.retain;
      } else if (op.insert) {
        edit(index, index, op.insert);
        index += op.insert.length;
      } else if (op.delete) {
        edit(index, index + op.delete, "");
      }
    }
    applyingRemote = false;
  };

  const onModel = model.onDidChangeContent((event) => {
    if (applyingRemote) return;
    // Offsets are into the model before this event, so apply from the end.
    const changes = [...event.changes].sort((a, b) => b.rangeOffset - a.rangeOffset);
    text.doc.transact(() => {
      for (const change of changes) {
        if (change.rangeLength) text.delete(change.rangeOffset, change.rangeLength);
        if (change.text) text.insert(change.rangeOffset, change.text);
      }
    }, origin);
  });

  text.observe(onText);
  return () => {
    text.unobserve(onText);
    onModel.dispose();
  };
}

/**
 * Replaces a Y.Text's content with `next`, as one edit over the part that
 * differs, so a collaborator's caret outside it stays put. For whole-file
 * rewrites like the Parameters tab's edits to the declaration.
 */
export function replaceText(text, next) {
  const current = text.toString();
  if (current === next) return;
  let start = 0;
  while (start < current.length && current[start] === next[start]) start += 1;
  let end = 0;
  while (
    end < current.length - start &&
    end < next.length - start &&
    current[current.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end += 1;
  }
  text.doc.transact(() => {
    text.delete(start, current.length - start - end);
    text.insert(start, next.slice(start, next.length - end));
  });
}
