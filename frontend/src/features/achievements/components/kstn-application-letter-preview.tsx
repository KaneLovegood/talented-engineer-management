'use client';

import { useMemo } from 'react';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import type {
  ActiveCycle,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { ApplicationFormCriterionList } from '@/features/admission-cycles/components/application-form-criterion-list';
import { buildSubmittedCriterionPreviewItems } from '@/features/admission-cycles/lib/application-form-criterion-preview';
import {
  type ApplicationFormTemplateConfig,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
  extractCriterionCodes,
  fillCriterionPlaceholders,
  fillFormPlaceholders,
  sanitizeHtml,
} from '@/features/admission-cycles/types/application-form-template.types';

interface KstnApplicationLetterPreviewProps {
  achievements: StudentAchievement[];
  applicationForm: Partial<ApplicationFormData>;
  cycle: ActiveCycle;
  readOnly?: boolean;
  selections: Record<string, string[]>;
  submittedAt?: string | null;
}

export function KstnApplicationLetterPreview({
  achievements,
  applicationForm,
  cycle,
  selections,
  submittedAt,
}: KstnApplicationLetterPreviewProps) {
  // Cấu hình mẫu đơn (được tùy chỉnh từ đợt tuyển hoặc mặc định Phụ lục 1)
  const templateConfig: ApplicationFormTemplateConfig = useMemo(() => {
    if (cycle.applicationFormTemplate) {
      return {
        ...DEFAULT_KSTN_TEMPLATE_CONFIG,
        ...cycle.applicationFormTemplate,
        header: {
          ...DEFAULT_KSTN_TEMPLATE_CONFIG.header,
          ...(cycle.applicationFormTemplate.header || {}),
        },
        title: {
          ...DEFAULT_KSTN_TEMPLATE_CONFIG.title,
          ...(cycle.applicationFormTemplate.title || {}),
        },
        recipient: {
          ...DEFAULT_KSTN_TEMPLATE_CONFIG.recipient,
          ...(cycle.applicationFormTemplate.recipient || {}),
        },
        studentFields: {
          ...DEFAULT_KSTN_TEMPLATE_CONFIG.studentFields,
          ...(cycle.applicationFormTemplate.studentFields || {}),
        },
        achievementSections:
          cycle.applicationFormTemplate.achievementSections ||
          DEFAULT_KSTN_TEMPLATE_CONFIG.achievementSections,
        signature: {
          ...DEFAULT_KSTN_TEMPLATE_CONFIG.signature,
          ...(cycle.applicationFormTemplate.signature || {}),
        },
      };
    }
    return DEFAULT_KSTN_TEMPLATE_CONFIG;
  }, [cycle.applicationFormTemplate]);

  // Tạo map id -> achievement hỗ trợ tra cứu không phân biệt hoa/thường
  const achievementMap = useMemo(() => {
    const map = new Map<string, StudentAchievement>();
    for (const item of achievements) {
      if (item?.id) {
        map.set(item.id, item);
        map.set(item.id.toLowerCase(), item);
        map.set(item.id.toUpperCase(), item);
      }
    }
    return map;
  }, [achievements]);

  // Đọc attribute không phân biệt hoa/thường (GPA, gpa, CREDITS_PASSED...)
  // để luôn lấy đúng giá trị sinh viên đã nộp thay vì tên tiêu chí.
  const pickAttr = (attrs: Record<string, any>, keys: string[]): any => {
    for (const key of keys) {
      const val = attrs[key];
      if (val !== null && val !== undefined && val !== '') {
        return val;
      }
    }
    const upperMap = new Map<string, any>();
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== null && v !== undefined && v !== '') {
        upperMap.set(k.toUpperCase(), v);
      }
    }
    for (const key of keys) {
      const val = upperMap.get(key.toUpperCase());
      if (val !== null && val !== undefined && val !== '') {
        return val;
      }
    }
    return undefined;
  };

  const pickAttrBySchemaOrRegex = (
    attrs: Record<string, any>,
    schema: Array<{ key: string; label: string }> | undefined,
    patterns: RegExp[],
  ): any => {
    // 1. Khớp theo key trong attrs
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== null && v !== undefined && v !== '' && patterns.some((p) => p.test(k))) {
        return v;
      }
    }
    // 2. Khớp theo label của trường định nghĩa trong inputSchema / attributesSchema
    if (schema && schema.length > 0) {
      for (const field of schema) {
        if (patterns.some((p) => p.test(field.label) || p.test(field.key))) {
          const val = attrs[field.key];
          if (val !== null && val !== undefined && val !== '') {
            return val;
          }
        }
      }
    }
    return undefined;
  };

  // 1. Kết quả học tập: Chỉ hiển thị số điểm (ví dụ: "GPA: 3.6") hoặc kèm số tín chỉ
  const formatAcademicScore = (
    item: StudentAchievement,
    criterion?: ActiveCycleCriterion,
  ): string => {
    const attrs = (item.attributes || {}) as Record<string, any>;
    const schema = criterion?.inputSchema ?? item.achievementType?.attributesSchema ?? [];

    let gpa = pickAttrBySchemaOrRegex(attrs, schema, [
      /^gpa$/i,
      /^score_avg/i,
      /grade_?point/i,
      /điểm trung bình/i,
      /học lực/i,
      /^score$/i,
    ]);

    let passedCredits = pickAttrBySchemaOrRegex(attrs, schema, [
      /credits?_passed/i,
      /tổng số tín chỉ/i,
      /tổng số tính chỉ/i,
      /tín chỉ tích lũy/i,
      /tín chỉ đạt/i,
      /so_tin_chi/i,
      /total_?credits?/i,
    ]);

    let failedCredits = pickAttrBySchemaOrRegex(attrs, schema, [
      /credits?_failed/i,
      /tín chỉ không đạt/i,
      /tính chỉ không đạt/i,
      /tín chỉ nợ/i,
      /tính chỉ nợ/i,
      /nợ tín chỉ/i,
    ]);

    const isGpaContext =
      /gpa|học lực|điểm trung bình/i.test(criterion?.name ?? '') ||
      /gpa|học lực|điểm trung bình/i.test(item.title ?? '') ||
      /gpa|học lực|điểm trung bình/i.test(item.achievementType?.name ?? '');

    const isCreditContext =
      /tín chỉ|tính chỉ|credits?/i.test(criterion?.name ?? '') ||
      /tín chỉ|tính chỉ|credits?/i.test(item.title ?? '') ||
      /tín chỉ|tính chỉ|credits?/i.test(item.achievementType?.name ?? '');

    if (gpa === undefined && isGpaContext) {
      if (
        item.numericValue !== null &&
        item.numericValue !== undefined &&
        item.numericValue <= 10.0
      ) {
        gpa = item.numericValue;
      } else {
        // Tìm giá trị số trong attrs (ví dụ QUY_TAC_1: "3.6")
        for (const v of Object.values(attrs)) {
          if (v !== null && v !== undefined && v !== '' && !isNaN(Number(v))) {
            const num = Number(v);
            if (num >= 0 && num <= 10.0) {
              gpa = v;
              break;
            }
          }
        }
      }
    }

    if (passedCredits === undefined && isCreditContext) {
      if (attrs.QUY_TAC_1 !== undefined && attrs.QUY_TAC_1 !== '') {
        passedCredits = attrs.QUY_TAC_1;
      }
      if (attrs.QUY_TAC_2 !== undefined && attrs.QUY_TAC_2 !== '') {
        failedCredits = attrs.QUY_TAC_2;
      }
      if (passedCredits === undefined) {
        for (const v of Object.values(attrs)) {
          if (v !== null && v !== undefined && v !== '' && !isNaN(Number(v))) {
            passedCredits = v;
            break;
          }
        }
      }
    }

    const parts: string[] = [];
    if (gpa !== null && gpa !== undefined && gpa !== '') {
      const gpaNum = Number(gpa);
      const gpaStr = !isNaN(gpaNum) ? gpaNum.toFixed(2).replace(/\.00$/, '') : String(gpa);
      parts.push(`GPA: ${gpaStr}`);
    }
    if (passedCredits !== null && passedCredits !== undefined && passedCredits !== '') {
      let credText = `${passedCredits} tín chỉ tích lũy`;
      if (failedCredits !== null && failedCredits !== undefined && Number(failedCredits) > 0) {
        credText += ` (nợ ${failedCredits} TC)`;
      }
      parts.push(credText);
    }

    if (parts.length > 0) {
      return parts.join(' - ');
    }

    if (item.numericValue !== null && item.numericValue !== undefined) {
      return `Điểm: ${item.numericValue}`;
    }

    if (item.textValue?.trim()) {
      return item.textValue.trim();
    }

    if (schema.length > 0) {
      const fieldParts: string[] = [];
      for (const field of schema) {
        const val = attrs[field.key];
        if (val !== null && val !== undefined && val !== '') {
          fieldParts.push(`${field.label}: ${val}`);
        }
      }
      if (fieldParts.length > 0) {
        return fieldParts.join(' - ');
      }
    }

    if (
      item.title &&
      item.title.trim() !== 'Thành tích' &&
      !/^GPA\s*(&|\+)?\s*Số tín chỉ/i.test(item.title.trim())
    ) {
      return item.title.trim();
    }

    return '';
  };

  const formatLanguageScore = (
    item: StudentAchievement,
    criterion?: ActiveCycleCriterion,
  ): string => {
    const attrs = (item.attributes || {}) as Record<string, any>;
    const schema = criterion?.inputSchema ?? item.achievementType?.attributesSchema ?? [];

    const attrScore = pickAttrBySchemaOrRegex(attrs, schema, [
      /certificate_score/i,
      /^score$/i,
      /^diem$/i,
      /điểm/i,
      /^grade$/i,
      /^quy_tac_1$/i,
    ]);
    const certType =
      pickAttrBySchemaOrRegex(attrs, schema, [
        /certificate_type/i,
        /certificatecode/i,
        /loại chứng chỉ/i,
        /tên chứng chỉ/i,
      ]) ?? '';

    let cleanTitle = (item.title || '').trim();
    if (!cleanTitle && certType) {
      cleanTitle = `${certType}`;
    }
    cleanTitle = cleanTitle
      .replace(/^\(?TIENG ANH\)?\s*[-:]?\s*/i, '(Tiếng Anh) ')
      .replace(/^\(?Tiếng Anh\)?\s*[-:]?\s*/i, '(Tiếng Anh) ');

    let scoreStr = '';
    const effectiveNumeric =
      item.numericValue !== null && item.numericValue !== undefined
        ? item.numericValue
        : attrScore !== null &&
            attrScore !== undefined &&
            attrScore !== '' &&
            !isNaN(Number(attrScore))
          ? Number(attrScore)
          : null;
    if (effectiveNumeric !== null) {
      if (cleanTitle.toUpperCase().includes('IELTS') && Number.isInteger(effectiveNumeric)) {
        scoreStr = `${effectiveNumeric}.0`;
      } else {
        scoreStr = `${effectiveNumeric}`;
      }
    } else if (item.textValue?.trim()) {
      scoreStr = item.textValue.trim();
    } else if (typeof attrScore === 'string' && attrScore.trim()) {
      scoreStr = attrScore.trim();
    } else if (item.level?.trim()) {
      scoreStr = item.level.trim();
    }

    if (scoreStr) {
      cleanTitle = cleanTitle
        .replace(new RegExp(`\\s*[-:]?\\s*${scoreStr.replace('.0', '(\\.0)?')}$`, 'i'), '')
        .replace(new RegExp(`\\s*[-:]?\\s*${Math.floor(Number(scoreStr))}$`, 'i'), '')
        .trim();
      return `${cleanTitle} ${scoreStr}`;
    }

    if (
      cleanTitle &&
      !/^chứng chỉ tiếng anh$/i.test(cleanTitle) &&
      !/^chứng chỉ ngoại ngữ$/i.test(cleanTitle)
    ) {
      return cleanTitle;
    }

    return '';
  };

  // 3. Điểm rèn luyện: Chỉ hiển thị số điểm rèn luyện (ví dụ: "85 điểm")
  const formatTrainingScore = (
    item: StudentAchievement,
    criterion?: ActiveCycleCriterion,
  ): string => {
    const attrs = (item.attributes || {}) as Record<string, any>;
    const schema = criterion?.inputSchema ?? item.achievementType?.attributesSchema ?? [];

    let conduct = pickAttrBySchemaOrRegex(attrs, schema, [
      /conduct/i,
      /rèn luyện/i,
      /^drl$/i,
      /^đrl$/i,
      /^score$/i,
    ]);

    if (conduct === null || conduct === undefined || conduct === '') {
      conduct = item.numericValue;
    }

    if (conduct === null || conduct === undefined || conduct === '') {
      if (attrs.QUY_TAC_1 !== null && attrs.QUY_TAC_1 !== undefined && attrs.QUY_TAC_1 !== '') {
        conduct = attrs.QUY_TAC_1;
      } else {
        for (const v of Object.values(attrs)) {
          if (v !== null && v !== undefined && v !== '' && !isNaN(Number(v))) {
            conduct = v;
            break;
          }
        }
      }
    }

    if (conduct !== null && conduct !== undefined && conduct !== '') {
      return `${conduct} điểm`;
    }
    if (item.textValue?.trim()) {
      const numMatch = item.textValue.match(/\b\d+(\.\d+)?\b/);
      return numMatch ? `${numMatch[0]} điểm` : item.textValue.trim();
    }
    if (
      item.title &&
      !/^điểm rèn luyện$/i.test(item.title.trim()) &&
      !/^kết quả rèn luyện/i.test(item.title.trim())
    ) {
      return item.title.trim();
    }
    return '';
  };

  // 4. Thành tích NCKH, học thuật: Hiển thị đầy đủ Giải gì - Cuộc thi gì (Cấp nào), hoặc Bài báo khoa học
  const formatResearchScore = (
    item: StudentAchievement,
    criterion?: ActiveCycleCriterion,
  ): string => {
    const typeCode = item.achievementType?.code?.toUpperCase() || '';
    const attrs = (item.attributes || {}) as Record<string, any>;
    const schema = criterion?.inputSchema ?? item.achievementType?.attributesSchema ?? [];
    const titleUpper = (item.title || '').toUpperCase();

    // 1. Cuộc thi / Giải thưởng
    const rawRank = (
      (pickAttrBySchemaOrRegex(attrs, schema, [
        /award_?rank/i,
        /hang_?giai/i,
        /giai_?thuong/i,
        /rank/i,
        /giải thưởng/i,
        /hạng giải/i,
      ]) ??
        attrs.AWARD_RANK) ||
      attrs.awardRank ||
      attrs.award_rank ||
      attrs.rank ||
      attrs.hangGiai ||
      attrs.hang_giai ||
      attrs.giaiThuong ||
      attrs.giai_thuong ||
      ''
    )
      .toString()
      .trim();

    const rawCompName = (
      (pickAttrBySchemaOrRegex(attrs, schema, [
        /ten_?cuoc_?thi/i,
        /competition_?name/i,
        /cuoc_?thi/i,
        /tên cuộc thi/i,
      ]) ??
        attrs.TEN_CUOC_THI) ||
      attrs.tenCuocThi ||
      attrs.ten_cuoc_thi ||
      attrs.competitionName ||
      attrs.competition_name ||
      attrs.cuocThi ||
      attrs.cuoc_thi ||
      item.title ||
      ''
    )
      .toString()
      .trim();

    const rawScope = (
      (pickAttrBySchemaOrRegex(attrs, schema, [
        /award_?level/i,
        /competition_?scope/i,
        /cap_?to_?chuc/i,
        /pham_?vi/i,
        /cấp tổ chức/i,
        /phạm vi/i,
      ]) ??
        attrs.AWARD_LEVEL) ||
      attrs.awardLevel ||
      attrs.award_level ||
      attrs.competitionScope ||
      attrs.competition_scope ||
      attrs.capToChuc ||
      attrs.cap_to_chuc ||
      attrs.phamVi ||
      attrs.pham_vi ||
      (item.level && item.level !== 'Chưa cập nhật' ? item.level : '') ||
      ''
    )
      .toString()
      .trim();

    const isCompetition =
      typeCode === 'COMPETITION_AWARD' ||
      typeCode.includes('COMPETITION') ||
      titleUpper.includes('GIẢI THƯỞNG') ||
      titleUpper.includes('CUỘC THI') ||
      Boolean(rawRank || (rawCompName && rawScope && rawScope !== 'Hội đồng khoa học'));

    if (isCompetition && (rawRank || rawCompName)) {
      let rankText = '';
      if (rawRank) {
        rankText = String(rawRank).toLowerCase().startsWith('giải') ? rawRank : `Giải ${rawRank}`;
      }

      let competitionName = rawCompName;
      if (
        rankText &&
        competitionName &&
        String(competitionName).toLowerCase().startsWith(String(rankText).toLowerCase())
      ) {
        competitionName = competitionName
          .slice(rankText.length)
          .replace(/^[\s-:–—]+/, '')
          .trim();
      }

      const scopeText = rawScope
        ? String(rawScope).toLowerCase().startsWith('cấp')
          ? `(${rawScope})`
          : `(Cấp ${rawScope})`
        : '';

      const parts: string[] = [];
      if (rankText) {
        parts.push(rankText);
      }
      if (competitionName && competitionName !== 'Giải thưởng cuộc thi') {
        parts.push(competitionName);
      } else if (!rankText) {
        parts.push('Giải thưởng cuộc thi');
      }

      let result = parts.join(' - ');
      if (scopeText) {
        result = `${result} ${scopeText}`;
      }
      return result.trim();
    }

    // 2. Bài báo khoa học
    const pubRank = (
      attrs.PUBLICATION_RANK ||
      attrs.publicationRank ||
      attrs.publication_rank ||
      ''
    )
      .toString()
      .trim();
    const authorRole = Array.isArray(attrs.AUTHOR_ROLE)
      ? attrs.AUTHOR_ROLE.join(', ')
      : (attrs.AUTHOR_ROLE || attrs.authorRole || attrs.author_role || attrs.vaiTro || '')
          .toString()
          .trim();

    const isPublication =
      typeCode === 'SCIENTIFIC_PUBLICATION' ||
      typeCode.includes('PUBLICATION') ||
      titleUpper.includes('BÀI BÁO') ||
      Boolean(pubRank || authorRole || attrs.TEN_BAI_BAO || attrs.paperTitle);

    if (isPublication) {
      const paperTitle = (
        attrs.TEN_BAI_BAO ||
        attrs.paperTitle ||
        attrs.publicationName ||
        (item.title !== 'Bài báo khoa học' ? item.title : '') ||
        ''
      )
        .toString()
        .trim();

      const details: string[] = [];
      if (pubRank) {
        details.push(`Xếp hạng: ${pubRank}`);
      }
      if (authorRole) {
        details.push(`Vai trò: ${authorRole}`);
      }
      if (attrs.TAP_CHI) {
        details.push(`Tạp chí: ${attrs.TAP_CHI}`);
      }

      const detailStr = details.length > 0 ? ` (${details.join(', ')})` : '';
      if (paperTitle) {
        const titlePrefix = String(paperTitle).toLowerCase().startsWith('bài báo')
          ? ''
          : 'Bài báo: ';
        return `${titlePrefix}${paperTitle}${detailStr}`.trim();
      }
      return `Bài báo khoa học${detailStr}`.trim();
    }

    // 3. Fallback: Level and optional valid issuer (filter out default IUH issuer)
    const parts: string[] = [(item.title || '').trim()];
    if (item.level?.trim()) {
      parts.push(
        String(item.level).trim().toLowerCase().startsWith('cấp')
          ? item.level.trim()
          : `Cấp: ${item.level.trim()}`,
      );
    }
    const issuer = item.issuer?.trim();
    if (
      issuer &&
      issuer !== 'Chưa cập nhật' &&
      issuer !== 'Trường Đại học Công nghiệp TP.HCM' &&
      issuer !== 'Ban tổ chức cuộc thi' &&
      issuer !== 'Hội đồng khoa học'
    ) {
      parts.push(`Đơn vị: ${issuer}`);
    }
    return parts.join(' - ');
  };

  const formatAchievementText = (item: StudentAchievement): string => {
    const attrs = (item.attributes || {}) as Record<string, any>;
    if (attrs.TRAINING_HOURS) {
      const typeStr = attrs.TRAINING_TYPE ? ` (${attrs.TRAINING_TYPE})` : '';
      return `${item.title.trim()}: ${attrs.TRAINING_HOURS} giờ${typeStr}`;
    }
    if (attrs.ACTIVITY_TYPE) {
      const lvlStr = attrs.ACTIVITY_LEVEL ? ` (${attrs.ACTIVITY_LEVEL})` : '';
      return `${attrs.ACTIVITY_TYPE}${lvlStr}`;
    }

    let cleanTitle = item.title.trim();
    const details: string[] = [];
    const numStr =
      item.numericValue !== null && item.numericValue !== undefined ? `${item.numericValue}` : null;
    const txtStr = item.textValue?.trim() || null;

    if (numStr && (cleanTitle.endsWith(` - ${numStr}`) || cleanTitle.endsWith(`: ${numStr}`))) {
      cleanTitle = cleanTitle.slice(0, cleanTitle.lastIndexOf(numStr) - 2).trim();
    }

    if (numStr) {
      details.push(`Điểm: ${numStr}`);
    } else if (txtStr) {
      details.push(txtStr);
    }

    if (txtStr && numStr && txtStr !== numStr && !cleanTitle.includes(txtStr)) {
      details.push(txtStr);
    }

    if (item.level?.trim()) {
      const lvl = item.level.trim();
      details.push(lvl.startsWith('Hạng') || lvl.startsWith('Cấp') ? lvl : `Hạng/Cấp: ${lvl}`);
    }

    if (details.length > 0) {
      return `${cleanTitle} (${details.join(', ')})`;
    }
    return cleanTitle;
  };

  // Phân loại thành tích theo 4 nhóm trong đơn
  const categorizedAchievements = useMemo(() => {
    const academic: string[] = []; // Kết quả học tập
    const language: string[] = []; // Chứng chỉ ngoại ngữ
    const training: string[] = []; // Kết quả rèn luyện
    const research: string[] = []; // Thành tích học thuật, nghiên cứu
    const other: Array<{ criterionName: string; text: string }> = [];
    // Formatted values keyed by criterion code (used by the
    // `{{criterion:CODE}}` placeholders assigned in the rule-set form template).
    const perCriterion: Record<string, string[]> = {};
    const handledItemIds = new Set<string>();

    // Duyệt qua từng tiêu chí trong đợt xét tuyển
    (cycle?.criteria || []).forEach((criterion: ActiveCycleCriterion) => {
      const selectedIds =
        selections[criterion.code] ||
        selections[criterion.code.toLowerCase()] ||
        selections[criterion.code.toUpperCase()] ||
        [];
      if (selectedIds.length === 0) {
        return;
      }

      const items = selectedIds
        .map((id) => achievementMap.get(id))
        .filter((a): a is StudentAchievement => Boolean(a));

      if (items.length === 0) {
        return;
      }

      items.forEach((it) => handledItemIds.add(String(it.id).toLowerCase()));

      const cNameUpper = criterion.name.toUpperCase();
      const cCodeUpper = criterion.code.toUpperCase();
      const criterionNameNorm = criterion.name.trim().toLowerCase();
      // Bỏ qua chuỗi rỗng hoặc chuỗi chính là tên tiêu chí (lá đơn phải map
      // giá trị đã nộp, không phải tên tiêu chí).
      const pushIfValue = (arr: string[], val: string) => {
        const norm = (val || '').trim();
        if (!norm || norm.toLowerCase() === criterionNameNorm) {
          return;
        }
        arr.push(norm);
        const key = criterion.code.toUpperCase();
        if (!perCriterion[key]) {
          perCriterion[key] = [];
        }
        if (!perCriterion[key].includes(norm)) {
          perCriterion[key].push(norm);
        }
      };
      const pushOtherValue = (criterionName: string, text: string) => {
        other.push({ criterionName, text });
        const key = criterion.code.toUpperCase();
        const norm = (text || '').trim();
        if (!norm) {
          return;
        }
        if (!perCriterion[key]) {
          perCriterion[key] = [];
        }
        if (!perCriterion[key].includes(norm)) {
          perCriterion[key].push(norm);
        }
      };

      // Kiểm tra nhóm tiêu chí
      if (
        cNameUpper.includes('HỌC TẬP') ||
        cNameUpper.includes('GPA') ||
        cNameUpper.includes('ĐIỂM TRUNG BÌNH') ||
        cNameUpper.includes('HỌC LỰC') ||
        cNameUpper.includes('TÍN CHỈ') ||
        cNameUpper.includes('TÍNH CHỈ') ||
        cCodeUpper.includes('GPA') ||
        cCodeUpper.includes('ACADEMIC') ||
        cCodeUpper.includes('CREDIT')
      ) {
        items.forEach((item) => {
          pushIfValue(academic, formatAcademicScore(item, criterion));
        });
      } else if (
        cNameUpper.includes('NGOẠI NGỮ') ||
        cNameUpper.includes('TIẾNG ANH') ||
        cNameUpper.includes('TOEIC') ||
        cNameUpper.includes('IELTS') ||
        cCodeUpper.includes('LANG') ||
        cCodeUpper.includes('ENG') ||
        cCodeUpper.includes('FOREIGN')
      ) {
        items.forEach((item) => {
          pushIfValue(language, formatLanguageScore(item, criterion));
        });
      } else if (
        (cNameUpper.includes('RÈN LUYỆN') ||
          cNameUpper.includes('ĐRL') ||
          cCodeUpper.includes('DRL') ||
          cCodeUpper.includes('CONDUCT')) &&
        !cNameUpper.includes('CHUYÊN MÔN') &&
        !cCodeUpper.includes('PROFESSIONAL')
      ) {
        items.forEach((item) => {
          const formatted = formatTrainingScore(item, criterion);
          // Chấp nhận điểm rèn luyện từ numericValue, textValue hoặc attributes;
          // chỉ loại khi chuỗi rỗng hoặc chính là tên tiêu chí.
          if (formatted.trim()) {
            pushIfValue(training, formatted);
          } else {
            const fallback = formatAchievementText(item).trim();
            if (fallback && fallback.toLowerCase() !== criterionNameNorm) {
              pushOtherValue(criterion.name, fallback);
            }
          }
        });
      } else if (
        cNameUpper.includes('NGHIÊN CỨU') ||
        cNameUpper.includes('NCKH') ||
        cNameUpper.includes('HỌC THUẬT') ||
        cNameUpper.includes('OLYMPIC') ||
        cNameUpper.includes('GIẢI THƯỞNG') ||
        cNameUpper.includes('SÁNG TẠO') ||
        cNameUpper.includes('CUỘC THI') ||
        cNameUpper.includes('BÀI BÁO') ||
        cCodeUpper.includes('RESEARCH') ||
        cCodeUpper.includes('AWR') ||
        cCodeUpper.includes('COMPETITION') ||
        cCodeUpper.includes('PUBLICATION')
      ) {
        items.forEach((item) => {
          pushIfValue(research, formatResearchScore(item, criterion));
        });
      } else {
        items.forEach((item) => {
          const text = formatAchievementText(item).trim();
          if (text && text.toLowerCase() !== criterionNameNorm) {
            pushOtherValue(criterion.name, text);
          }
        });
      }
    });

    // Fallback cho các achievement đã chọn nhưng không khớp mã tiêu chí trong cycle.criteria
    for (const [codeKey, rawIds] of Object.entries(selections)) {
      for (const rawId of rawIds) {
        const idLower = String(rawId).toLowerCase();
        if (handledItemIds.has(idLower)) {
          continue;
        }
        const item = achievementMap.get(idLower) || achievementMap.get(rawId);
        if (!item) {
          continue;
        }
        handledItemIds.add(idLower);

        const typeCode = (item.achievementType?.code || '').toUpperCase();
        const typeName = (item.achievementType?.name || '').toUpperCase();
        const titleUpper = (item.title || '').toUpperCase();
        const textSearch = `${typeCode} ${typeName} ${titleUpper} ${codeKey.toUpperCase()}`;

        if (
          textSearch.includes('GPA') ||
          textSearch.includes('HỌC TẬP') ||
          textSearch.includes('HỌC LỰC') ||
          textSearch.includes('TÍN CHỈ') ||
          textSearch.includes('TÍNH CHỈ') ||
          textSearch.includes('CREDIT')
        ) {
          const val = formatAcademicScore(item);
          if (val && !academic.includes(val)) {
            academic.push(val);
          }
        } else if (
          textSearch.includes('TIẾNG ANH') ||
          textSearch.includes('NGOẠI NGỮ') ||
          textSearch.includes('TOEIC') ||
          textSearch.includes('IELTS') ||
          textSearch.includes('LANGUAGE')
        ) {
          const val = formatLanguageScore(item);
          if (val && !language.includes(val)) {
            language.push(val);
          }
        } else if (
          textSearch.includes('RÈN LUYỆN') ||
          textSearch.includes('DRL') ||
          textSearch.includes('CONDUCT')
        ) {
          const val = formatTrainingScore(item);
          if (val && !training.includes(val)) {
            training.push(val);
          }
        } else if (
          textSearch.includes('NGHIÊN CỨU') ||
          textSearch.includes('NCKH') ||
          textSearch.includes('GIẢI THƯỞNG') ||
          textSearch.includes('BÀI BÁO') ||
          textSearch.includes('RESEARCH')
        ) {
          const val = formatResearchScore(item);
          if (val && !research.includes(val)) {
            research.push(val);
          }
        } else {
          const val = formatAchievementText(item);
          if (val) {
            other.push({ criterionName: typeName || 'Thành tích khác', text: val });
          }
        }
      }
    }

    return { academic, language, other, research, training, perCriterion };
  }, [cycle?.criteria, selections, achievementMap]);

  // Xử lý ngày nộp đơn (ngày hiện tại hoặc ngày nộp thực tế)
  // Xử lý ngày nộp đơn (ngày hiện tại hoặc ngày nộp thực tế)
  const submitDate = useMemo(() => {
    const date = submittedAt ? new Date(submittedAt) : new Date();
    return {
      day: date.getDate().toString().padStart(2, '0'),
      month: (date.getMonth() + 1).toString().padStart(2, '0'),
      year: date.getFullYear().toString(),
    };
  }, [submittedAt]);

  // Dữ liệu sinh viên dạng thô sạch (không chứa chuỗi dấu chấm thô)
  const rawStudentData = useMemo(() => {
    const formattedDob = applicationForm.dateOfBirth
      ? new Intl.DateTimeFormat('vi-VN').format(new Date(applicationForm.dateOfBirth))
      : '';

    let major = applicationForm.majorName?.trim() || '';
    let spec = applicationForm.specialization?.trim() || '';

    // Xử lý thông minh theo cơ cấu ngành/chuyên ngành:
    // Nếu ngành đang là "Kỹ thuật phần mềm" và chuyên ngành rỗng (do prefill từ chương trình KSTN gán sang),
    // hoặc lớp là DHKTPM... thì sinh viên thuộc Ngành: "Công nghệ thông tin", Chuyên ngành: "Kỹ thuật phần mềm"
    if (
      (major === 'Kỹ thuật phần mềm' || applicationForm.className?.includes('KTPM')) &&
      (!spec || major === 'Kỹ thuật phần mềm')
    ) {
      major = 'Công nghệ thông tin';
      spec = 'Kỹ thuật phần mềm';
    }

    return {
      fullName: applicationForm.fullName?.trim() || '',
      dateOfBirth: formattedDob,
      placeOfBirth: applicationForm.placeOfBirth?.trim() || '',
      studentCode: applicationForm.studentCode?.trim() || '',
      className: applicationForm.className?.trim() || '',
      cohortCode: applicationForm.cohortCode?.trim() || '',
      majorName: major,
      specialization: spec,
      facultyName: applicationForm.facultyName?.trim() || 'Khoa Công nghệ thông tin',
      phone: applicationForm.phone?.trim() || '',
    };
  }, [applicationForm]);

  // Bộ biến động để tự động điền vào các placeholder trong mẫu đơn HTML.
  // Ưu tiên giá trị minh chứng đã nộp (selections); khi chưa có minh chứng thì
  // fallback sang giá trị nhập trong form đăng ký (hồ sơ giấy / prefill) thay vì
  // để trống hoặc hiển thị tên tiêu chí.
  const studentVariables = useMemo(() => {
    const formAcademic = applicationForm.academicResult?.trim() || '';
    const formLanguage = applicationForm.languageCertificate?.trim() || '';
    const formTraining = applicationForm.conductResult?.trim() || '';
    const formResearch = applicationForm.academicAchievements?.trim() || '';

    const academicText =
      categorizedAchievements.academic.length > 0
        ? categorizedAchievements.academic.join(' - ')
        : formAcademic;

    const languageText =
      categorizedAchievements.language.length > 0
        ? categorizedAchievements.language.join('; ')
        : formLanguage;

    // Điểm rèn luyện sinh viên: hiển thị điểm rèn luyện đã format,
    // fallback sang giá trị nhập trong form đăng ký khi chưa có minh chứng.
    const trainingText =
      categorizedAchievements.training.length > 0
        ? categorizedAchievements.training.join('; ')
        : formTraining;

    const researchText =
      categorizedAchievements.research.length > 0
        ? categorizedAchievements.research.join(', ')
        : formResearch;

    return {
      fullName: rawStudentData.fullName,
      dateOfBirth: rawStudentData.dateOfBirth,
      placeOfBirth: rawStudentData.placeOfBirth,
      studentCode: rawStudentData.studentCode,
      className: rawStudentData.className,
      cohortCode: rawStudentData.cohortCode,
      majorName: rawStudentData.majorName,
      specialization: rawStudentData.specialization,
      facultyName: rawStudentData.facultyName,
      phone: rawStudentData.phone,
      academicResult: academicText,
      languageResult: languageText,
      trainingResult: trainingText,
      researchResult: researchText,
      cycleName: cycle.name,
      day: submitDate.day,
      month: submitDate.month,
      year: submitDate.year,
    };
  }, [
    rawStudentData,
    categorizedAchievements,
    cycle.name,
    submitDate,
    applicationForm.academicResult,
    applicationForm.languageCertificate,
    applicationForm.conductResult,
    applicationForm.academicAchievements,
  ]);

  const targetProgramText = useMemo(() => {
    // 1. Xác định ngành / chuyên ngành đăng ký
    const major =
      rawStudentData.specialization || rawStudentData.majorName || applicationForm.majorName || '';

    const cleanMajor = major ? major.replace(/^(ngành|chuyên ngành)\s*/i, '').trim() : '';

    // 2. Xác định khóa sinh viên (ví dụ: K18)
    const cohort =
      rawStudentData.cohortCode ||
      (rawStudentData.className?.match(/K\d+/i)
        ? rawStudentData.className.match(/K\d+/i)![0]
        : '') ||
      (cycle.name?.match(/K\d+/i) ? cycle.name.match(/K\d+/i)![0] : '') ||
      '';
    const formattedCohort = cohort
      ? cohort.toUpperCase().startsWith('K')
        ? cohort.toUpperCase()
        : `K${cohort}`
      : '';

    // 3. Xác định tên chương trình KSTN
    let progName = (cycle.programName || '').trim();
    const isGenericOrMajor =
      !progName ||
      progName.toLowerCase() === 'chương trình kstn' ||
      progName.toLowerCase() === 'kstn' ||
      (cleanMajor && progName.toLowerCase() === cleanMajor.toLowerCase());

    if (isGenericOrMajor) {
      progName = formattedCohort
        ? `Chương trình KSTN ${formattedCohort}`
        : 'Chương trình Kỹ sư Tài năng';
    } else if (!/^chương trình/i.test(progName)) {
      progName = `Chương trình ${progName}`;
    }

    // 4. Ghép với tên ngành có dấu gạch ngang: "Chương trình KSTN K18 - ngành KTPM"
    if (cleanMajor && !progName.toLowerCase().includes(cleanMajor.toLowerCase())) {
      return `${progName} - ngành ${cleanMajor}`;
    }

    return progName;
  }, [
    cycle.programName,
    cycle.name,
    rawStudentData.specialization,
    rawStudentData.majorName,
    rawStudentData.cohortCode,
    rawStudentData.className,
    applicationForm.majorName,
  ]);

  const criterionValueMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [code, texts] of Object.entries(categorizedAchievements.perCriterion)) {
      if (texts.length > 0) {
        map[code] = texts.join('; ');
      }
    }
    return map;
  }, [categorizedAchievements.perCriterion]);

  const submittedCriteriaByCode = useMemo(
    () => new Map(cycle.criteria.map((criterion) => [criterion.code.toUpperCase(), criterion])),
    [cycle.criteria],
  );
  const submittedAchievementsByCode = useMemo(() => {
    const result = new Map<string, StudentAchievement[]>();
    for (const [code, ids] of Object.entries(selections)) {
      result.set(
        code.toUpperCase(),
        ids.flatMap((id) => {
          const achievement = achievementMap.get(id);
          return achievement ? [achievement] : [];
        }),
      );
    }
    return result;
  }, [selections, achievementMap]);

  const renderConfiguredCriterionList = (
    block: NonNullable<ApplicationFormTemplateConfig['blocks']>[number],
    sectionLabel: string,
    showItemTitles: boolean,
    inline = false,
  ) => {
    // Luôn ưu tiên danh sách tiêu chí đã gán trong block ({{criterion:CODE}}) giống
    // như canvas phía giảng viên: chỉ rớt về fallback heuristic khi block không gán
    // mã tiêu chí nào hoặc không có minh chứng đã nộp.
    const assignedCodes = extractCriterionCodes(block.content ?? '');
    if (assignedCodes.length === 0) {
      return null;
    }
    const items = buildSubmittedCriterionPreviewItems(
      assignedCodes,
      submittedCriteriaByCode,
      submittedAchievementsByCode,
    ).filter((item) => item.fields.length > 0);
    if (items.length === 0) {
      return null;
    }
    return (
      <ApplicationFormCriterionList
        sectionLabel={sectionLabel}
        items={items}
        showItemTitles={showItemTitles || (!inline && items.length > 1)}
        hiddenFieldLabels={block.hiddenFieldLabels}
        inline={inline}
      />
    );
  };

  const getBlockLabel = (
    block: NonNullable<ApplicationFormTemplateConfig['blocks']>[number],
    labelKey: string,
    fallback: string,
  ) => {
    const customLabel = block.labels?.[labelKey]?.trim();
    if (customLabel) {
      return customLabel;
    }
    return fallback;
  };

  const withColon = (label: string) => (label.trimEnd().endsWith(':') ? label : `${label}:`);

  const renderBlockHtml = (htmlContent?: string | null) => {
    if (!htmlContent) {
      return '';
    }
    const sanitizedTemplate = sanitizeHtml(htmlContent);
    const normalized = sanitizedTemplate
      .replace(/<u\b[^>]*>(.*?)<\/u>/gi, '<strong>$1</strong>')
      .replace(/<em\b[^>]*>(.*?)<\/em>/gi, '<strong>$1</strong>');
    const filled = fillCriterionPlaceholders(
      fillFormPlaceholders(normalized, studentVariables),
      criterionValueMap,
    );
    return sanitizeHtml(filled);
  };

  // Tự động điền ngày nộp đơn thực tế vào khối địa danh ngày tháng năm
  const formatLocationDate = (rawContent?: string | null) => {
    const defaultDateStr = `Thành phố Hồ Chí Minh, ngày ${submitDate.day} tháng ${submitDate.month} năm ${submitDate.year}`;
    if (!rawContent) {
      return defaultDateStr;
    }

    // 1. Điền các placeholder nếu có {{day}}, {{month}}, {{year}}
    let processed = renderBlockHtml(rawContent);

    // 2. Tự động thay thế nếu còn chuỗi chấm chưa điền ngày (ví dụ "ngày ..... tháng ..... năm 20...")
    processed = processed.replace(
      /ngày\s*(\.{2,}|…+|_|\s)*\s*tháng\s*(\.{2,}|…+|_|\s)*\s*năm\s*(20\.\.\.|20…+|\.{2,}|…+|_|\d{4})?/gi,
      `ngày ${submitDate.day} tháng ${submitDate.month} năm ${submitDate.year}`,
    );

    return processed;
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* A4 Paper Document Preview Container */}
      <article
        id="kstn-application-letter"
        spellCheck={false}
        className="kstn-a4-paper mx-auto w-full max-w-[794px] bg-white p-6 text-slate-900 shadow-xl sm:p-10 print:m-0 print:w-full print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none"
        style={{
          boxSizing: 'border-box',
          fontFamily: '"Times New Roman", Times, serif',
          minHeight: '1123px',
        }}
      >
        {/* Block-based Document Canvas Dynamic Renderer */}
        {templateConfig.blocks && templateConfig.blocks.length > 0 ? (
          templateConfig.blocks.map((block) => (
            <div
              key={block.id}
              style={{
                marginTop: `${block.style.marginTop ?? 0}px`,
                marginBottom: `${block.style.marginBottom ?? 0}px`,
                textAlign: block.style.align,
                fontSize: `${block.style.fontSize}pt`,
                fontWeight: block.style.fontWeight,
                fontStyle: block.style.fontStyle,
                textDecoration: block.style.textDecoration,
              }}
            >
              {/* 1. HEADER_APPENDIX */}
              {block.type === 'HEADER_APPENDIX' && (
                <div className="space-y-0.5">
                  <div
                    className="font-bold tracking-wider uppercase"
                    dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }}
                  />
                  {block.subContent && (
                    <div
                      className="text-[11.5pt] text-slate-700 italic"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.subContent) }}
                    />
                  )}
                </div>
              )}

              {/* 2. TWO_COLUMNS */}
              {block.type === 'TWO_COLUMNS' && (
                <div className="grid grid-cols-12 items-start gap-4 text-center">
                  <div className="col-span-5 leading-tight">
                    <div dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.leftTitle) }} />
                    <div
                      className="mt-0.5 font-bold tracking-tight whitespace-pre-line uppercase"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.leftContent) }}
                    />
                    <div className="mx-auto mt-1 h-[1px] w-28 bg-slate-800" />
                  </div>
                  <div className="col-span-7 leading-tight">
                    <div
                      className="font-bold tracking-tight uppercase"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.rightTitle) }}
                    />
                    <div
                      className="mt-0.5 font-bold"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.rightContent) }}
                    />
                    <div className="mx-auto mt-1 h-[1px] w-36 bg-slate-800" />
                  </div>
                </div>
              )}

              {/* 3. TITLE */}
              {block.type === 'TITLE' && (
                <div className="space-y-1 text-center">
                  <div
                    className="font-bold tracking-wide uppercase"
                    style={{ fontSize: `${block.style.fontSize}pt` }}
                    dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }}
                  />
                  {block.subContent && (
                    <div
                      className="font-bold tracking-wide uppercase"
                      style={{ fontSize: `${Math.max(12, block.style.fontSize - 2)}pt` }}
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.subContent) }}
                    />
                  )}
                </div>
              )}

              {/* 4. RECIPIENT */}
              {block.type === 'RECIPIENT' && (
                <div className="space-y-1">
                  <div dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }} />
                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'facultyName', 'Phòng Đào tạo; Khoa/Viện'))}{' '}
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.facultyName}
                      </strong>
                    </span>
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                </div>
              )}

              {/* 5. CÁC TRƯỜNG THÔNG TIN SINH VIÊN BỐ CỤC CHUẨN GRID (KHÔNG BAO GIỜ BỊ RỚT DÒNG) */}
              {block.type === 'STUDENT_NAME' && (
                <div className="flex items-baseline gap-1">
                  <span className="shrink-0">
                    {withColon(getBlockLabel(block, 'fullName', 'Tôi tên là'))}
                  </span>
                  {rawStudentData.fullName ? (
                    <strong className="font-bold text-slate-950">{rawStudentData.fullName}</strong>
                  ) : null}
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {block.type === 'STUDENT_DOB_POB' && (
                <div className="grid grid-cols-12 items-baseline gap-3">
                  <div className="col-span-6 flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'dateOfBirth', 'Ngày tháng năm sinh'))}
                    </span>
                    {rawStudentData.dateOfBirth ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.dateOfBirth}
                      </strong>
                    ) : null}
                    <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-6 flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'placeOfBirth', 'Nơi sinh'))}
                    </span>
                    {rawStudentData.placeOfBirth ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.placeOfBirth}
                      </strong>
                    ) : null}
                    <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                </div>
              )}

              {block.type === 'STUDENT_CODE_CLASS' && (
                <div className="grid grid-cols-12 items-baseline gap-2.5">
                  <div className="col-span-5 flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'studentCode', 'Mã số sinh viên'))}
                    </span>
                    {rawStudentData.studentCode ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.studentCode}
                      </strong>
                    ) : null}
                    <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-4 flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'className', 'Lớp'))}
                    </span>
                    {rawStudentData.className ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.className}
                      </strong>
                    ) : null}
                    <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-3 flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'cohortCode', 'Khóa học'))}
                    </span>
                    {rawStudentData.cohortCode ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.cohortCode}
                      </strong>
                    ) : null}
                    <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                </div>
              )}

              {block.type === 'STUDENT_MAJOR' && (
                <div className="grid grid-cols-12 items-baseline gap-3">
                  <div className="col-span-6 flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'majorName', 'Ngành'))}
                    </span>
                    {rawStudentData.majorName ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.majorName}
                      </strong>
                    ) : null}
                    <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-6 flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'specialization', 'Chuyên ngành'))}
                    </span>
                    {rawStudentData.specialization ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.specialization}
                      </strong>
                    ) : null}
                    <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                </div>
              )}

              {block.type === 'STUDENT_FACULTY' && (
                <div className="flex items-baseline gap-1">
                  <span className="shrink-0">
                    {withColon(getBlockLabel(block, 'facultyName', 'Khoa/Viện'))}
                  </span>
                  {rawStudentData.facultyName ? (
                    <strong className="font-bold text-slate-950">
                      {rawStudentData.facultyName}
                    </strong>
                  ) : null}
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {block.type === 'STUDENT_PHONE' && (
                <div className="flex items-baseline gap-1">
                  <span className="shrink-0">
                    {withColon(getBlockLabel(block, 'phone', 'Điện thoại liên hệ'))}
                  </span>
                  {rawStudentData.phone ? (
                    <strong className="font-bold text-slate-950">{rawStudentData.phone}</strong>
                  ) : null}
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {/* Tương thích ngược: STUDENT_INFO */}
              {block.type === 'STUDENT_INFO' && (
                <div className="space-y-2 leading-relaxed">
                  <div>
                    Tôi tên là:{' '}
                    <strong className="font-bold text-slate-950">{rawStudentData.fullName}</strong>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1">
                    <div>
                      Ngày tháng năm sinh:{' '}
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.dateOfBirth}
                      </strong>
                    </div>
                    <div>
                      Nơi sinh:{' '}
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.placeOfBirth}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1">
                    <div>
                      Mã số sinh viên:{' '}
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.studentCode}
                      </strong>
                    </div>
                    <div>
                      Lớp:{' '}
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.className}
                      </strong>
                    </div>
                    <div>
                      Khóa học:{' '}
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.cohortCode}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1">
                    <div>
                      Ngành:{' '}
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.majorName}
                      </strong>
                    </div>
                    {rawStudentData.specialization && (
                      <div>
                        Chuyên ngành:{' '}
                        <strong className="font-bold text-slate-950">
                          {rawStudentData.specialization}
                        </strong>
                      </div>
                    )}
                  </div>
                  <div>
                    Khoa/Viện:{' '}
                    <strong className="font-bold text-slate-950">
                      {rawStudentData.facultyName}
                    </strong>
                  </div>
                  <div>
                    Điện thoại liên hệ:{' '}
                    <strong className="font-bold text-slate-950">{rawStudentData.phone}</strong>
                  </div>
                </div>
              )}

              {/* 6. TỪNG DÒNG THÀNH TÍCH TÁCH RIÊNG */}
              {block.type === 'ACHIEVEMENT_ACADEMIC' &&
                renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'academicResult', 'Kết quả học tập'),
                  false,
                )}
              {block.type === 'ACHIEVEMENT_ACADEMIC' &&
                !renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'academicResult', 'Kết quả học tập'),
                  false,
                ) && (
                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'academicResult', 'Kết quả học tập'))}
                    </span>
                    {studentVariables.academicResult ? (
                      <strong className="font-bold text-slate-950">
                        {studentVariables.academicResult}
                      </strong>
                    ) : null}
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                )}

              {block.type === 'ACHIEVEMENT_LANGUAGE' &&
                renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'languageResult', 'Chứng chỉ ngoại ngữ'),
                  false,
                )}
              {block.type === 'ACHIEVEMENT_LANGUAGE' &&
                !renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'languageResult', 'Chứng chỉ ngoại ngữ'),
                  false,
                ) && (
                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(getBlockLabel(block, 'languageResult', 'Chứng chỉ ngoại ngữ'))}
                    </span>
                    {studentVariables.languageResult ? (
                      <strong className="font-bold text-slate-950">
                        {studentVariables.languageResult}
                      </strong>
                    ) : null}
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                )}

              {block.type === 'ACHIEVEMENT_TRAINING' &&
                renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'trainingResult', 'Kết quả rèn luyện sinh viên'),
                  false,
                )}
              {block.type === 'ACHIEVEMENT_TRAINING' &&
                !renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'trainingResult', 'Kết quả rèn luyện sinh viên'),
                  false,
                ) && (
                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(
                        getBlockLabel(block, 'trainingResult', 'Kết quả rèn luyện sinh viên'),
                      )}
                    </span>
                    {studentVariables.trainingResult ? (
                      <strong className="font-bold text-slate-950">
                        {studentVariables.trainingResult}
                      </strong>
                    ) : null}
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                )}

              {block.type === 'ACHIEVEMENT_RESEARCH' &&
                renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'researchResult', 'Thành tích học thuật, nghiên cứu'),
                  false,
                  true,
                )}
              {block.type === 'ACHIEVEMENT_RESEARCH' &&
                !renderConfiguredCriterionList(
                  block,
                  getBlockLabel(block, 'researchResult', 'Thành tích học thuật, nghiên cứu'),
                  false,
                  true,
                ) &&
                (studentVariables.researchResult ? (
                  <div className="leading-relaxed">
                    <span className="font-normal text-slate-900">
                      {withColon(
                        getBlockLabel(block, 'researchResult', 'Thành tích học thuật, nghiên cứu'),
                      )}{' '}
                    </span>
                    <strong className="font-bold text-slate-950">
                      {studentVariables.researchResult}
                    </strong>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">
                      {withColon(
                        getBlockLabel(block, 'researchResult', 'Thành tích học thuật, nghiên cứu'),
                      )}
                    </span>
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                ))}

              {/* Tương thích ngược: ACHIEVEMENT_LIST */}
              {block.type === 'ACHIEVEMENT_LIST' && (
                <div className="space-y-1.5">
                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">Kết quả học tập:</span>
                    {studentVariables.academicResult ? (
                      <strong className="font-bold text-slate-950">
                        {studentVariables.academicResult}
                      </strong>
                    ) : null}
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">Chứng chỉ ngoại ngữ:</span>
                    {studentVariables.languageResult ? (
                      <strong className="font-bold text-slate-950">
                        {studentVariables.languageResult}
                      </strong>
                    ) : null}
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0">Kết quả rèn luyện sinh viên:</span>
                    {studentVariables.trainingResult ? (
                      <strong className="font-bold text-slate-950">
                        {studentVariables.trainingResult}
                      </strong>
                    ) : null}
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>

                  {studentVariables.researchResult ? (
                    <div className="leading-relaxed">
                      <span className="font-normal text-slate-900">
                        Thành tích học thuật, nghiên cứu:{' '}
                      </span>
                      <strong className="font-bold text-slate-950">
                        {studentVariables.researchResult}
                      </strong>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-1">
                      <span className="shrink-0">Thành tích học thuật, nghiên cứu:</span>
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                    </div>
                  )}

                  {categorizedAchievements.other.length > 0 && (
                    <div>
                      <span>Tiêu chí & thành tích bổ sung khác: </span>
                      <strong className="font-bold text-slate-950">
                        {categorizedAchievements.other
                          .map((item) => `${item.criterionName}: ${item.text}`)
                          .join('; ')}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {/* 7. PROGRAM_CHOICE */}
              {block.type === 'PROGRAM_CHOICE' && (
                <div className="space-y-1">
                  <div dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }} />
                  <div className="flex items-baseline gap-1">
                    <strong className="font-bold text-slate-950">{targetProgramText}</strong>
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                </div>
              )}

              {/* 8. COMMITMENT */}
              {block.type === 'COMMITMENT' && (
                <div
                  className="leading-normal"
                  dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }}
                />
              )}

              {/* 9. THANKS */}
              {block.type === 'THANKS' && (
                <div dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }} />
              )}

              {/* 10. LOCATION_DATE */}
              {block.type === 'LOCATION_DATE' && (
                <div
                  className="w-full text-right text-slate-700 italic"
                  dangerouslySetInnerHTML={{
                    __html: formatLocationDate(block.content),
                  }}
                />
              )}

              {/* 11. SIGNATURE */}
              {block.type === 'SIGNATURE' && (
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="space-y-1">
                    <div dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.leftTitle) }} />
                    <div
                      className="text-[12px] text-slate-500 italic"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.leftSubtitle) }}
                    />
                    <div className="h-24" />
                  </div>

                  <div className="space-y-1">
                    <div dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.rightTitle) }} />
                    <div
                      className="text-[12px] text-slate-600 italic"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.rightSubtitle) }}
                    />
                    <div className="flex h-20 items-end justify-center">
                      <p className="text-base font-bold tracking-wide text-slate-950">
                        {studentVariables.fullName}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* 11. KHỐI THÀNH TÍCH TÙY CHỌN & DÒNG CHẤM TÙY BIẾN */}
              {block.type === 'ACHIEVEMENT_CUSTOM' &&
                renderConfiguredCriterionList(
                  block,
                  (block.content ?? '')
                    .replace(/\{\{\s*criterion\s*:[^}]*\}\}/gi, '')
                    .replace(/<[^>]+>/g, '')
                    .trim() || 'Tiêu chí / Thành tích bổ sung',
                  true,
                )}
              {block.type === 'ACHIEVEMENT_CUSTOM' &&
                !renderConfiguredCriterionList(
                  block,
                  (block.content ?? '')
                    .replace(/\{\{\s*criterion\s*:[^}]*\}\}/gi, '')
                    .replace(/<[^>]+>/g, '')
                    .trim() || 'Tiêu chí / Thành tích bổ sung',
                  true,
                ) && (
                  <div className="flex items-baseline gap-1">
                    <span
                      className="shrink-0"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }}
                    />
                    {categorizedAchievements.other.length > 0 ? (
                      <strong className="font-bold text-slate-950">
                        {categorizedAchievements.other
                          .map((item) => `${item.criterionName}: ${item.text}`)
                          .join('; ')}
                      </strong>
                    ) : null}
                    <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                )}

              {block.type === 'CUSTOM_LINE_1COL' && (
                <div className="flex items-baseline gap-1">
                  <span
                    className="shrink-0"
                    dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }}
                  />
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {block.type === 'CUSTOM_LINE_2COL' && (
                <div className="grid grid-cols-12 items-baseline gap-4">
                  <div className="col-span-6 flex items-baseline gap-1">
                    <span
                      className="shrink-0"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.leftTitle) }}
                    />
                    <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-6 flex items-baseline gap-1">
                    <span
                      className="shrink-0"
                      dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.rightTitle) }}
                    />
                    <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                </div>
              )}

              {/* 12. CUSTOM_TEXT */}
              {block.type === 'CUSTOM_TEXT' && (
                <div dangerouslySetInnerHTML={{ __html: renderBlockHtml(block.content) }} />
              )}

              {/* 12. DIVIDER */}
              {block.type === 'DIVIDER' && <div className="my-2 h-[1px] w-full bg-slate-400" />}
            </div>
          ))
        ) : (
          <div>
            {/* Document Header */}
            <div className="text-center text-[12px] leading-snug">
              <p className="font-bold tracking-wider uppercase">
                {templateConfig.header.appendixText}
              </p>
              <p className="text-[11.5px] text-slate-700 italic">
                {templateConfig.header.decisionReference}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-12 items-start gap-4 text-center">
              {/* Left Column: Organization */}
              <div className="col-span-5 text-[12px] leading-tight">
                <p className="tracking-wide">{templateConfig.header.ministryName}</p>
                <p className="mt-0.5 font-bold tracking-tight uppercase">
                  {templateConfig.header.universityName}
                </p>
                <div className="mx-auto mt-1 h-[1px] w-28 bg-slate-800" />
              </div>

              {/* Right Column: National Motto */}
              <div className="col-span-7 text-[12.5px] leading-tight">
                <p className="font-bold tracking-tight uppercase">
                  {templateConfig.header.nationalTitle}
                </p>
                <p className="mt-0.5 font-bold">{templateConfig.header.nationalMotto}</p>
                <div className="mx-auto mt-1 h-[1px] w-36 bg-slate-800" />
              </div>
            </div>

            {/* Title */}
            <div className="mt-8 text-center">
              <h1 className="text-lg font-bold tracking-wide uppercase sm:text-xl">
                {templateConfig.title.mainTitle}
              </h1>
              <h2 className="mt-1 text-base font-bold tracking-wide uppercase sm:text-lg">
                {templateConfig.title.subTitle}
              </h2>
            </div>

            {/* Recipient */}
            <div className="mt-6 space-y-1 text-center text-[13.5px] leading-relaxed">
              <p className="font-bold">
                Kính gửi:{' '}
                <span className="font-normal">{templateConfig.recipient.primaryRecipient}</span>
              </p>
              <p className="pl-14">
                {templateConfig.recipient.departmentRecipient}{' '}
                <strong className="underline decoration-dotted underline-offset-4">
                  {applicationForm.facultyName || 'Khoa Công nghệ thông tin'}
                </strong>
              </p>
            </div>

            {/* Body Student Information */}
            <div className="mt-5 space-y-2.5 text-[13.5px] leading-relaxed">
              <div>
                Tôi tên là:{' '}
                <strong className="text-base text-slate-950">
                  {applicationForm.fullName ||
                    '..........................................................'}
                </strong>
              </div>

              <div className="flex flex-wrap gap-x-8 gap-y-1">
                {templateConfig.studentFields.showDateOfBirth && (
                  <div>
                    Ngày tháng năm sinh:{' '}
                    <strong>
                      {applicationForm.dateOfBirth
                        ? new Intl.DateTimeFormat('vi-VN').format(
                            new Date(applicationForm.dateOfBirth),
                          )
                        : '...................................'}
                    </strong>
                  </div>
                )}
                {templateConfig.studentFields.showPlaceOfBirth && (
                  <div>
                    Nơi sinh:{' '}
                    <strong>
                      {applicationForm.placeOfBirth || '....................................'}
                    </strong>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-x-8 gap-y-1">
                {templateConfig.studentFields.showStudentCode && (
                  <div>
                    Mã số sinh viên:{' '}
                    <strong className="font-mono text-slate-950">
                      {applicationForm.studentCode || '...................'}
                    </strong>
                  </div>
                )}
                {templateConfig.studentFields.showClass && (
                  <div>
                    Lớp: <strong>{applicationForm.className || '...................'}</strong>
                  </div>
                )}
                {templateConfig.studentFields.showCohort && (
                  <div>
                    Khóa học: <strong>{applicationForm.cohortCode || '...................'}</strong>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-x-8 gap-y-1">
                {templateConfig.studentFields.showMajor && (
                  <div>
                    Ngành:{' '}
                    <strong>
                      {applicationForm.majorName || '....................................'}
                    </strong>
                  </div>
                )}
                {templateConfig.studentFields.showSpecialization &&
                  applicationForm.specialization && (
                    <div>
                      Chuyên ngành: <strong>{applicationForm.specialization}</strong>
                    </div>
                  )}
              </div>

              {templateConfig.studentFields.showFaculty && (
                <div>
                  Khoa/Viện:{' '}
                  <strong>
                    {applicationForm.facultyName ||
                      '............................................................'}
                  </strong>
                </div>
              )}

              {templateConfig.studentFields.showPhone && (
                <div>
                  Điện thoại liên hệ:{' '}
                  <strong className="font-mono">
                    {applicationForm.phone || '........................................'}
                  </strong>
                </div>
              )}

              {/* Categorized Achievements Auto-filled based on template configuration */}
              {templateConfig.achievementSections.map((sec) => {
                if (!sec.enabled) {
                  return null;
                }
                let items: string[] = [];
                if (sec.categoryMatcher === 'ACADEMIC') {
                  items = categorizedAchievements.academic;
                } else if (sec.categoryMatcher === 'LANGUAGE') {
                  items = categorizedAchievements.language;
                } else if (sec.categoryMatcher === 'TRAINING') {
                  items = categorizedAchievements.training;
                } else if (sec.categoryMatcher === 'RESEARCH') {
                  items = categorizedAchievements.research;
                } else if (sec.categoryMatcher === 'OTHER') {
                  items = categorizedAchievements.other.map((o) => `${o.criterionName}: ${o.text}`);
                }

                if (sec.categoryMatcher === 'RESEARCH') {
                  return (
                    <div key={sec.id} className="flex items-baseline gap-1">
                      <span className="shrink-0">{sec.label}:</span>
                      {items.length > 0 ? (
                        <strong className="font-bold text-slate-950">{items.join(', ')}</strong>
                      ) : (
                        <span className="text-slate-500 italic">{sec.fallbackText}</span>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                    </div>
                  );
                }

                return (
                  <div key={sec.id} className="space-y-1">
                    {items.length > 0 ? (
                      items.map((itemStr, idx) => (
                        <div key={idx} className="flex items-baseline gap-1">
                          <span className="shrink-0">
                            {idx === 0 ? (
                              `${sec.label}: `
                            ) : (
                              <span className="inline-block pl-6 font-semibold text-slate-700">
                                –
                              </span>
                            )}
                          </span>
                          <strong className="font-bold text-slate-950">{itemStr}</strong>
                          <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-400" />
                        </div>
                      ))
                    ) : (
                      <div className="flex items-baseline gap-1">
                        <span>{sec.label}: </span>
                        <span className="text-slate-500 italic">{sec.fallbackText}</span>
                        <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Supplementary Other criteria if any */}
              {categorizedAchievements.other.length > 0 &&
                !templateConfig.achievementSections.some(
                  (s) => s.categoryMatcher === 'OTHER' && s.enabled,
                ) && (
                  <div>
                    <span>Tiêu chí & thành tích bổ sung khác: </span>
                    <strong className="text-slate-950">
                      {categorizedAchievements.other
                        .map((item) => `${item.criterionName}: ${item.text}`)
                        .join('; ')}
                    </strong>
                  </div>
                )}

              {/* Target Application Program */}
              <div className="pt-1">
                <p>{templateConfig.programChoiceText}</p>
                <p className="mt-1 font-bold text-slate-950 underline decoration-dotted underline-offset-4">
                  {targetProgramText} ({cycle.name})
                </p>
              </div>

              {/* Commitment */}
              <div className="pt-2 text-justify leading-normal">
                {templateConfig.commitmentText}
              </div>

              <div className="pt-1">{templateConfig.thanksText}</div>
            </div>

            {/* Date and Signatures */}
            <div className="mt-8 grid grid-cols-2 gap-4 text-center text-[13.5px]">
              {/* Left Signature: Faculty Leader */}
              <div className="space-y-1">
                <p className="font-bold">{templateConfig.signature.leftTitle}</p>
                <p className="text-[12px] text-slate-500 italic">
                  {templateConfig.signature.leftSubtitle}
                </p>
                <div className="h-24" />
              </div>

              {/* Right Signature: Student */}
              <div className="space-y-1">
                <p className="text-slate-700 italic">
                  {templateConfig.signature.locationPrefix}, ngày {submitDate.day} tháng{' '}
                  {submitDate.month} năm {submitDate.year}
                </p>
                <p className="font-bold">{templateConfig.signature.rightTitle}</p>
                <p className="text-[12px] text-slate-600 italic">
                  {templateConfig.signature.rightSubtitle}
                </p>
                <div className="flex h-20 items-end justify-center">
                  <p className="text-base font-bold tracking-wide text-slate-950">
                    {applicationForm.fullName}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
