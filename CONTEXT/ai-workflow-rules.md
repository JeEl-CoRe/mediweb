## approach 

Build this project incrementally using a spec-driven workflow. Context files define what to build, how to build it, and what the current state of progress is. Always implement against these specs - do not infer or invent behavior from scratch.

## scoping Rules

1. Work on one feature unit or subsystem at a time.
2. Prefer small, verifiable increments over large speculative changes.
3. Do not combine unrelated system boundaries in a single implementation step.

## when to splite the work 

# Split an implementation step if it combines:
1. Ul changes and background task changes
2. Multiple unrelated API routes
3. Behavior that is not clearly defined in the context files

If a change cannot be verified end to end quickly, the scope is too broad - split it.

## Handling Missing Requirements

1. Do not invent product behavior that is not defined in the context files.
2. If a requirement is ambiguous, resolve it in the relevant context file before implementing.
3. If a requirement is missing, add it as an open question in progress-tracker.md before continuing.

## Protected Foundation Components

Do not modify generated third-party foundation components unless explicitly instructed.
This includes:
1. components/ui/* (shadcn/ui components)
2. third-party library internals

These should remain default and reusable.

Project-specific styling, layout changes, and feature logic must be implemented in app-level components instead of modifying foundation components.

Only modify these files when a task explicitly requires it.

## Keeping Docs In Sync

Update the relevant context file whenever implementation changes:
1. System architecture or boundaries
2. Storage model decisions
3. ode conventions or standards
4.  Feature scope
Progress state must reflect the actual state of the implementation, not the intended state.

## Before Moving To The Next Unit

1. The current unit works end to end within its defined scope.
2. No invariant defined in architecture-context.md was violated.
3. progress-tracker.md reflects the completed work.



