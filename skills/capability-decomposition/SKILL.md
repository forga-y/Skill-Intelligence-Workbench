---
name: capability-decomposition
version: 1.0.0
domain: skill-research
description: Decompose monolithic Skill instructions into reusable semantic Capabilities, concrete Tool dependencies, and orchestration boundaries.
allowed_tools:
  - repo.snapshot.read
  - gemini.structured.invoke
---

# Capability Decomposition

## 1. Decomposition Criteria
- A Capability expresses WHAT the system accomplishes, independent of Function or Agent implementation.
- Flag workflow state coupling (`workflow_run_id`, stage jumps) mixed inside Skill prose.
- Distinguish atomic operations (Tools) from reusable professional work (Capabilities).
