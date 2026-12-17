# Documentation

Keep the [README](README.md) short. Show what works today, a local example, and where to go next.
Put each detailed task, reference, or explanation in its own page under [docs](docs/README.md).
Link it from the index and from the step where a reader needs it.

Use ASD-STE100 Simplified Technical English as a guide. Aim for about 20 words per instruction and 25 per descriptive sentence.
Use active verbs, everyday words, and one action per step. Put the condition before the action.
Keep exact names, limits, and [glossary terms](docs/glossary.md). Distinguish released features from source changes and proposals.

- Put commands in fenced `sh` blocks. Use inline code for names, paths, and flags.
- Label examples with their language. Show paths in annotated ASCII trees inside `text` blocks.
- Use Mermaid to explain a flow or relationship. State the main point in prose too.
- Check relative links, anchors, diagrams, and examples. Test commands with disposable local data.
- Keep decision history and the files in release archives intact. Check the [packaging guide](docs/packaging.md) before moving a file.
