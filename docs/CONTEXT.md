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
