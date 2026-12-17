# Text review

Import `TextDiff`, `textChanges`, `VersionList`, `SelectionToolbar`,
`ProposalBar` and `ContextChip` from `@constructive-io/ui/text-review`.
The `@constructive/text-review` registry block installs the same presentational
components as editable source. Storybook: **Blocks / Text review**.

`TextDiff` accepts `before`, `after`, `granularity` (words, sentences, lines),
and `view` (inline, unified, split). Changed runs optionally call `onKeep` and
`onDiscard` with a `TextChange`. Offsets use UTF-16, like DOM and CodeMirror
selections. A host can undo one change in the after text with:

```ts
after.slice(0, change.afterStart) + change.before +
  after.slice(change.afterStart + change.after.length)
```

Diff calculation is bounded for unrelated large documents; when it reaches
the bound the whole document is one change. Movement is shown as removal and
addition, not inferred as a move. No HTML from the documents is executed.

The host owns documents, storage, selection positioning, model calls, and
review decisions. `SelectionToolbar` accepts children and positioning style;
`ContextChip` has optional click/remove callbacks and a changed indicator.
`ProposalBar` has accept/reject/retry callbacks, pending and disabled states,
and an optional alternatives pager. `VersionList` takes immutable row data,
selected IDs, selection, star and restore callbacks; modifier-click extends
selection. It does not fetch, mutate, persist or run an agent.
