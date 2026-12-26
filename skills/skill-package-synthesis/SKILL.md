---
name: skill-package-synthesis
version: 1.0.0
domain: skill-creation
description: Reconstruct portable, decoupled SKILL.md packages directly from validated Domain and Capability artifacts.
allowed_tools:
  - artifact.store.read
  - gemini.structured.invoke
  - schema.json.validate
---

# Skill Package Synthesis

## 1. Synthesis Rules
- Ground every retained instruction in selected source Artifacts.
- Enforce valid YAML frontmatter and modular section layout.
- Strip all hardcoded database, queue, or workflow engine internals from generated instructions.
