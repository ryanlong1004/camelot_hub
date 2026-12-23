# Agent instructions

Follow these principles when working on Camelot Management Hub:

1. **Follow best practices.** Make focused, maintainable changes that fit the existing project. Preserve existing behavior unless a change is requested, and document relevant changes.
2. **Build reusable libraries.** Look for existing code before adding functionality. Reuse shared helpers or extract cohesive, reusable modules when appropriate; avoid duplication and unnecessary abstractions.
3. **Test new features.** Add focused tests for new behavior and relevant edge cases. Run the appropriate tests and checks, and report any that could not be run.
4. **Use vetted libraries.** Prefer existing, well-maintained libraries over reinventing established functionality. Evaluate suitability, security, licensing, and maintenance before adding dependencies; avoid dependencies that add unnecessary complexity.
5. **Design mobile first.** Start layouts and interactions with small touchscreens, then progressively enhance for larger screens. Keep controls comfortably tappable, text legible, and workflows usable without horizontal page scrolling. Test affected features at mobile and desktop viewport sizes.

## Required issue-first workflow

All agents working on this project must follow this workflow:

1. **Start with a GitHub issue.** Find an existing issue or create one in `ryanlong1004/camelot_hub` before implementing a feature or fix. Record the goal, acceptance criteria, and relevant tests. Avoid duplicate issues.
2. **Work on an issue branch, not `main`.** Start from an up-to-date `main` and name the branch `feat/<issue-number>-<short-description>` or `fix/<issue-number>-<short-description>`. Inspect the worktree first; preserve unrelated changes and do not carry them into the issue branch.
3. **Keep implementation scoped.** Follow the issue's acceptance criteria, reuse existing code and vetted libraries, and test the affected behavior on mobile and desktop.
4. **Submit a linked pull request.** Target `main`, include `Closes #<issue-number>` in the description, and summarize changes, tests, and known limitations. Wait for required checks and review before merging; do not bypass them.
5. **Report status accurately.** Distinguish local changes from published branches and pull requests. If publishing or another required step is unavailable, state the blocker rather than claiming it is complete.

## Project context

This is currently a browser-only prototype. Use sample data only: role previews are not access controls, browser storage is not secure shared storage, and email reminders are not connected. Do not represent these features as production-ready. See [README.md](./README.md) for setup and limitations.
