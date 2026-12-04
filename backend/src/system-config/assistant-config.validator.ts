import { ValidatorConstraint, type ValidatorConstraintInterface } from 'class-validator';

import { isValidProviderBaseUrl } from './assistant-secret.util';

const ALLOWED_AUDIENCES = new Set(['STUDENT', 'STAFF', 'BOTH']);
const ALLOWED_PROVIDERS = new Set(['openrouter', 'gemini', 'groq', 'openai-compatible', 'ollama']);
const ALLOWED_ROLES = new Set(['general', 'fast', 'smart']);
const ALLOWED_ROUTING_STRATEGIES = new Set(['priority_fallback', 'smart_routing']);

const ALLOWED_ASSISTANT_CONFIG_KEYS = new Set([
  'assistantName',
  'enabled',
  'knowledgeDocuments',
  'modelOverride',
  'orchestration',
  'providers',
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
const ALLOWED_PROVIDER_KEYS = new Set([
  'apiKey',
  'apiKeyConfigured',
  'apiKeyMask',
  'baseUrl',
  'enabled',
  'id',
  'label',
  'model',
  'priority',
  'provider',
  'role',
  'supportsTools',
]);
const ALLOWED_ORCHESTRATION_KEYS = new Set([
  'allowEnvFallback',
  'enableHybridPreGrounding',
  'maxToolIterations',
  'routingStrategy',
  'strictGrounding',
]);

const MAX_KNOWLEDGE_DOCUMENTS = 50;
const MAX_DOC_CONTENT_LENGTH = 25_000;
const MAX_PROVIDERS = 10;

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

function isValidProviderItem(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return false;
  }
  const item = raw as Record<string, unknown>;
  if (!Object.keys(item).every((key) => ALLOWED_PROVIDER_KEYS.has(key))) {
    return false;
  }
  if (typeof item.id !== 'string' || !item.id.trim() || item.id.length > 120) {
    return false;
  }
  if (typeof item.label !== 'string' || !item.label.trim() || item.label.length > 120) {
    return false;
  }
  if (typeof item.provider !== 'string' || !ALLOWED_PROVIDERS.has(item.provider)) {
    return false;
  }
  if (
    typeof item.baseUrl !== 'string' ||
    item.baseUrl.length > 400 ||
    !isValidProviderBaseUrl(item.baseUrl)
  ) {
    return false;
  }
  if (typeof item.model !== 'string' || !item.model.trim() || item.model.length > 180) {
    return false;
  }
  if (typeof item.enabled !== 'boolean') {
    return false;
  }
  if (
    typeof item.priority !== 'number' ||
    !Number.isInteger(item.priority) ||
    item.priority < 1 ||
    item.priority > 100
  ) {
    return false;
  }
  if (typeof item.role !== 'string' || !ALLOWED_ROLES.has(item.role)) {
    return false;
  }
  if (item.supportsTools !== undefined && typeof item.supportsTools !== 'boolean') {
    return false;
  }
  if (item.apiKey !== undefined && (typeof item.apiKey !== 'string' || item.apiKey.length > 1000)) {
    return false;
  }
  if (item.apiKeyConfigured !== undefined && typeof item.apiKeyConfigured !== 'boolean') {
    return false;
  }
  if (
    item.apiKeyMask !== undefined &&
    (typeof item.apiKeyMask !== 'string' || item.apiKeyMask.length > 120)
  ) {
    return false;
  }
  return true;
}

function isValidOrchestration(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return false;
  }
  const item = raw as Record<string, unknown>;
  if (!Object.keys(item).every((key) => ALLOWED_ORCHESTRATION_KEYS.has(key))) {
    return false;
  }
  if (
    item.routingStrategy !== undefined &&
    (typeof item.routingStrategy !== 'string' ||
      !ALLOWED_ROUTING_STRATEGIES.has(item.routingStrategy))
  ) {
    return false;
  }
  if (item.allowEnvFallback !== undefined && typeof item.allowEnvFallback !== 'boolean') {
    return false;
  }
  if (
    item.enableHybridPreGrounding !== undefined &&
    typeof item.enableHybridPreGrounding !== 'boolean'
  ) {
    return false;
  }
  if (item.strictGrounding !== undefined && typeof item.strictGrounding !== 'boolean') {
    return false;
  }
  if (
    item.maxToolIterations !== undefined &&
    (typeof item.maxToolIterations !== 'number' ||
      !Number.isInteger(item.maxToolIterations) ||
      item.maxToolIterations < 1 ||
      item.maxToolIterations > 6)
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
    (typeof config.modelOverride !== 'string' || config.modelOverride.length > 180)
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
  if (config.providers !== undefined) {
    if (!Array.isArray(config.providers) || config.providers.length > MAX_PROVIDERS) {
      return false;
    }
    if (!config.providers.every(isValidProviderItem)) {
      return false;
    }
  }
  if (config.orchestration !== undefined && !isValidOrchestration(config.orchestration)) {
    return false;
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
