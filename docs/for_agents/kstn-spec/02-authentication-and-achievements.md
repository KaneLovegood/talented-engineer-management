# KSTN Program Management - Authentication and achievements

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

## 4. Student Account Registration

### 4.1 Input

```text
studentId
institutionalEmail
password
passwordConfirmation
```

Example:

```text
studentId: 23456712
institutionalEmail: 23456712.name@student.iuh.edu.vn
```

### 4.2 Validation rules

The backend must validate all of the following:

1. `studentId` matches the configured IUH student ID format.
2. `institutionalEmail` uses the exact domain `student.iuh.edu.vn`.
3. The email local part begins with the exact `studentId`, followed by a dot.
4. `studentId` is unique.
5. `institutionalEmail` is unique after lowercase normalization.
6. Password satisfies the configured security policy.
7. The client must not be allowed to choose privileged roles.

Recommended email pattern:

```regex
^(\d{8})\.[a-z0-9._-]+@student\.iuh\.edu\.vn$
```

The configured student ID length may be changed later. Do not rely exclusively on a hard-coded eight-digit assumption unless approved by the business owner.

### 4.3 Registration state

A newly registered account must be created as:

```text
PENDING_VERIFICATION
```

### 4.4 Email confirmation

The system must:

1. Generate a cryptographically secure random token.
2. Send the raw token only in the email link.
3. Store only a hash of the token.
4. Associate the token with the user.
5. Set an expiration time.
6. Mark the token as used after successful verification.
7. Invalidate previous active verification tokens when a new link is generated.
8. Rate-limit resend requests.

Successful verification must set:

```text
user.status = ACTIVE
user.emailVerifiedAt = current timestamp
```

### 4.5 Authentication

The login request should use one identifier field:

```json
{
  "identifier": "23456712",
  "password": "secret"
}
```

or:

```json
{
  "identifier": "23456712.name@student.iuh.edu.vn",
  "password": "secret"
}
```

The backend must resolve the account by:

```text
institutionalCode == normalizedIdentifier
OR
institutionalEmail == lowercase(normalizedIdentifier)
```

Do not reveal whether a specific student ID or email exists. Use a generic authentication error.

---

## 5. Achievement Management

### 5.1 Achievement lifecycle

Supported statuses:

```text
DRAFT
PENDING
APPROVED
REJECTED
NEEDS_SUPPLEMENT
```

### 5.2 Minimum achievement fields

```text
id
studentId
achievementTypeId
title
issuer
issuedDate
numericValue
textValue
level
attributesJson
status
createdAt
updatedAt
```

The exact value fields depend on the achievement type.

Examples:

- GPA uses `numericValue`.
- Publication quality may use `level` or an attribute such as `publicationTier`.
- A certificate may use `numericValue`, `certificateType`, and `expiresAt`.

### 5.3 Evidence files

Files must not be stored as an array inside a string field.

Use a generic file entity and relation tables.

Recommended file fields:

```text
id
originalName
storageProvider
storageKey
url
mimeType
sizeBytes
checksum
uploadedByUserId
createdAt
deletedAt
```

Evidence relations should include:

```text
achievementId
fileId
documentType
verificationStatus
```

### 5.4 Editing rules

- A student may freely edit a `DRAFT` achievement.
- A student may edit an achievement in `NEEDS_SUPPLEMENT`.
- An achievement already referenced by a submitted application must not mutate the historical application data.
- The base achievement may change later, but prior application snapshots must remain unchanged.

---

