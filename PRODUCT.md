# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16 App Router frontend, Django REST Framework backend, Oracle Database 23ai via python-oracledb, and Oracle package `TINKER.PKG_EVALUATION`.

## Users

**Inferred from repository evidence:** primary users are HR/evaluation administrators who configure and operate evaluation cycles, managers and other evaluators who complete assigned reviews, employees who complete self-evaluations and view results, and students who evaluate courses or instructors. Calibration participants and report users are secondary or role-dependent audiences.

## Product Purpose

**Inferred from repository evidence:** provide a managed enterprise workflow for employee performance reviews, 360-degree feedback, and course evaluations. The product should cover cycle setup, forms, assignments, draft and submitted evaluations, Oracle-backed scoring, calibration, result publication, acknowledgment or appeal workflows, and reporting.

## Positioning

The meaningful mechanism is a single managed process spanning Next.js application workflows, Django REST APIs, Oracle domain data, and database package operations for assignment generation, submission, result calculation, calibration, and publication.

## Operating Context

Administrators configure evaluation periods and cycles, forms and rating scales, organizational/course scope, deadlines, relationships, and publishing stages. Evaluators use task-oriented pages to complete assignments. Results may move through calculation, calibration, approval/publication, employee acknowledgment, and appeals.

The repository describes an English/Khmer interface and an Oracle 23ai thin-mode connection to schema `TINKER`.

## Capabilities and Constraints

- Next.js frontend and Next.js API routes act as the browser-facing application/BFF.
- Django/DRF exposes versioned REST endpoints and enforces application permissions.
- Oracle stores the managed domain schema and executes important scoring and workflow operations through `PKG_EVALUATION`.
- Domain Django models commonly use `managed = False` because Oracle owns the tables.
- JWT access and refresh tokens are handled as HTTP-only cookies by the Next.js BFF rather than browser local storage.
- Role- and assignment-based access is required.
- Keep evaluation and cycle terminology consistent with existing code and database concepts.

Open decision: which roles and capabilities are authoritative for each workflow stage should be confirmed against policy and permission implementations.

## Brand Commitments

No binding brand guide or external visual identity was established in the repository; preserve the incumbent interface and product terminology unless a separate design request replaces or redesigns them.

## Evidence on Hand

- Repository README and setup documentation.
- Next.js routes and pages for dashboard, evaluations, results, reports, administration, and calibration.
- Django domain apps for accounts, organization, cycles, forms, evaluations, results, notifications, reports, and audit.
- Oracle schema documentation and `PKG_EVALUATION` wrappers.
- English/Khmer message resources.

The repository should be inspected directly before treating undocumented claims or visual assets as authoritative. No testimonials or deployment claims were confirmed.

## Product Principles

1. Preserve the integrity of cycles, assignments, submissions, and published results.
2. Keep role-specific tasks clear and operational.
3. Treat Oracle package operations and Django permissions as authoritative workflow boundaries.
4. Make completion state, deadlines, and next actions visible.
5. Preserve existing bilingual terminology and existing application behavior during scoped UI work.

## Accessibility & Inclusion

No final accessibility standard or formal conformance commitment was confirmed. Preserve semantic UI, keyboard use, readable contrast, responsive layouts, and the repository's English/Khmer language support until a specific requirement is established.
