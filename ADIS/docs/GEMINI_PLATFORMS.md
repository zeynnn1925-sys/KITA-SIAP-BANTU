# Using ADIS Across Gemini Platforms

## Gemini CLI
- Run `gemini` from the ADIS project root so `GEMINI.md` is in project context.
- Register local skills with `gemini skills link ./skills` if the installer did not do it.
- Verify discovery with `gemini skills list`.
- Use CLI for local files, scripts, test execution, and authorized database tooling.
- Review every proposed shell command before approving it.

## Gemini Web
- Start a conversation with the content in `prompts/GEMINI_WEB_SYSTEM_PROMPT.md`.
- Provide a minimized dataset or a schema-only sample.
- For large work, ask for a plan and formula definitions first, then process the data in a controlled environment.
- Web chat does not automatically inherit local `GEMINI.md` or skill folders. Supply the relevant instructions and references.

## Google AI Studio
- Use `prompts/AI_STUDIO_BUILD_PROMPT.md` as a starting brief.
- Prototype structured output for analysis plans and report metadata.
- Connect backend functions for deterministic calculations. Do not let the model directly mutate production databases.
- Store API credentials only on the backend.
- Add rate limits, authentication, authorization, logging, and cost controls before production.

## Cross-platform portability
The skill folders use the Agent Skills `SKILL.md` convention. Gemini CLI supports agent skills and can link local skill folders. Gemini Web and AI Studio do not automatically load a local skill directory; pass the needed instructions or build a backend that loads the relevant skill content.
