# KSTN Program Management

This context manages student evidence-backed achievements and their use in KSTN programme applications and evaluations.

## Achievement intake

**Achievement**:
A reusable, student-owned record that has been submitted for review. A new intake flow does not create an Achievement while the student is still preparing or reviewing extracted data.
_Avoid_: AI result, upload, intake item

**Evidence File**:
An immutable file uploaded by a student to substantiate one Achievement. The file remains separate from extracted or student-corrected metadata.
_Avoid_: attachment record, OCR document

**Achievement Intake Batch**:
A temporary group of Evidence Files submitted together for AI-assisted extraction. It is processing state, not an application and not a collection of draft Achievements.
_Avoid_: achievement batch, application batch

**Extraction Job**:
The retryable processing record for one Evidence File in an Achievement Intake Batch. Completion means extraction is ready for human review; it does not mean an Achievement was created or approved.
_Avoid_: achievement, worker task result

**Achievement Type**:
A backend-owned, configurable business classification with aliases and a versioned attribute schema. The extraction worker consumes the type snapshot attached to its job; it does not define the taxonomy.
_Avoid_: document definition, hard-coded worker category

**Achievement Candidate**:
Provisional metadata inferred from one Evidence File using the job's document-definition catalog or Achievement Type schema. It requires student review and is not yet an Achievement.
_Avoid_: achievement, approved result

**Achievement Source**:
The audit origin of an Achievement: `MANUAL` when metadata was entered by the student, or `AI_ASSISTED` when the student confirmed extracted metadata.
_Avoid_: achievement type, extraction status

**Confirmation**:
The student's idempotent decision to turn one reviewed intake item into a submitted Achievement. Confirmation never implies reviewer approval.
_Avoid_: auto-approval, OCR completion

## Program information

**Entry Cohort Code**:
The immutable `K` code derived from the university entry year, such as `K18` for students who entered in 2022. It is not a calendar year and does not advance over time.
_Avoid_: cohort year, university year, current academic year

**KSTN Program**:
The programme for exactly one Major and one Entry Cohort Code. The pair is unique, so `SE/K18` and `CS/K18` are different Programs, while a second `SE/K18` is invalid.
_Avoid_: faculty-wide programme, yearly duplicate

**Program Enrollment**:
The official, publication-created relationship between one student and one KSTN Program. An application result is not an Enrollment until publication commits the Enrollment side effect.
_Avoid_: application, admission recommendation, unpublished result

**Active Enrollment Count**:
The number of Program Enrollments whose status is Active. Suspended, Removed, Completed, and Withdrawn Enrollments are excluded.
_Avoid_: current applicants, total admitted

**Total Admitted Count**:
The number of distinct students who have ever received a Program Enrollment, including students whose Enrollment is still Active.
_Avoid_: historical rows, former students, application count

**Program Management View**:
A role-scoped view for System Administrators, Faculty Administrators, Major Heads, and KSTN Program Coordinators. It may include Draft, Active, and Inactive Programs only within the viewer's authorized organizational scope.
_Avoid_: stakeholder overview, public program list

**Program Information View**:
A read-only, aggregate view of Active Programs for School Leadership and Academic Affairs at institution scope, and Faculty Leadership at faculty scope. Student curriculum access is a separate read model.
_Avoid_: management list, universal program response

## Criteria and Program Cycles

**Program Cycle**:
An operational execution window for admission, promotion, or completion evaluation linked to a specific KSTN Program and Criteria Set Version.
_Avoid_: evaluation cycle, assessment cycle, scoring cycle

**Criteria Set**:
A named, major-owned or institution-wide rubric definition containing versioned evaluation criteria for KSTN selection.
_Avoid_: scoring rule set, evaluation rule set, criteria package

**Criteria Set Version**:
An immutable or draft version snapshot of a Criteria Set.
_Avoid_: scoring rule set version, criteria version draft

**Criterion**:
A single measurable evaluation dimension (e.g., GPA, English Proficiency, Scientific Research) contained within a Criteria Set Version.
_Avoid_: evaluation criterion, scoring criterion, criterion item

**Criteria Scoring Rule**:
A concrete converted score mapping rule (e.g., metric range or category match) for a Criterion.
_Avoid_: scoring rule, barem rule, evaluation rule

