import { ValidatorConstraint, type ValidatorConstraintInterface } from 'class-validator';

const ALLOWED_AUDIENCES = new Set(['STUDENT', 'STAFF', 'BOTH']);
const ALLOWED_ASSISTANT_CONFIG_KEYS = new Set([
  'assistantName',
  'enabled',
  'knowledgeDocuments',
  'modelOverride',
  'systemInstructions',
  'temperature',
  'welcomeGreeting',
]);
const ALLOWED_DOC_KEYS = new Set([
  'audience',
  'category',
  'content',
  'id',
  'isActive',
  'title',
  'updatedAt',
]);

const MAX_KNOWLEDGE_DOCUMENTS = 50;
const MAX_DOC_CONTENT_LENGTH = 25_000;

function isValidKnowledgeDocument(doc: unknown): boolean {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return false;
  }
  const item = doc as Record<string, unknown>;
  if (!Object.keys(item).every((key) => ALLOWED_DOC_KEYS.has(key))) {
    return false;
  }
  if (typeof item.id !== 'string' || !item.id.trim() || item.id.length > 120) {
    return false;
  }
  if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 240) {
    return false;
  }
  if (typeof item.category !== 'string' || item.category.length > 120) {
    return false;
  }
  if (typeof item.content !== 'string' || item.content.length > MAX_DOC_CONTENT_LENGTH) {
    return false;
  }
  if (typeof item.audience !== 'string' || !ALLOWED_AUDIENCES.has(item.audience)) {
    return false;
  }
  if (typeof item.isActive !== 'boolean') {
    return false;
  }
  if (
    item.updatedAt !== undefined &&
    (typeof item.updatedAt !== 'string' || item.updatedAt.length > 64)
  ) {
    return false;
  }
  return true;
}

export function isValidAssistantConfig(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const config = value as Record<string, unknown>;
  if (!Object.keys(config).every((key) => ALLOWED_ASSISTANT_CONFIG_KEYS.has(key))) {
    return false;
  }
  if (config.enabled !== undefined && typeof config.enabled !== 'boolean') {
    return false;
  }
  if (
    config.assistantName !== undefined &&
    (typeof config.assistantName !== 'string' || config.assistantName.length > 120)
  ) {
    return false;
  }
  if (
    config.welcomeGreeting !== undefined &&
    (typeof config.welcomeGreeting !== 'string' || config.welcomeGreeting.length > 500)
  ) {
    return false;
  }
  if (
    config.systemInstructions !== undefined &&
    (typeof config.systemInstructions !== 'string' || config.systemInstructions.length > 4000)
  ) {
    return false;
  }
  if (
    config.modelOverride !== undefined &&
    (typeof config.modelOverride !== 'string' || config.modelOverride.length > 120)
  ) {
    return false;
  }
  if (
    config.temperature !== undefined &&
    (typeof config.temperature !== 'number' ||
      !Number.isFinite(config.temperature) ||
      config.temperature < 0 ||
      config.temperature > 1)
  ) {
    return false;
  }
  if (config.knowledgeDocuments !== undefined) {
    if (
      !Array.isArray(config.knowledgeDocuments) ||
      config.knowledgeDocuments.length > MAX_KNOWLEDGE_DOCUMENTS
    ) {
      return false;
    }
    if (!config.knowledgeDocuments.every(isValidKnowledgeDocument)) {
      return false;
    }
  }
  return true;
}

@ValidatorConstraint({ name: 'isAssistantConfig', async: false })
export class IsAssistantConfigConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return isValidAssistantConfig(value);
  }

  defaultMessage(): string {
    return 'Cấu hình Trợ lý ảo chứa trường không hợp lệ hoặc vượt quá giới hạn cho phép.';
  }
}
