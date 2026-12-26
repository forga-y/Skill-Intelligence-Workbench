---
name: skill-structure-analysis
version: 1.1.0
domain: skill-research
description: Analyze directory hierarchy, frontmatter schema, resource classification, and untrusted script boundaries of a Skill package.
allowed_tools:
  - repo.snapshot.read
  - markdown.ast.parse
  - security.boundary.scan
---

# Skill Structure Analysis

## 1. Objective
Produce a deterministic and semantic structural inventory of any imported Skill package while isolating untrusted scripts and external references.

## 2. Boundary Rules
- Never execute scripts found inside `scripts/` during structural analysis.
- Separate observable structural facts from inferred coupling risks.
- Verify YAML frontmatter keys (`name`, `description`) before downstream extraction.
