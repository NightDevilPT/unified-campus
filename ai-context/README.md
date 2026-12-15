# ai-context

Where the project's instructions and memory for AI assistants live. Read these first. `CLAUDE.md` and `AGENTS.md` must stay in the project root (tools load them from there); everything else for assistants lives in this folder.

| File | What it is |
|---|---|
| [../CLAUDE.md](../CLAUDE.md) | The rule book and the list of existing building blocks (must stay in the project root: Claude Code loads it from there) |
| [MEMORY.md](MEMORY.md) | Project status, decisions, what the user must do by hand, testing notes |
| [../docs/TASKS.md](../docs/TASKS.md) | Task order and progress |
| [../AGENTS.md](../AGENTS.md) | Agent notes (Next.js 16 reminder) |
| [../README.md](../README.md) | How to run the project |
| [../docs/](../docs/) | The four requirement PDFs (database design, product requirements, project overview and build plan, RBAC) |
| [knowledge-graph.json](knowledge-graph.json) | The code knowledge graph (files, functions, imports, communities) built by graphify. Generated: do not edit by hand |

## Refresh the knowledge graph after changing code

graphify keeps its working files in `graphify-out/` (ignored by git). Only the one file above is committed.

```bash
python -m graphify update .                      # AST only, free
cp graphify-out/graph.json ai-context/knowledge-graph.json
```

Query it: `python -m graphify query "<question>"`. If `graphify-out/` is missing (new machine), install with `python -m pip install --user graphifyy` and run `/graphify . --no-viz` once.
