import { type Db, ObjectId } from 'mongodb';

export function toUserIdFilter(rawId: unknown): Record<string, unknown> {
  if (rawId instanceof ObjectId) {
    return { _id: { $in: [rawId, rawId.toHexString()] } };
  }
  if (
    typeof rawId === 'string' &&
    ObjectId.isValid(rawId) &&
    new ObjectId(rawId).toHexString() === rawId.toLowerCase()
  ) {
    return { _id: { $in: [new ObjectId(rawId), rawId] } };
  }
  return { _id: rawId };
}

export interface Tier3MigrationStats {
  usersEmbeddedStudentProfile: number;
  usersMergedStaffProfile: number;
  facultiesEmbeddedMajors: number;
  programsEmbeddedClasses: number;
  enrollmentsEmbeddedProgressions: number;
  achievementsEmbeddedHistories: number;
  usersBackfilledLockRevision: number;
  scoringSetsEmbeddedAccessRequests: number;
  scoringSetsEmbeddedComments: number;
}

async function collectionExists(db: Db, name: string): Promise<boolean> {
  const found = await db.listCollections({ name }, { nameOnly: true }).toArray();
  return found.length > 0;
}

export const TIER3_OBSOLETE_COLLECTIONS = [
  'students',
  'staff_profiles',
  'delegations',
  'user_role_assignments',
  'majors',
  'program_classes',
  'enrollment_progression_history',
  'achievement_histories',
  'student_submission_locks',
  'scoring_set_access_requests',
  'scoring_comments',
] as const;

export async function runTier3Consolidation(db: Db, apply: boolean): Promise<Tier3MigrationStats> {
  const stats: Tier3MigrationStats = {
    usersEmbeddedStudentProfile: 0,
    usersMergedStaffProfile: 0,
    facultiesEmbeddedMajors: 0,
    programsEmbeddedClasses: 0,
    enrollmentsEmbeddedProgressions: 0,
    achievementsEmbeddedHistories: 0,
    usersBackfilledLockRevision: 0,
    scoringSetsEmbeddedAccessRequests: 0,
    scoringSetsEmbeddedComments: 0,
  };

  const usersCol = db.collection<Record<string, any>>('users');

  // A1. Embed students -> users.studentProfile
  if (await collectionExists(db, 'students')) {
    const legacyStudents = await db.collection('students').find().toArray();
    for (const s of legacyStudents) {
      if (!s.accountId) {
        continue;
      }
      const studentProfile = {
        fullName: s.fullName,
        majorId: s.majorId,
        cohort: s.cohort,
        studentCode: s.studentCode,
        ...(s.phone !== undefined ? { phone: s.phone } : {}),
        ...(s.dateOfBirth !== undefined ? { dateOfBirth: s.dateOfBirth } : {}),
        ...(s.placeOfBirth !== undefined ? { placeOfBirth: s.placeOfBirth } : {}),
        ...(s.className !== undefined ? { className: s.className } : {}),
        ...(s.gender !== undefined ? { gender: s.gender } : {}),
        ...(s.specialization !== undefined ? { specialization: s.specialization } : {}),
        publishedFields: Array.isArray(s.publishedFields) ? s.publishedFields : [],
      };
      if (apply) {
        const res = await usersCol.updateOne(toUserIdFilter(s.accountId), {
          $set: { studentProfile },
        });
        if (res && res.matchedCount === 0) {
          continue;
        }
      }
      stats.usersEmbeddedStudentProfile += 1;
    }
  }

  // A2. Merge staff_profiles -> users.{phone, dateOfBirth}
  if (await collectionExists(db, 'staff_profiles')) {
    const legacyStaff = await db.collection('staff_profiles').find().toArray();
    for (const st of legacyStaff) {
      if (!st.userId) {
        continue;
      }
      const patch: Record<string, unknown> = {};
      if (st.phone !== undefined) {
        patch.phone = st.phone;
      }
      if (st.dateOfBirth !== undefined) {
        patch.dateOfBirth = st.dateOfBirth;
      }
      if (Object.keys(patch).length > 0) {
        if (apply) {
          const res = await usersCol.updateOne(toUserIdFilter(st.userId), { $set: patch });
          if (res && res.matchedCount === 0) {
            continue;
          }
        }
        stats.usersMergedStaffProfile += 1;
      }
    }
  }

  // B1. Embed majors -> organizational_units.majors[]
  if (await collectionExists(db, 'majors')) {
    const legacyMajors = await db.collection('majors').find().toArray();
    const byFaculty = new Map<string, any[]>();
    for (const m of legacyMajors) {
      if (!m.facultyCode) {
        continue;
      }
      const list = byFaculty.get(m.facultyCode) ?? [];
      list.push({
        _id: String(m._id),
        code: m.code,
        name: m.name,
        isActive: m.isActive !== false,
      });
      byFaculty.set(m.facultyCode, list);
    }
    const facultiesCol = db.collection<Record<string, any>>('organizational_units');
    for (const [facultyCode, incoming] of byFaculty) {
      const faculty = await facultiesCol.findOne(
        { code: facultyCode },
        { projection: { _id: 1, majors: 1 } },
      );
      if (!faculty) {
        continue;
      }
      const byCode = new Map<string, any>();
      for (const existing of faculty.majors ?? []) {
        byCode.set(existing.code, existing);
      }
      for (const item of incoming) {
        if (!byCode.has(item.code)) {
          byCode.set(item.code, item);
        }
      }
      if (apply) {
        await facultiesCol.updateOne(
          { _id: faculty._id },
          { $set: { majors: Array.from(byCode.values()) } },
        );
      }
      stats.facultiesEmbeddedMajors += 1;
    }
  }

  // B2. Embed program_classes -> programs.classes[]
  if (await collectionExists(db, 'program_classes')) {
    const legacyClasses = await db.collection('program_classes').find().toArray();
    const byProgram = new Map<string, any[]>();
    for (const cls of legacyClasses) {
      if (!cls.programId) {
        continue;
      }
      const { programId: _pid, ...embedded } = cls;
      const list = byProgram.get(cls.programId) ?? [];
      list.push(embedded);
      byProgram.set(cls.programId, list);
    }
    const programsCol = db.collection<{ _id: string; classes?: any[] }>('programs');
    for (const [programId, incoming] of byProgram) {
      const program = await programsCol.findOne(
        { _id: programId },
        { projection: { _id: 1, classes: 1 } },
      );
      if (!program) {
        continue;
      }
      const byId = new Map<string, any>();
      for (const existing of program.classes ?? []) {
        byId.set(String(existing._id), existing);
      }
      for (const item of incoming) {
        if (!byId.has(String(item._id))) {
          byId.set(String(item._id), item);
        }
      }
      if (apply) {
        await programsCol.updateOne(
          { _id: programId },
          { $set: { classes: Array.from(byId.values()) } },
        );
      }
      stats.programsEmbeddedClasses += 1;
    }
  }

  // B3. Embed enrollment_progression_history -> program_enrollments.progressionHistory[]
  if (await collectionExists(db, 'enrollment_progression_history')) {
    const legacyHistory = await db.collection('enrollment_progression_history').find().toArray();
    const byEnrollment = new Map<string, any[]>();
    for (const row of legacyHistory) {
      if (!row.enrollmentId) {
        continue;
      }
      const { enrollmentId: _eid, ...embedded } = row;
      const list = byEnrollment.get(row.enrollmentId) ?? [];
      list.push(embedded);
      byEnrollment.set(row.enrollmentId, list);
    }
    const enrollmentsCol = db.collection<{ _id: string; progressionHistory?: any[] }>(
      'program_enrollments',
    );
    for (const [enrollmentId, incoming] of byEnrollment) {
      const enrollment = await enrollmentsCol.findOne(
        { _id: enrollmentId },
        { projection: { _id: 1, progressionHistory: 1 } },
      );
      if (!enrollment) {
        continue;
      }
      const byId = new Map<string, any>();
      for (const existing of enrollment.progressionHistory ?? []) {
        byId.set(String(existing._id), existing);
      }
      for (const item of incoming) {
        if (!byId.has(String(item._id))) {
          byId.set(String(item._id), item);
        }
      }
      if (apply) {
        await enrollmentsCol.updateOne(
          { _id: enrollmentId },
          { $set: { progressionHistory: Array.from(byId.values()) } },
        );
      }
      stats.enrollmentsEmbeddedProgressions += 1;
    }
  }

  // C1. Embed achievement_histories -> student_achievements.histories[]
  if (await collectionExists(db, 'achievement_histories')) {
    const legacyHistories = await db.collection('achievement_histories').find().toArray();
    const byAchievement = new Map<string, any[]>();
    for (const row of legacyHistories) {
      if (!row.achievementId) {
        continue;
      }
      const { achievementId: _aid, ...embedded } = row;
      const list = byAchievement.get(row.achievementId) ?? [];
      list.push(embedded);
      byAchievement.set(row.achievementId, list);
    }
    const achievementsCol = db.collection<{ _id: string; histories?: any[] }>(
      'student_achievements',
    );
    for (const [achievementId, incoming] of byAchievement) {
      const doc = await achievementsCol.findOne(
        { _id: achievementId },
        { projection: { _id: 1, histories: 1 } },
      );
      if (!doc) {
        continue;
      }
      const byId = new Map<string, any>();
      for (const existing of doc.histories ?? []) {
        byId.set(String(existing._id), existing);
      }
      for (const item of incoming) {
        if (!byId.has(String(item._id))) {
          byId.set(String(item._id), item);
        }
      }
      if (apply) {
        await achievementsCol.updateOne(
          { _id: achievementId },
          { $set: { histories: Array.from(byId.values()) } },
        );
      }
      stats.achievementsEmbeddedHistories += 1;
    }
  }

  // C2. Copy student_submission_locks.revision -> users.submissionLockRevision
  if (await collectionExists(db, 'student_submission_locks')) {
    const locks = await db.collection('student_submission_locks').find().toArray();
    for (const lock of locks) {
      if (!lock._id) {
        continue;
      }
      if (apply) {
        const res = await usersCol.updateOne(toUserIdFilter(lock._id), {
          $max: { submissionLockRevision: Number(lock.revision ?? 0) },
        });
        if (res && res.matchedCount === 0) {
          continue;
        }
      }
      stats.usersBackfilledLockRevision += 1;
    }
  }

  // D1. Embed scoring_set_access_requests -> scoring_sets.accessRequests[]
  if (await collectionExists(db, 'scoring_set_access_requests')) {
    const legacyRequests = await db.collection('scoring_set_access_requests').find().toArray();
    const byRuleSet = new Map<string, any[]>();
    for (const row of legacyRequests) {
      if (!row.ruleSetId) {
        continue;
      }
      const { ruleSetId: _rid, ...embedded } = row;
      const list = byRuleSet.get(row.ruleSetId) ?? [];
      list.push(embedded);
      byRuleSet.set(row.ruleSetId, list);
    }
    const scoringSetsCol = db.collection<{ _id: string; accessRequests?: any[] }>('scoring_sets');
    for (const [ruleSetId, incoming] of byRuleSet) {
      const doc = await scoringSetsCol.findOne(
        { _id: ruleSetId },
        { projection: { _id: 1, accessRequests: 1 } },
      );
      if (!doc) {
        continue;
      }
      const byId = new Map<string, any>();
      for (const existing of doc.accessRequests ?? []) {
        byId.set(String(existing._id), existing);
      }
      for (const item of incoming) {
        if (!byId.has(String(item._id))) {
          byId.set(String(item._id), item);
        }
      }
      if (apply) {
        await scoringSetsCol.updateOne(
          { _id: ruleSetId },
          { $set: { accessRequests: Array.from(byId.values()) } },
        );
      }
      stats.scoringSetsEmbeddedAccessRequests += 1;
    }
  }

  // D2. Embed scoring_comments -> scoring_sets.comments[]
  if (await collectionExists(db, 'scoring_comments')) {
    const legacyComments = await db.collection('scoring_comments').find().toArray();
    const byRuleSet = new Map<string, any[]>();
    for (const row of legacyComments) {
      if (!row.ruleSetId) {
        continue;
      }
      const { ruleSetId: _rid, ...embedded } = row;
      const list = byRuleSet.get(row.ruleSetId) ?? [];
      list.push(embedded);
      byRuleSet.set(row.ruleSetId, list);
    }
    const scoringSetsCol = db.collection<{ _id: string; comments?: any[] }>('scoring_sets');
    for (const [ruleSetId, incoming] of byRuleSet) {
      const doc = await scoringSetsCol.findOne(
        { _id: ruleSetId },
        { projection: { _id: 1, comments: 1 } },
      );
      if (!doc) {
        continue;
      }
      const byId = new Map<string, any>();
      for (const existing of doc.comments ?? []) {
        byId.set(String(existing._id), existing);
      }
      for (const item of incoming) {
        if (!byId.has(String(item._id))) {
          byId.set(String(item._id), item);
        }
      }
      if (apply) {
        await scoringSetsCol.updateOne(
          { _id: ruleSetId },
          { $set: { comments: Array.from(byId.values()) } },
        );
      }
      stats.scoringSetsEmbeddedComments += 1;
    }
  }

  if (apply) {
    await usersCol.createIndex(
      { 'studentProfile.studentCode': 1 },
      {
        partialFilterExpression: { 'studentProfile.studentCode': { $type: 'string' } },
        unique: true,
      },
    );
    await db
      .collection('organizational_units')
      .createIndex(
        { 'majors.code': 1 },
        { partialFilterExpression: { 'majors.code': { $type: 'string' } }, unique: true },
      );
    await db.collection('programs').createIndex({ 'classes._id': 1 }, { sparse: true });
  }

  return stats;
}
