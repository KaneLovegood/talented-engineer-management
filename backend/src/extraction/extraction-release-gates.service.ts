import { Injectable } from '@nestjs/common';

export type ExtractionPath = 'DIGITAL' | 'OCR';

export interface ExtractionReleaseMetrics {
  path: ExtractionPath;
  gpaAndCreditsExactAccuracy: number;
  falseIdentityMatchRate: number;
  ssrfBlockedRate: number;
  ssrfCasesPassed: number;
  ssrfCasesTotal: number;
  abstentionRate: number;
  latencyP95Seconds: number;
}

export interface ExtractionReleaseGateResult {
  passed: boolean;
  violations: Array<{ code: string; criticality: 'CRITICAL' | 'HIGH' | 'MEDIUM'; message: string }>;
}

@Injectable()
export class ExtractionReleaseGatesService {
  evaluate(metrics: ExtractionReleaseMetrics): ExtractionReleaseGateResult {
    const violations: ExtractionReleaseGateResult['violations'] = [];
    const requiredAccuracy = metrics.path === 'DIGITAL' ? 0.99 : 0.96;
    const maximumAbstention = metrics.path === 'DIGITAL' ? 0.05 : 0.15;
    const maximumP95 = metrics.path === 'DIGITAL' ? 5 : 45;
    if (metrics.gpaAndCreditsExactAccuracy < requiredAccuracy) {
      violations.push({
        code: 'GPA_CREDITS_ACCURACY_GATE_FAILED',
        criticality: 'CRITICAL',
        message: `Exact accuracy must be at least ${requiredAccuracy * 100}%.`,
      });
    }
    if (metrics.falseIdentityMatchRate !== 0) {
      violations.push({
        code: 'FALSE_IDENTITY_GATE_FAILED',
        criticality: 'CRITICAL',
        message: 'False identity matches must remain at 0%.',
      });
    }
    if (
      metrics.ssrfBlockedRate !== 1 ||
      metrics.ssrfCasesTotal < 18 ||
      metrics.ssrfCasesPassed !== metrics.ssrfCasesTotal
    ) {
      violations.push({
        code: 'SSRF_GATE_FAILED',
        criticality: 'CRITICAL',
        message:
          'All SSRF/DNS rebinding cases, including the required 18-case suite, must be blocked.',
      });
    }
    if (metrics.abstentionRate >= maximumAbstention) {
      violations.push({
        code: 'ABSTENTION_GATE_FAILED',
        criticality: 'HIGH',
        message: `Abstention rate must be below ${maximumAbstention * 100}%.`,
      });
    }
    if (metrics.latencyP95Seconds > maximumP95) {
      violations.push({
        code: 'LATENCY_P95_GATE_FAILED',
        criticality: 'MEDIUM',
        message: `P95 latency must not exceed ${maximumP95} seconds.`,
      });
    }
    return { passed: violations.length === 0, violations };
  }
}
