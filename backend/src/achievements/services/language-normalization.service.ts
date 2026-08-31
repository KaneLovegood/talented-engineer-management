import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import {
  LanguageCertificateSchemeEntity,
  type LanguageCertificateSchemeDocument,
} from '../schemas/language-certificate-scheme.schema';
import {
  LanguageCertificateEntity,
  type LanguageCertificateDocument,
} from '../schemas/language-certificate.schema';
import {
  LanguageNormalizationRuleEntity,
  type LanguageNormalizationRuleDocument,
  type MappingRuleItem,
} from '../schemas/language-normalization-rule.schema';
import { LanguageEntity, type LanguageDocument } from '../schemas/language.schema';

export interface NormalizedLevelResult {
  framework: string;
  targetLevel: string; // e.g. 'B2'
  rank: number; // e.g. 4
  ruleSetCode: string;
  ruleSetVersion: number;
  description?: string;
  evaluatedAt?: string;
}

export interface PreviewNormalizationResponse {
  matched: boolean;
  schemeId: string;
  schemeCode: string;
  rawValue: string | number;
  rawValueType: 'NUMBER' | 'BAND' | 'LEVEL' | 'BOOLEAN';
  normalized?: NormalizedLevelResult;
  status?: string;
  description?: string;
  allFrameworkResults?: Array<{ framework: string; targetLevel: string; rank: number }>;
}

export interface NormalizationResult {
  matched: boolean;
  targetLevel: string;
  rank: number;
  numericEquivalence: number; // Backwards compatibility for existing views
  framework: string;
  ruleSetCode: string;
  version: number;
  schemeId: string;
  schemeCode: string;
  rawValue: string | number;
  rawValueType: 'NUMBER' | 'BAND' | 'LEVEL' | 'BOOLEAN';
  description?: string;
}

@Injectable()
export class LanguageNormalizationService implements OnModuleInit {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectModel(LanguageEntity.name)
    private readonly languageModel: Model<LanguageDocument>,
    @InjectModel(LanguageCertificateEntity.name)
    private readonly certificateModel: Model<LanguageCertificateDocument>,
    @InjectModel(LanguageCertificateSchemeEntity.name)
    private readonly schemeModel: Model<LanguageCertificateSchemeDocument>,
    @InjectModel(LanguageNormalizationRuleEntity.name)
    private readonly ruleModel: Model<LanguageNormalizationRuleDocument>,
  ) { }

  async onModuleInit(): Promise<void> {
    await this.seedDefaults();
  }

  // --- SEED DEFAULTS WITH ID RELATIONS ---
  private async seedDefaults(): Promise<void> {
    const existingCount = await this.languageModel.countDocuments().exec();
    if (existingCount === 0) {
      // 1. Languages
      const langEN = { _id: uuidv7(), code: 'EN', name: 'Tiếng Anh', description: 'English language', displayOrder: 1, isActive: true };
      const langZH = { _id: uuidv7(), code: 'ZH', name: 'Tiếng Trung (Hoa)', description: 'Chinese language', displayOrder: 2, isActive: true };
      const langJA = { _id: uuidv7(), code: 'JA', name: 'Tiếng Nhật', description: 'Japanese language', displayOrder: 3, isActive: true };
      const langKO = { _id: uuidv7(), code: 'KO', name: 'Tiếng Hàn', description: 'Korean language', displayOrder: 4, isActive: true };
      const langRU = { _id: uuidv7(), code: 'RU', name: 'Tiếng Nga', description: 'Russian language', displayOrder: 5, isActive: true };
      const langFR = { _id: uuidv7(), code: 'FR', name: 'Tiếng Pháp', description: 'French language', displayOrder: 6, isActive: true };
      await this.languageModel.insertMany([langEN, langZH, langJA, langKO, langRU, langFR]);

      // 2. Certificates (Linked by languageId)
      const certIELTS = { _id: uuidv7(), languageId: langEN._id, languageCode: 'EN', code: 'IELTS', name: 'IELTS Academic', issuer: 'IDP / British Council', displayOrder: 1, isActive: true };
      const certTOEIC = { _id: uuidv7(), languageId: langEN._id, languageCode: 'EN', code: 'TOEIC_LR', name: 'TOEIC (Listening & Reading)', issuer: 'ETS / IIG Việt Nam', displayOrder: 2, isActive: true };
      const certTOEFL = { _id: uuidv7(), languageId: langEN._id, languageCode: 'EN', code: 'TOEFL_IBT', name: 'TOEFL iBT', issuer: 'ETS', displayOrder: 3, isActive: true };
      const certVSTEP = { _id: uuidv7(), languageId: langEN._id, languageCode: 'EN', code: 'VSTEP', name: 'VSTEP (Bậc 3-5)', issuer: 'Bộ GD&ĐT / Các trường ĐH', displayOrder: 4, isActive: true };
      const certHSK = { _id: uuidv7(), languageId: langZH._id, languageCode: 'ZH', code: 'HSK', name: 'HSK (Hán ngữ Thủy bình)', issuer: 'Hanban / CTI', displayOrder: 5, isActive: true };
      const certTOPIK = { _id: uuidv7(), languageId: langKO._id, languageCode: 'KO', code: 'TOPIK', name: 'TOPIK (Năng lực tiếng Hàn)', issuer: 'NIIED Hàn Quốc', displayOrder: 6, isActive: true };
      const certJLPT = { _id: uuidv7(), languageId: langJA._id, languageCode: 'JA', code: 'JLPT', name: 'JLPT (Năng lực Nhật ngữ)', issuer: 'Japan Foundation / JEES', displayOrder: 7, isActive: true };
      const certTORFL = { _id: uuidv7(), languageId: langRU._id, languageCode: 'RU', code: 'TORFL', name: 'TORFL / TRKI', issuer: 'Bộ GD&KH Nga', displayOrder: 8, isActive: true };
      await this.certificateModel.insertMany([certIELTS, certTOEIC, certTOEFL, certVSTEP, certHSK, certTOPIK, certJLPT, certTORFL]);

      // 3. Schemes (Linked by certificateId)
      const schemeIELTS = {
        _id: uuidv7(),
        certificateId: certIELTS._id,
        certificateCode: 'IELTS',
        code: 'IELTS_OVERALL',
        name: 'Điểm IELTS Overall Band',
        valueType: 'BAND' as const,
        minScore: 0,
        maxScore: 9.0,
        step: 0.5,
        integer: false,
        isActive: true,
      };
      const schemeTOEIC = {
        _id: uuidv7(),
        certificateId: certTOEIC._id,
        certificateCode: 'TOEIC_LR',
        code: 'TOEIC_TOTAL',
        name: 'Tổng điểm TOEIC L&R',
        valueType: 'NUMBER' as const,
        minScore: 10,
        maxScore: 990,
        step: 5,
        integer: true,
        isActive: true,
      };
      const schemeTOEFL = {
        _id: uuidv7(),
        certificateId: certTOEFL._id,
        certificateCode: 'TOEFL_IBT',
        code: 'TOEFL_TOTAL',
        name: 'Tổng điểm TOEFL iBT',
        valueType: 'NUMBER' as const,
        minScore: 0,
        maxScore: 120,
        step: 1,
        integer: true,
        isActive: true,
      };
      const schemeVSTEP = {
        _id: uuidv7(),
        certificateId: certVSTEP._id,
        certificateCode: 'VSTEP',
        code: 'VSTEP_LEVEL',
        name: 'Bậc VSTEP (Bậc 3..5)',
        valueType: 'LEVEL' as const,
        allowedLevels: ['Bậc 3 (B1)', 'Bậc 4 (B2)', 'Bậc 5 (C1)'],
        isActive: true,
      };
      const schemeHSK = {
        _id: uuidv7(),
        certificateId: certHSK._id,
        certificateCode: 'HSK',
        code: 'HSK_LEVEL',
        name: 'Cấp bậc HSK (HSK 1..6)',
        valueType: 'LEVEL' as const,
        allowedLevels: ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6'],
        isActive: true,
      };
      const schemeTOPIK = {
        _id: uuidv7(),
        certificateId: certTOPIK._id,
        certificateCode: 'TOPIK',
        code: 'TOPIK_LEVEL',
        name: 'Cấp bậc TOPIK (TOPIK 1..6)',
        valueType: 'LEVEL' as const,
        allowedLevels: ['TOPIK 1', 'TOPIK 2', 'TOPIK 3', 'TOPIK 4', 'TOPIK 5', 'TOPIK 6'],
        isActive: true,
      };
      const schemeJLPT = {
        _id: uuidv7(),
        certificateId: certJLPT._id,
        certificateCode: 'JLPT',
        code: 'JLPT_LEVEL',
        name: 'Cấp bậc JLPT (N5..N1)',
        valueType: 'LEVEL' as const,
        allowedLevels: ['N5', 'N4', 'N3', 'N2', 'N1'],
        isActive: true,
      };
      const schemeTORFL = {
        _id: uuidv7(),
        certificateId: certTORFL._id,
        certificateCode: 'TORFL',
        code: 'TORFL_LEVEL',
        name: 'Cấp bậc TORFL / TRKI',
        valueType: 'LEVEL' as const,
        allowedLevels: ['TEU (A1)', 'TBU (A2)', 'TRKI-I (B1)', 'TRKI-II (B2)', 'TRKI-III (C1)', 'TRKI-IV (C2)'],
        isActive: true,
      };
      await this.schemeModel.insertMany([
        schemeIELTS,
        schemeTOEIC,
        schemeTOEFL,
        schemeVSTEP,
        schemeHSK,
        schemeTOPIK,
        schemeJLPT,
        schemeTORFL,
      ]);
    }

    const existingRuleCount = await this.ruleModel.countDocuments().exec();
    if (existingRuleCount === 0) {
      const sIELTS = await this.schemeModel.findOne({ code: 'IELTS_OVERALL' }).exec();
      const sTOEIC = await this.schemeModel.findOne({ code: 'TOEIC_TOTAL' }).exec();
      const sHSK = await this.schemeModel.findOne({ code: 'HSK_LEVEL' }).exec();
      const sTOPIK = await this.schemeModel.findOne({ code: 'TOPIK_LEVEL' }).exec();
      const sJLPT = await this.schemeModel.findOne({ code: 'JLPT_LEVEL' }).exec();

      const rules = [
        // IELTS -> CEFR
        {
          _id: uuidv7(),
          schemeId: sIELTS?._id || '',
          schemeCode: 'IELTS_OVERALL',
          ruleSetCode: 'CEFR_STANDARDS_2026',
          version: 1,
          targetFramework: 'CEFR',
          status: 'ACTIVE' as const,
          rules: [
            { id: uuidv7(), targetLevel: 'A1', rank: 1, matchType: 'NUMERIC_RANGE' as const, minScore: 2.5, maxScore: 3.0, description: 'Sơ cấp A1' },
            { id: uuidv7(), targetLevel: 'A2', rank: 2, matchType: 'NUMERIC_RANGE' as const, minScore: 3.5, maxScore: 4.0, description: 'Sơ cấp A2' },
            { id: uuidv7(), targetLevel: 'B1', rank: 3, matchType: 'NUMERIC_RANGE' as const, minScore: 4.5, maxScore: 5.0, description: 'Trung cấp B1 (Chuẩn đầu vào KSTN)' },
            { id: uuidv7(), targetLevel: 'B2', rank: 4, matchType: 'NUMERIC_RANGE' as const, minScore: 5.5, maxScore: 6.5, description: 'Trung cao cấp B2' },
            { id: uuidv7(), targetLevel: 'C1', rank: 5, matchType: 'NUMERIC_RANGE' as const, minScore: 7.0, maxScore: 8.0, description: 'Cao cấp C1' },
            { id: uuidv7(), targetLevel: 'C2', rank: 6, matchType: 'NUMERIC_RANGE' as const, minScore: 8.5, maxScore: 9.0, description: 'Thành thạo C2' },
          ],
        },
        // TOEIC -> CEFR
        {
          _id: uuidv7(),
          schemeId: sTOEIC?._id || '',
          schemeCode: 'TOEIC_TOTAL',
          ruleSetCode: 'CEFR_STANDARDS_2026',
          version: 1,
          targetFramework: 'CEFR',
          status: 'ACTIVE' as const,
          rules: [
            { id: uuidv7(), targetLevel: 'A1', rank: 1, matchType: 'NUMERIC_RANGE' as const, minScore: 120, maxScore: 220 },
            { id: uuidv7(), targetLevel: 'A2', rank: 2, matchType: 'NUMERIC_RANGE' as const, minScore: 225, maxScore: 545 },
            { id: uuidv7(), targetLevel: 'B1', rank: 3, matchType: 'NUMERIC_RANGE' as const, minScore: 550, maxScore: 780 },
            { id: uuidv7(), targetLevel: 'B2', rank: 4, matchType: 'NUMERIC_RANGE' as const, minScore: 785, maxScore: 940 },
            { id: uuidv7(), targetLevel: 'C1', rank: 5, matchType: 'NUMERIC_RANGE' as const, minScore: 945, maxScore: 985 },
            { id: uuidv7(), targetLevel: 'C2', rank: 6, matchType: 'NUMERIC_RANGE' as const, minScore: 990, maxScore: 990 },
          ],
        },
        // HSK -> CEFR
        {
          _id: uuidv7(),
          schemeId: sHSK?._id || '',
          schemeCode: 'HSK_LEVEL',
          ruleSetCode: 'CEFR_STANDARDS_2026',
          version: 1,
          targetFramework: 'CEFR',
          status: 'ACTIVE' as const,
          rules: [
            { id: uuidv7(), targetLevel: 'A1', rank: 1, matchType: 'LEVEL' as const, matchLevel: 'HSK 1' },
            { id: uuidv7(), targetLevel: 'A2', rank: 2, matchType: 'LEVEL' as const, matchLevel: 'HSK 2' },
            { id: uuidv7(), targetLevel: 'B1', rank: 3, matchType: 'LEVEL' as const, matchLevel: 'HSK 3' },
            { id: uuidv7(), targetLevel: 'B2', rank: 4, matchType: 'LEVEL' as const, matchLevel: 'HSK 4' },
            { id: uuidv7(), targetLevel: 'C1', rank: 5, matchType: 'LEVEL' as const, matchLevel: 'HSK 5' },
            { id: uuidv7(), targetLevel: 'C2', rank: 6, matchType: 'LEVEL' as const, matchLevel: 'HSK 6' },
          ],
        },
        // TOPIK -> CEFR
        {
          _id: uuidv7(),
          schemeId: sTOPIK?._id || '',
          schemeCode: 'TOPIK_LEVEL',
          ruleSetCode: 'CEFR_STANDARDS_2026',
          version: 1,
          targetFramework: 'CEFR',
          status: 'ACTIVE' as const,
          rules: [
            { id: uuidv7(), targetLevel: 'A1', rank: 1, matchType: 'LEVEL' as const, matchLevel: 'TOPIK 1' },
            { id: uuidv7(), targetLevel: 'A2', rank: 2, matchType: 'LEVEL' as const, matchLevel: 'TOPIK 2' },
            { id: uuidv7(), targetLevel: 'B1', rank: 3, matchType: 'LEVEL' as const, matchLevel: 'TOPIK 3' },
            { id: uuidv7(), targetLevel: 'B2', rank: 4, matchType: 'LEVEL' as const, matchLevel: 'TOPIK 4' },
            { id: uuidv7(), targetLevel: 'C1', rank: 5, matchType: 'LEVEL' as const, matchLevel: 'TOPIK 5' },
            { id: uuidv7(), targetLevel: 'C2', rank: 6, matchType: 'LEVEL' as const, matchLevel: 'TOPIK 6' },
          ],
        },
        // JLPT -> CEFR
        {
          _id: uuidv7(),
          schemeId: sJLPT?._id || '',
          schemeCode: 'JLPT_LEVEL',
          ruleSetCode: 'CEFR_STANDARDS_2026',
          version: 1,
          targetFramework: 'CEFR',
          status: 'ACTIVE' as const,
          rules: [
            { id: uuidv7(), targetLevel: 'A1', rank: 1, matchType: 'LEVEL' as const, matchLevel: 'N5' },
            { id: uuidv7(), targetLevel: 'A2', rank: 2, matchType: 'LEVEL' as const, matchLevel: 'N4' },
            { id: uuidv7(), targetLevel: 'B1', rank: 3, matchType: 'LEVEL' as const, matchLevel: 'N3' },
            { id: uuidv7(), targetLevel: 'B2', rank: 4, matchType: 'LEVEL' as const, matchLevel: 'N2' },
            { id: uuidv7(), targetLevel: 'C1', rank: 5, matchType: 'LEVEL' as const, matchLevel: 'N1' },
          ],
        },
      ];
    }
  }

  // --- QUERY METHODS ---

  async listLanguages(): Promise<LanguageEntity[]> {
    return this.languageModel.find().sort({ displayOrder: 1, code: 1 }).lean().exec();
  }

  async listCertificates(languageId?: string, languageCode?: string): Promise<LanguageCertificateEntity[]> {
    const filter: Record<string, unknown> = {};
    if (languageId) filter.languageId = languageId;
    else if (languageCode) filter.languageCode = languageCode.toUpperCase();
    return this.certificateModel.find(filter).sort({ displayOrder: 1, code: 1 }).lean().exec();
  }

  async listSchemes(certificateId?: string, certificateCode?: string): Promise<LanguageCertificateSchemeEntity[]> {
    const filter: Record<string, unknown> = {};
    if (certificateId) filter.certificateId = certificateId;
    else if (certificateCode) filter.certificateCode = certificateCode.toUpperCase();
    return this.schemeModel.find(filter).sort({ code: 1 }).lean().exec();
  }

  async listRules(schemeId?: string, schemeCode?: string, targetFramework?: string): Promise<LanguageNormalizationRuleEntity[]> {
    const filter: Record<string, unknown> = { status: 'ACTIVE' };
    if (schemeId) filter.schemeId = schemeId;
    else if (schemeCode) filter.schemeCode = schemeCode.toUpperCase();
    if (targetFramework) filter.targetFramework = targetFramework.toUpperCase();
    return this.ruleModel.find(filter).sort({ schemeCode: 1, version: -1 }).lean().exec();
  }

  // --- PREVIEW & NORMALIZATION ENGINE ---

  async preview(dto: {
    schemeId?: string;
    schemeCode?: string;
    value: string | number;
    targetFramework?: string;
  }): Promise<PreviewNormalizationResponse> {
    const targetFramework = (dto.targetFramework || 'CEFR').trim().toUpperCase();

    // Find scheme by ID or code
    const schemeQuery: Record<string, unknown> = {};
    if (dto.schemeId) schemeQuery._id = dto.schemeId;
    else if (dto.schemeCode) schemeQuery.code = dto.schemeCode.toUpperCase();
    else throw new BadRequestException({ code: 'INVALID_SCHEME_VALUE', message: 'Vui lòng cung cấp schemeId hoặc schemeCode.' });

    const scheme = await this.schemeModel.findOne(schemeQuery).exec();
    if (!scheme) {
      throw new NotFoundException({ code: 'NO_ACTIVE_RULESET', message: 'Không tìm thấy thang đo.' });
    }

    // Validate raw value against scheme constraints
    this.validateSchemeValue(scheme, dto.value);

    // Run normalization
    const norm = await this.normalize(scheme.code, dto.value, targetFramework);

    return {
      matched: norm.matched,
      schemeId: scheme._id,
      schemeCode: scheme.code,
      rawValue: dto.value,
      rawValueType: scheme.valueType,
      normalized: norm.matched
        ? {
          framework: norm.framework,
          targetLevel: norm.targetLevel,
          rank: norm.rank,
          ruleSetCode: norm.ruleSetCode,
          ruleSetVersion: norm.version,
          description: norm.description,
          evaluatedAt: new Date().toISOString(),
        }
        : undefined,
      status: norm.matched ? 'MATCHED' : 'UNCLASSIFIED',
      description: norm.description,
      allFrameworkResults: norm.matched
        ? [
          { framework: norm.framework, targetLevel: norm.targetLevel, rank: norm.rank },
          { framework: 'VN6', targetLevel: `Bậc ${norm.rank}`, rank: norm.rank },
        ]
        : [],
    };
  }

  /**
   * Validate scheme raw input based on its valueType & constraints
   */
  private validateSchemeValue(scheme: LanguageCertificateSchemeEntity, value: string | number): void {
    if (value === undefined || value === null || value === '') {
      throw new BadRequestException({ code: 'INVALID_SCHEME_VALUE', message: 'Giá trị nhập không được để trống.' });
    }

    if (scheme.valueType === 'NUMBER' || scheme.valueType === 'BAND') {
      const num = typeof value === 'number' ? value : Number(value);
      if (isNaN(num)) {
        throw new BadRequestException({ code: 'INVALID_SCHEME_VALUE', message: `${scheme.name} phải là giá trị số hợp lệ.` });
      }
      if (scheme.minScore !== null && scheme.minScore !== undefined && num < scheme.minScore) {
        throw new BadRequestException({ code: 'VALUE_BELOW_MIN', message: `Điểm nhập ${num} nhỏ hơn điểm tối thiểu ${scheme.minScore}.` });
      }
      if (scheme.maxScore !== null && scheme.maxScore !== undefined && num > scheme.maxScore) {
        throw new BadRequestException({ code: 'VALUE_ABOVE_MAX', message: `Điểm nhập ${num} vượt quá điểm tối đa ${scheme.maxScore}.` });
      }
      if (scheme.step !== null && scheme.step !== undefined && scheme.step > 0) {
        const step = scheme.step;
        const base = scheme.minScore ?? 0;
        const rem = Math.abs((num - base) % step);
        if (rem > 1e-5 && Math.abs(rem - step) > 1e-5) {
          throw new BadRequestException({ code: 'INVALID_STEP', message: `Điểm nhập phải chia hết cho bước nhảy ${step}.` });
        }
      }
    } else if (scheme.valueType === 'LEVEL') {
      const str = String(value).trim();
      if (scheme.allowedLevels && scheme.allowedLevels.length > 0) {
        const matched = scheme.allowedLevels.some((l) => l.trim().toLowerCase() === str.toLowerCase());
        if (!matched) {
          throw new BadRequestException({
            code: 'INVALID_LEVEL',
            message: `Cấp bậc "${str}" không hợp lệ. Các cấp bậc cho phép: ${scheme.allowedLevels.join(', ')}`,
          });
        }
      }
    }
  }

  /**
   * Core Normalization Engine: Map raw score/level into normalized CEFR/VN6 equivalent
   */
  async normalize(
    schemeCode: string,
    value: string | number,
    targetFramework: string = 'CEFR',
  ): Promise<NormalizationResult> {
    const cleanScheme = schemeCode.trim().toUpperCase();
    const cleanFramework = targetFramework.trim().toUpperCase();

    const activeRuleDoc = await this.ruleModel
      .findOne({
        schemeCode: cleanScheme,
        targetFramework: cleanFramework,
        status: 'ACTIVE',
      })
      .sort({ version: -1 })
      .exec();

    const scheme = await this.schemeModel.findOne({ code: cleanScheme }).exec();
    const valueType = scheme?.valueType || 'NUMBER';

    if (!activeRuleDoc || !activeRuleDoc.rules?.length) {
      return {
        matched: false,
        targetLevel: 'UNKNOWN',
        rank: 0,
        numericEquivalence: 0,
        framework: cleanFramework,
        ruleSetCode: activeRuleDoc?.ruleSetCode ?? 'N/A',
        version: activeRuleDoc?.version ?? 1,
        schemeId: scheme?._id || '',
        schemeCode: cleanScheme,
        rawValue: value,
        rawValueType: valueType,
        description: 'Chưa cấu hình bảng quy đổi cho chứng chỉ này.',
      };
    }

    const numVal = typeof value === 'number' ? value : Number(value);
    const strVal = String(value).trim().toLowerCase();

    for (const item of activeRuleDoc.rules) {
      const rank = item.rank || 0;

      // 1. NUMERIC RANGE MATCHING with inclusive boundaries
      const isNumeric =
        item.matchType === 'NUMERIC_RANGE' ||
        (item.minScore !== undefined && item.minScore !== null) ||
        (item.maxScore !== undefined && item.maxScore !== null);

      if (isNumeric && !isNaN(numVal)) {
        const min = item.minScore ?? -Infinity;
        const max = item.maxScore ?? Infinity;
        const minInc = item.minInclusive !== false; // default true [min, max]
        const maxInc = item.maxInclusive !== false; // default true

        const passesMin = minInc ? numVal >= min : numVal > min;
        const passesMax = maxInc ? numVal <= max : numVal < max;

        if (passesMin && passesMax) {
          return {
            matched: true,
            targetLevel: item.targetLevel,
            rank,
            numericEquivalence: rank,
            framework: cleanFramework,
            ruleSetCode: activeRuleDoc.ruleSetCode,
            version: activeRuleDoc.version,
            schemeId: scheme?._id || activeRuleDoc.schemeId,
            schemeCode: cleanScheme,
            rawValue: value,
            rawValueType: valueType,
            description: item.description,
          };
        }
      }

      // 2. EXACT VALUE MATCHING
      if (item.matchType === 'EXACT_VALUE' && item.exactValue !== undefined) {
        const targetStr = String(item.exactValue).trim().toLowerCase();
        if (strVal === targetStr) {
          return {
            matched: true,
            targetLevel: item.targetLevel,
            rank,
            numericEquivalence: rank,
            framework: cleanFramework,
            ruleSetCode: activeRuleDoc.ruleSetCode,
            version: activeRuleDoc.version,
            schemeId: scheme?._id || activeRuleDoc.schemeId,
            schemeCode: cleanScheme,
            rawValue: value,
            rawValueType: valueType,
            description: item.description,
          };
        }
      }

      // 3. LEVEL MATCHING
      const isLevel = item.matchType === 'LEVEL' || Boolean(item.matchLevel);
      if (isLevel && item.matchLevel) {
        const targetStr = item.matchLevel.trim().toLowerCase();
        if (strVal === targetStr || strVal.includes(targetStr) || targetStr.includes(strVal)) {
          return {
            matched: true,
            targetLevel: item.targetLevel,
            rank,
            numericEquivalence: rank,
            framework: cleanFramework,
            ruleSetCode: activeRuleDoc.ruleSetCode,
            version: activeRuleDoc.version,
            schemeId: scheme?._id || activeRuleDoc.schemeId,
            schemeCode: cleanScheme,
            rawValue: value,
            rawValueType: valueType,
            description: item.description,
          };
        }
      }
    }

    return {
      matched: false,
      targetLevel: 'UNCLASSIFIED',
      rank: 0,
      numericEquivalence: 0,
      framework: cleanFramework,
      ruleSetCode: activeRuleDoc.ruleSetCode,
      version: activeRuleDoc.version,
      schemeId: scheme?._id || activeRuleDoc.schemeId,
      schemeCode: cleanScheme,
      rawValue: value,
      rawValueType: valueType,
      description: 'Điểm/cấp chưa đạt ngưỡng quy đổi của khung chuẩn hóa.',
    };
  }

  // --- ATOMIC PUBLISH & MUTATIONS ---

  async saveRuleSet(
    user: AuthUser,
    data: {
      schemeId?: string;
      schemeCode: string;
      targetFramework: string;
      rules: MappingRuleItem[];
      publishNewVersion?: boolean;
    },
  ): Promise<LanguageNormalizationRuleEntity> {
    this.assertAdmin(user);
    const schemeCode = data.schemeCode.trim().toUpperCase();
    const targetFramework = data.targetFramework.trim().toUpperCase();

    // Validate rules integrity & overlap detection
    this.validateRulesIntegrity(data.rules);

    const scheme = await this.schemeModel.findOne({ code: schemeCode }).exec();
    const schemeId = scheme?._id || data.schemeId || '';

    // Atomic session / update
    const currentActive = await this.ruleModel
      .findOne({ schemeCode, targetFramework, status: 'ACTIVE' })
      .sort({ version: -1 })
      .exec();

    const nextVersion = (currentActive?.version ?? 0) + 1;

    if (data.publishNewVersion && currentActive) {
      currentActive.status = 'ARCHIVED';
      currentActive.effectiveTo = new Date();
      await currentActive.save();
    }

    return this.ruleModel.create({
      _id: uuidv7(),
      schemeId,
      ruleSetCode: currentActive?.ruleSetCode ?? `${targetFramework}_${new Date().getFullYear()}`,
      version: nextVersion,
      schemeCode,
      targetFramework,
      rules: data.rules.map((r) => ({
        id: r.id || uuidv7(),
        targetLevel: r.targetLevel.trim(),
        rank: r.rank || 0,
        matchType: r.matchType || (r.minScore !== undefined ? 'NUMERIC_RANGE' : 'LEVEL'),
        minScore: r.minScore,
        maxScore: r.maxScore,
        minInclusive: r.minInclusive !== false,
        maxInclusive: r.maxInclusive !== false,
        exactValue: r.exactValue,
        matchLevel: r.matchLevel?.trim(),
        description: r.description?.trim(),
      })),
      effectiveFrom: new Date(),
      status: 'ACTIVE',
    });
  }

  /**
   * Validate rules for overlaps and valid interval bounds
   */
  private validateRulesIntegrity(rules: MappingRuleItem[]): void {
    const numericRules = rules.filter((r) => r.matchType === 'NUMERIC_RANGE' || r.minScore !== undefined);

    for (let i = 0; i < numericRules.length; i++) {
      const a = numericRules[i]!;
      if (a.minScore !== undefined && a.maxScore !== undefined && a.minScore > a.maxScore) {
        throw new BadRequestException({
          code: 'INVALID_RULE_RANGE',
          message: `Quy tắc "${a.targetLevel}": Min (${a.minScore}) không thể lớn hơn Max (${a.maxScore}).`,
        });
      }

      for (let j = i + 1; j < numericRules.length; j++) {
        const b = numericRules[j]!;
        if (
          a.minScore !== undefined &&
          a.maxScore !== undefined &&
          b.minScore !== undefined &&
          b.maxScore !== undefined
        ) {
          // Check overlap: [a.min, a.max] overlaps [b.min, b.max]
          const aMin = a.minScore;
          const aMax = a.maxScore;
          const bMin = b.minScore;
          const bMax = b.maxScore;

          if (aMin < bMax && bMin < aMax) {
            throw new BadRequestException({
              code: 'OVERLAPPING_RULE',
              message: `Phát hiện dải điểm bị chồng lấn giữa "${a.targetLevel}" [${aMin}, ${aMax}] và "${b.targetLevel}" [${bMin}, ${bMax}].`,
            });
          }
        }
      }
    }
  }

  // --- CATALOG MUTATIONS WITH SOFT DEACTIVATION SAFEGUARDS ---

  async createLanguage(user: AuthUser, data: { code: string; name: string; description?: string }): Promise<LanguageEntity> {
    this.assertAdmin(user);
    const code = data.code.trim().toUpperCase();
    const existing = await this.languageModel.findOne({ code }).exec();
    if (existing) throw new ConflictException(`Mã ngôn ngữ "${code}" đã tồn tại.`);

    return this.languageModel.create({
      _id: uuidv7(),
      code,
      name: data.name.trim(),
      description: data.description?.trim() ?? '',
      isActive: true,
      displayOrder: 0,
    });
  }

  async updateLanguage(user: AuthUser, id: string, data: Partial<LanguageEntity>): Promise<LanguageEntity> {
    this.assertAdmin(user);
    const item = await this.languageModel.findById(id).exec();
    if (!item) throw new NotFoundException('Không tìm thấy ngôn ngữ.');
    if (data.name) item.name = data.name.trim();
    if (data.description !== undefined) item.description = data.description.trim();
    if (data.isActive !== undefined) item.isActive = data.isActive;
    return item.save();
  }

  async deleteLanguage(user: AuthUser, id: string): Promise<void> {
    this.assertAdmin(user);
    const lang = await this.languageModel.findById(id).exec();
    if (!lang) throw new NotFoundException('Không tìm thấy ngôn ngữ.');

    const inUse = await this.certificateModel.exists({
      $or: [{ languageId: lang._id }, { languageCode: lang.code }],
    }).exec();

    if (inUse) {
      // Soft deactivation safeguard
      lang.isActive = false;
      await lang.save();
      return;
    }
    await this.languageModel.deleteOne({ _id: id }).exec();
  }

  async createCertificate(user: AuthUser, data: { languageId?: string; languageCode: string; code: string; name: string; issuer?: string; description?: string }): Promise<LanguageCertificateEntity> {
    this.assertAdmin(user);
    const code = data.code.trim().toUpperCase();
    const languageCode = data.languageCode.trim().toUpperCase();
    const existing = await this.certificateModel.findOne({ code }).exec();
    if (existing) throw new ConflictException(`Mã chứng chỉ "${code}" đã tồn tại.`);

    let languageId = data.languageId;
    if (!languageId) {
      const lang = await this.languageModel.findOne({ code: languageCode }).exec();
      languageId = lang?._id || '';
    }

    return this.certificateModel.create({
      _id: uuidv7(),
      languageId,
      languageCode,
      code,
      name: data.name.trim(),
      issuer: data.issuer?.trim() ?? '',
      description: data.description?.trim() ?? '',
      isActive: true,
      displayOrder: 0,
    });
  }

  async updateCertificate(user: AuthUser, id: string, data: Partial<LanguageCertificateEntity>): Promise<LanguageCertificateEntity> {
    this.assertAdmin(user);
    const item = await this.certificateModel.findById(id).exec();
    if (!item) throw new NotFoundException('Không tìm thấy chứng chỉ.');
    if (data.name) item.name = data.name.trim();
    if (data.issuer !== undefined) item.issuer = data.issuer.trim();
    if (data.description !== undefined) item.description = data.description.trim();
    if (data.isActive !== undefined) item.isActive = data.isActive;
    return item.save();
  }

  async deleteCertificate(user: AuthUser, id: string): Promise<void> {
    this.assertAdmin(user);
    const cert = await this.certificateModel.findById(id).exec();
    if (!cert) throw new NotFoundException('Không tìm thấy chứng chỉ.');

    const inUse = await this.schemeModel.exists({
      $or: [{ certificateId: cert._id }, { certificateCode: cert.code }],
    }).exec();

    if (inUse) {
      cert.isActive = false;
      await cert.save();
      return;
    }
    await this.certificateModel.deleteOne({ _id: id }).exec();
  }

  async createScheme(user: AuthUser, data: Partial<LanguageCertificateSchemeEntity>): Promise<LanguageCertificateSchemeEntity> {
    this.assertAdmin(user);
    if (!data.code || !data.name || (!data.certificateCode && !data.certificateId)) {
      throw new BadRequestException('Mã thang đo, tên và chứng chỉ là bắt buộc.');
    }
    const code = data.code.trim().toUpperCase();
    const existing = await this.schemeModel.findOne({ code }).exec();
    if (existing) throw new ConflictException(`Mã thang đo "${code}" đã tồn tại.`);

    let certificateId = data.certificateId;
    let certificateCode = data.certificateCode?.trim().toUpperCase();

    if (!certificateId && certificateCode) {
      const cert = await this.certificateModel.findOne({ code: certificateCode }).exec();
      certificateId = cert?._id || '';
    } else if (certificateId && !certificateCode) {
      const cert = await this.certificateModel.findById(certificateId).exec();
      certificateCode = cert?.code || '';
    }

    return this.schemeModel.create({
      _id: uuidv7(),
      certificateId,
      certificateCode,
      code,
      name: data.name.trim(),
      valueType: data.valueType ?? 'NUMBER',
      minScore: data.minScore,
      maxScore: data.maxScore,
      step: data.step,
      integer: data.integer ?? false,
      allowedLevels: data.allowedLevels ?? [],
      description: data.description?.trim() ?? '',
      isActive: true,
    });
  }

  async updateScheme(user: AuthUser, id: string, data: Partial<LanguageCertificateSchemeEntity>): Promise<LanguageCertificateSchemeEntity> {
    this.assertAdmin(user);
    const item = await this.schemeModel.findById(id).exec();
    if (!item) throw new NotFoundException('Không tìm thấy thang đo.');
    if (data.name) item.name = data.name.trim();
    if (data.valueType) item.valueType = data.valueType;
    if (data.minScore !== undefined) item.minScore = data.minScore;
    if (data.maxScore !== undefined) item.maxScore = data.maxScore;
    if (data.step !== undefined) item.step = data.step;
    if (data.integer !== undefined) item.integer = data.integer;
    if (data.allowedLevels !== undefined) item.allowedLevels = data.allowedLevels;
    if (data.description !== undefined) item.description = data.description.trim();
    if (data.isActive !== undefined) item.isActive = data.isActive;
    return item.save();
  }

  async deleteScheme(user: AuthUser, id: string): Promise<void> {
    this.assertAdmin(user);
    const item = await this.schemeModel.findById(id).exec();
    if (!item) throw new NotFoundException('Không tìm thấy thang đo.');
    item.isActive = false;
    await item.save();
  }

  private assertAdmin(user: AuthUser): void {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');
    if (!isSystemAdmin && !isMajorHead) {
      throw new BadRequestException('Chỉ Quản trị viên hệ thống hoặc Trưởng ngành mới có quyền thực hiện thao tác này.');
    }
  }
}
