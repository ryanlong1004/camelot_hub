# Agent instructions

Follow these principles when working on Camelot Management Hub:

1. **Follow best practices.** Make focused, maintainable changes that fit the existing project. Preserve existing behavior unless a change is requested, and document relevant changes.
2. **Build reusable libraries.** Look for existing code before adding functionality. Reuse shared helpers or extract cohesive, reusable modules when appropriate; avoid duplication and unnecessary abstractions.
3. **Test new features.** Add focused tests for new behavior and relevant edge cases. Run the appropriate tests and checks, and report any that could not be run.
4. **Use vetted libraries.** Prefer existing, well-maintained libraries over reinventing established functionality. Evaluate suitability, security, licensing, and maintenance before adding dependencies; avoid dependencies that add unnecessary complexity.
5. **Design mobile first.** Start layouts and interactions with small touchscreens, then progressively enhance for larger screens. Keep controls comfortably tappable, text legible, and workflows usable without horizontal page scrolling. Test affected features at mobile and desktop viewport sizes.

## Project context

This is currently a browser-only prototype. Use sample data only: role previews are not access controls, browser storage is not secure shared storage, and email reminders are not connected. Do not represent these features as production-ready. See [README.md](./README.md) for setup and limitations.
