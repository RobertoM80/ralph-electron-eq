# Quality Gates and Commands

This file defines the feedback loops and quality gates for this project.
**Do NOT commit if any feedback loop fails. Fix issues first.**

## Feedback Loops

Before committing, run ALL feedback loops:

1. **TypeScript**: `bun run typecheck` (must pass with no errors)
2. **Tests**: `bun run test` (must pass)
3. **Lint**: `bun run lint` (must pass)

## Package Manager

Use bun

## Validation Commands

```bash
# TypeScript check
bun run typecheck

# Run tests (plain "bun test" starts a different test runner)
bun run test

# Lint check
bun run lint

# Build the Windows installer into release/
bun run package
```

## Quality Criteria

- ✅ TypeScript compiles with no errors
- ✅ All tests pass
- ✅ Linting passes
- ✅ Code follows project conventions
- ✅ Changes are properly committed

## Git Commit Guidelines

After completing a task:

1. Run all feedback loops
2. Stage changes: `git add .`
3. Commit with descriptive message: `git commit -m "feat: description of change"`

## Notes

- The best setup blocks commits unless everything passes
- Keep feedback loops fast for quick iteration
