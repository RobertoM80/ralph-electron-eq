# Quality Gates and Commands

This file defines the feedback loops and quality gates for Ralph.
**Do NOT commit if any feedback loop fails. Fix issues first.**

## Feedback Loops

Before committing, run ALL feedback loops:

1. **TypeScript**: `npm run typecheck` (must pass with no errors)
2. **Tests**: `npm run test` (must pass)
3. **Lint**: `npm run lint` (must pass)

## Package Manager

Use bun

## Validation Commands

```bash
# TypeScript check
bun typecheck

# Run tests
bun test

# Lint check
bun lint

# All checks at once (if configured)
bun validate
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
4. Update progress.txt with completion notes

## Notes

- The best setup blocks commits unless everything passes
- Ralph can't declare victory if the tests are red
- Keep feedback loops fast for quick iteration
