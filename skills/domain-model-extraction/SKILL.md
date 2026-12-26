---
name: domain-model-extraction
version: 1.0.0
domain: skill-research
description: Extract domain entities, invariants, and business rules from Skill instructions with strict separation of facts and inferences.
allowed_tools:
  - repo.snapshot.read
  - gemini.structured.invoke
---

# Domain Model Extraction

## 1. Extraction Protocol
1. Identify core domain nouns and state-machine invariants.
2. List explicit constraints declared in the source Skill.
3. Place direct textual citations under `facts` and architectural interpretations under `inferredConclusions`.
4. Mark ambiguous or underspecified assumptions under `uncertainties`.
