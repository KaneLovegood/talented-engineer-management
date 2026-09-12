'use client';

import { FileText } from 'lucide-react';
import { useMemo } from 'react';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import type {
  ActiveCycle,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import {
  type ApplicationFormTemplateConfig,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
  fillFormPlaceholders,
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

  // Tạo map id -> achievement
  const achievementMap = useMemo(
    () => new Map(achievements.map((item) => [item.id, item])),
    [achievements],
  );

  // 1. Kết quả học tập: Chỉ hiển thị số điểm (ví dụ: "3.6") hoặc kèm số tín chỉ
  const formatAcademicScore = (item: StudentAchievement): string => {
    const attrs = (item.attributes || {}) as Record<string, any>;
    const gpa =
      attrs.GPA ??
      attrs.gpa ??
      attrs.SCORE_AVG_4 ??
      attrs.gradePointAverage ??
      attrs.score ??
      item.numericValue;

    const credits =
      attrs.SO_TIN_CHI ??
      attrs.so_tin_chi ??
      attrs.credits ??
      attrs.creditCount ??
      attrs.totalCredits;

    if (gpa !== null && gpa !== undefined && gpa !== '') {
      if (credits !== null && credits !== undefined && credits !== '') {
        return `GPA: ${gpa} (${credits} tín chỉ)`;
      }
      return `${gpa}`;
    }

    if (item.numericValue !== null && item.numericValue !== undefined) {
      if (credits !== null && credits !== undefined && credits !== '') {
        return `GPA: ${item.numericValue} (${credits} tín chỉ)`;
      }
      return `${item.numericValue}`;
    }

    if (item.textValue?.trim()) {
      return item.textValue.trim();
    }

    if (item.title && item.title.trim() !== 'Thành tích') {
      return item.title.trim();
    }

    return '';
  };

  const formatLanguageScore = (item: StudentAchievement): string => {
    let cleanTitle = item.title.trim();
    // Chuẩn hóa tiền tố (TIENG ANH), (tieng anh), (Tiếng Anh)... thành '(Tiếng Anh)' có dấu và viết hoa đẹp
    cleanTitle = cleanTitle
      .replace(/^\(?TIENG ANH\)?\s*[-:]?\s*/i, '(Tiếng Anh) ')
      .replace(/^\(?Tiếng Anh\)?\s*[-:]?\s*/i, '(Tiếng Anh) ');

    let scoreStr = '';
    if (item.numericValue !== null && item.numericValue !== undefined) {
      if (cleanTitle.toUpperCase().includes('IELTS') && Number.isInteger(item.numericValue)) {
        scoreStr = `${item.numericValue}.0`;
      } else {
        scoreStr = `${item.numericValue}`;
      }
    } else if (item.textValue?.trim()) {
      scoreStr = item.textValue.trim();
    } else if (item.level?.trim()) {
      scoreStr = item.level.trim();
    }

    // Nếu cleanTitle đang kết thúc bằng điểm số (ví dụ: "(Tiếng Anh) IELTS 6" hoặc "(Tiếng Anh) IELTS - 6"), làm sạch để format đồng nhất
    if (scoreStr) {
      cleanTitle = cleanTitle
        .replace(new RegExp(`\\s*[-:]?\\s*${scoreStr.replace('.0', '(\\.0)?')}$`, 'i'), '')
        .replace(new RegExp(`\\s*[-:]?\\s*${Math.floor(Number(scoreStr))}$`, 'i'), '')
        .trim();
      return `${cleanTitle} ${scoreStr}`;
    }

    return cleanTitle;
  };

  // 3. Điểm rèn luyện: Chỉ hiển thị số điểm rèn luyện (ví dụ: "79")
  const formatTrainingScore = (item: StudentAchievement): string => {
    if (item.numericValue !== null && item.numericValue !== undefined) {
      return `${item.numericValue}`;
    }
    if (item.textValue?.trim()) {
      const numMatch = item.textValue.match(/\b\d+(\.\d+)?\b/);
      return numMatch ? numMatch[0] : item.textValue.trim();
    }
    return item.title.trim();
  };

  // 4. Thành tích NCKH, học thuật: Hiển thị đầy đủ Giải gì - Cuộc thi gì (Cấp nào), hoặc Bài báo khoa học
  const formatResearchScore = (item: StudentAchievement): string => {
    const typeCode = item.achievementType?.code?.toUpperCase() || '';
    const attrs = (item.attributes || {}) as Record<string, any>;

    // Tìm các trường giải thưởng / cuộc thi linh hoạt theo nhiều quy ước đặt tên (kể cả tiếng Việt / chữ hoa)
    const rawRank = (
      attrs.AWARD_RANK ||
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
      attrs.TEN_CUOC_THI ||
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
      attrs.AWARD_LEVEL ||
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

    // 1. Nếu là Cuộc thi / Giải thưởng (COMPETITION_AWARD hoặc có thuộc tính cuộc thi)
    const isCompetition =
      typeCode === 'COMPETITION_AWARD' ||
      typeCode.includes('COMPETITION') ||
      typeCode.includes('AWARD') ||
      Boolean(rawRank || (rawCompName && rawScope));

    if (isCompetition) {
      // Hạng giải: Nhất, Nhì, Ba, Khuyến khích, Giải Nhất...
      let rankText = '';
      if (rawRank) {
        rankText = rawRank.toLowerCase().startsWith('giải') ? rawRank : `Giải ${rawRank}`;
      }

      // Tên cuộc thi: attributes.competitionName hoặc item.title
      let competitionName = rawCompName;
      if (rankText && competitionName.toLowerCase().startsWith(rankText.toLowerCase())) {
        competitionName = competitionName
          .slice(rankText.length)
          .replace(/^[\s-:–—]+/, '')
          .trim();
      }

      // Cấp tổ chức: Trường, Thành phố, Quốc gia, Quốc tế...
      const scopeText = rawScope
        ? rawScope.toLowerCase().startsWith('cấp')
          ? `(${rawScope})`
          : `(Cấp ${rawScope})`
        : '';

      const parts: string[] = [];
      if (rankText) {
        parts.push(rankText);
      }
      if (competitionName) {
        parts.push(competitionName);
      }

      let result = parts.join(' - ');
      if (!result) {
        result = item.title.trim();
      }
      if (scopeText) {
        result = `${result} ${scopeText}`;
      }
      return result.trim();
    }

    // 2. Nếu là Bài báo khoa học (SCIENTIFIC_PUBLICATION hoặc có thuộc tính bài báo)
    const isPublication =
      typeCode === 'SCIENTIFIC_PUBLICATION' ||
      typeCode.includes('PUBLICATION') ||
      Boolean(
        attrs.publicationName ||
        attrs.publicationScope ||
        attrs.authorRole ||
        attrs.TEN_BAI_BAO ||
        attrs.paperTitle,
      );

    if (isPublication) {
      const paperTitle = (
        attrs.TEN_BAI_BAO ||
        attrs.paperTitle ||
        attrs.publicationName ||
        item.title ||
        ''
      )
        .toString()
        .trim();
      const venue = (attrs.publicationName || attrs.TAP_CHI || '').toString().trim();
      const scope = (
        attrs.publicationScope ||
        attrs.PHAM_VI ||
        (item.issuer && item.issuer !== 'Chưa cập nhật' ? item.issuer : '') ||
        ''
      )
        .toString()
        .trim();

      const venueDetails: string[] = [];
      if (venue && venue.toLowerCase() !== paperTitle.toLowerCase()) {
        venueDetails.push(venue);
      }
      if (scope && scope.toLowerCase() !== venue.toLowerCase()) {
        venueDetails.push(scope);
      }

      const venueStr = venueDetails.length > 0 ? ` (${venueDetails.join(' - ')})` : '';
      const titlePrefix = paperTitle.toLowerCase().startsWith('bài báo') ? '' : 'Bài báo: ';
      return `${titlePrefix}${paperTitle}${venueStr}`.trim();
    }

    // 3. Fallback: Nếu không rơi vào 2 trường hợp trên, format có đầy đủ level, issuer nếu có (bỏ qua 'Chưa cập nhật')
    const parts: string[] = [item.title.trim()];
    if (item.level?.trim()) {
      parts.push(
        item.level.trim().toLowerCase().startsWith('cấp')
          ? item.level.trim()
          : `Cấp: ${item.level.trim()}`,
      );
    }
    if (item.issuer?.trim() && item.issuer.trim() !== 'Chưa cập nhật') {
      parts.push(`Đơn vị: ${item.issuer.trim()}`);
    }
    return parts.join(' - ');
  };

  const formatAchievementText = (item: StudentAchievement): string => {
    let cleanTitle = item.title.trim();
    const details: string[] = [];
    const numStr =
      item.numericValue !== null && item.numericValue !== undefined ? `${item.numericValue}` : null;
    const txtStr = item.textValue?.trim() || null;

    // Loại bỏ điểm số bị dính ở đuôi title nếu đã có dạng "IELTS Academic - 6"
    if (numStr && (cleanTitle.endsWith(` - ${numStr}`) || cleanTitle.endsWith(`: ${numStr}`))) {
      cleanTitle = cleanTitle.slice(0, cleanTitle.lastIndexOf(numStr) - 2).trim();
    }

    if (numStr) {
      details.push(`Điểm: ${numStr}`);
    } else if (txtStr) {
      details.push(txtStr);
    }

    // Nếu có textValue bổ sung khác với numericValue và chưa nằm trong title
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

    // Duyệt qua từng tiêu chí trong đợt xét tuyển
    cycle.criteria.forEach((criterion: ActiveCycleCriterion) => {
      const selectedIds = selections[criterion.code] || [];
      if (selectedIds.length === 0) {
        return;
      }

      const items = selectedIds
        .map((id) => achievementMap.get(id))
        .filter((a): a is StudentAchievement => Boolean(a));

      if (items.length === 0) {
        return;
      }

      const cNameUpper = criterion.name.toUpperCase();
      const cCodeUpper = criterion.code.toUpperCase();

      // Kiểm tra nhóm tiêu chí
      if (
        cNameUpper.includes('HỌC TẬP') ||
        cNameUpper.includes('GPA') ||
        cNameUpper.includes('ĐIỂM TRUNG BÌNH') ||
        cNameUpper.includes('HỌC LỰC') ||
        cCodeUpper.includes('GPA') ||
        cCodeUpper.includes('ACADEMIC')
      ) {
        items.forEach((item) => {
          academic.push(formatAcademicScore(item));
        });
      } else if (
        cNameUpper.includes('NGOẠI NGỮ') ||
        cNameUpper.includes('TIẾNG ANH') ||
        cNameUpper.includes('TOEIC') ||
        cNameUpper.includes('IELTS') ||
        cCodeUpper.includes('LANG') ||
        cCodeUpper.includes('ENG')
      ) {
        items.forEach((item) => {
          language.push(formatLanguageScore(item));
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
          // Chỉ lấy nếu loại thành tích là CONDUCT_SCORE hoặc item có numericValue trong thang điểm 0-100
          if (
            item.achievementType?.code === 'CONDUCT_SCORE' ||
            (item.numericValue !== null &&
              item.numericValue !== undefined &&
              item.numericValue >= 0 &&
              item.numericValue <= 100)
          ) {
            training.push(formatTrainingScore(item));
          } else {
            other.push({
              criterionName: criterion.name,
              text: formatAchievementText(item),
            });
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
          research.push(formatResearchScore(item));
        });
      } else {
        items.forEach((item) => {
          other.push({
            criterionName: criterion.name,
            text: formatAchievementText(item),
          });
        });
      }
    });

    return { academic, language, other, research, training };
  }, [cycle.criteria, selections, achievementMap]);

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

  // Bộ biến động để tự động điền vào các placeholder trong mẫu đơn HTML
  const studentVariables = useMemo(() => {
    const academicText =
      categorizedAchievements.academic.length > 0
        ? categorizedAchievements.academic.join('; ')
        : '';

    const languageText =
      categorizedAchievements.language.length > 0
        ? categorizedAchievements.language.join('; ')
        : '';

    // Điểm rèn luyện sinh viên: chỉ hiển thị 1 số điểm hợp lệ duy nhất (thang 0-100)
    const validTrainingScores = categorizedAchievements.training.filter((val) => {
      const num = Number(val);
      return !Number.isNaN(num) && num >= 0 && num <= 100;
    });
    const trainingText =
      validTrainingScores.length > 0
        ? validTrainingScores[0]
        : categorizedAchievements.training.length > 0
          ? categorizedAchievements.training[0]
          : '';

    const researchText =
      categorizedAchievements.research.length > 0
        ? categorizedAchievements.research
            .map((item, idx) => (idx === 0 ? item : `<br />&nbsp;&nbsp;&ndash;&nbsp;${item}`))
            .join('')
        : '';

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
  }, [rawStudentData, categorizedAchievements, cycle.name, submitDate]);

  const renderBlockHtml = (htmlContent?: string | null) => {
    if (!htmlContent) {
      return '';
    }
    // Đồng nhất định dạng toàn văn bản: chuyển đổi các thẻ <u> hoặc <em> lạc chuẩn thành <strong> để thống nhất
    const normalized = htmlContent
      .replace(/<u\b[^>]*>(.*?)<\/u>/gi, '<strong>$1</strong>')
      .replace(/<em\b[^>]*>(.*?)<\/em>/gi, '<strong>$1</strong>');
    return fillFormPlaceholders(normalized, studentVariables);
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
      {/* Top Action Bar for Document Preview */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 print:hidden">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <FileText className="size-4 text-[#002b6b]" />
          <span>Bản xem trước Đơn xin xét tuyển (theo mẫu Phụ lục 1)</span>
        </div>
      </div>

      {/* A4 Paper Document Preview Container */}
      <article
        id="kstn-application-letter"
        spellCheck={false}
        className="mx-auto max-w-[680px] border border-slate-300 bg-white p-6 text-slate-900 shadow-md sm:p-10 print:m-0 print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none"
        style={{ fontFamily: '"Times New Roman", Times, serif' }}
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
                      Phòng Đào tạo; Khoa/Viện:{' '}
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
                  <span className="shrink-0">Tôi tên là:</span>
                  {rawStudentData.fullName ? (
                    <strong className="font-bold text-slate-950">{rawStudentData.fullName}</strong>
                  ) : null}
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {block.type === 'STUDENT_DOB_POB' && (
                <div className="grid grid-cols-12 items-baseline gap-3">
                  <div className="col-span-5 flex items-baseline gap-1">
                    <span className="shrink-0">Ngày tháng năm sinh:</span>
                    {rawStudentData.dateOfBirth ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.dateOfBirth}
                      </strong>
                    ) : null}
                    <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-7 flex items-baseline gap-1">
                    <span className="shrink-0">Nơi sinh:</span>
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
                  <div className="col-span-4 flex items-baseline gap-1">
                    <span className="shrink-0">Mã số sinh viên:</span>
                    {rawStudentData.studentCode ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.studentCode}
                      </strong>
                    ) : null}
                    <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-4 flex items-baseline gap-1">
                    <span className="shrink-0">Lớp:</span>
                    {rawStudentData.className ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.className}
                      </strong>
                    ) : null}
                    <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-4 flex items-baseline gap-1">
                    <span className="shrink-0">Khóa học:</span>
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
                    <span className="shrink-0">Ngành:</span>
                    {rawStudentData.majorName ? (
                      <strong className="font-bold text-slate-950">
                        {rawStudentData.majorName}
                      </strong>
                    ) : null}
                    <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-400" />
                  </div>
                  <div className="col-span-6 flex items-baseline gap-1">
                    <span className="shrink-0">Chuyên ngành:</span>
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
                  <span className="shrink-0">Khoa/Viện:</span>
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
                  <span className="shrink-0">Điện thoại liên hệ:</span>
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
              {block.type === 'ACHIEVEMENT_ACADEMIC' && (
                <div className="flex items-baseline gap-1">
                  <span className="shrink-0">Kết quả học tập:</span>
                  {studentVariables.academicResult ? (
                    <strong className="font-bold text-slate-950">
                      {studentVariables.academicResult}
                    </strong>
                  ) : null}
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {block.type === 'ACHIEVEMENT_LANGUAGE' && (
                <div className="flex items-baseline gap-1">
                  <span className="shrink-0">Chứng chỉ ngoại ngữ:</span>
                  {studentVariables.languageResult ? (
                    <strong className="font-bold text-slate-950">
                      {studentVariables.languageResult}
                    </strong>
                  ) : null}
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {block.type === 'ACHIEVEMENT_TRAINING' && (
                <div className="flex items-baseline gap-1">
                  <span className="shrink-0">Kết quả rèn luyện sinh viên:</span>
                  {studentVariables.trainingResult ? (
                    <strong className="font-bold text-slate-950">
                      {studentVariables.trainingResult}
                    </strong>
                  ) : null}
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                </div>
              )}

              {block.type === 'ACHIEVEMENT_RESEARCH' && (
                <div className="space-y-1">
                  {categorizedAchievements.research.length > 0 ? (
                    categorizedAchievements.research.map((itemStr, idx) => (
                      <div key={idx} className="flex items-baseline gap-1">
                        <span className="shrink-0">
                          {idx === 0 ? (
                            'Thành tích học thuật, nghiên cứu:'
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
                      <span className="shrink-0">Thành tích học thuật, nghiên cứu:</span>
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                    </div>
                  )}
                </div>
              )}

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

                  <div className="space-y-1">
                    {categorizedAchievements.research.length > 0 ? (
                      categorizedAchievements.research.map((itemStr, idx) => (
                        <div key={idx} className="flex items-baseline gap-1">
                          <span className="shrink-0">
                            {idx === 0 ? (
                              'Thành tích học thuật, nghiên cứu:'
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
                        <span className="shrink-0">Thành tích học thuật, nghiên cứu:</span>
                        <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-400" />
                      </div>
                    )}
                  </div>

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
                    <strong className="font-bold text-slate-950">
                      {cycle.programName || 'Kỹ thuật phần mềm'}
                    </strong>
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
              {block.type === 'ACHIEVEMENT_CUSTOM' && (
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
                  Chương trình Kỹ sư Tài năng - Ngành{' '}
                  {applicationForm.majorName || 'Công nghệ thông tin'} ({cycle.name})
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

      {/* Supporting Evidence Attachments Manifest */}
      <div className="mx-auto max-w-[820px] rounded-xl border border-slate-200 bg-white p-5 print:hidden">
        <h4 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-700 uppercase">
          <FileText className="size-4 text-[#002b6b]" />
          Bảng kê các tệp minh chứng đính kèm trong hồ sơ
        </h4>
        <div className="mt-3 divide-y divide-slate-100 text-xs">
          {cycle.criteria.map((criterion: ActiveCycleCriterion) => {
            const selectedIds = selections[criterion.code] || [];
            if (selectedIds.length === 0) {
              return null;
            }

            const selectedAchievements = selectedIds
              .map((id) => achievementMap.get(id))
              .filter((a): a is StudentAchievement => Boolean(a));

            return (
              <div key={criterion.code} className="py-2.5 first:pt-0 last:pb-0">
                <div className="font-semibold text-slate-900">{criterion.name}:</div>
                <div className="mt-1 space-y-1 pl-3">
                  {selectedAchievements.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-slate-600"
                    >
                      <span>
                        • <strong>{item.title}</strong>
                        {item.numericValue !== null && item.numericValue !== undefined
                          ? ` (${item.numericValue})`
                          : item.textValue
                            ? ` (${item.textValue})`
                            : ''}
                      </span>
                      {item.evidence && item.evidence.length > 0 && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {item.evidence.length} tệp minh chứng đính kèm
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
