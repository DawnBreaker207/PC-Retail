import { InjectionToken, Provider } from '@angular/core';

export interface BusinessRuleContext {
  action: string;
  payload?: any;
  userRole?: string;
  metadata?: Record<string, any>;
}

export interface BusinessRuleResult {
  passed: boolean;
  code?: string;
  message?: string;
}

export interface BusinessRule {
  readonly id: string;
  readonly name: string;
  readonly priority?: number;
  evaluate(context: BusinessRuleContext): BusinessRuleResult | Promise<BusinessRuleResult>;
}

/**
 * Multi-Provider token for registering pluggable, decoupled business validation rules.
 * Consumers can inject `BUSINESS_RULES` to receive an array of all registered rules across the app.
 */
export const BUSINESS_RULES = new InjectionToken<BusinessRule[]>('BUSINESS_RULES');

/**
 * Helper to easily provide a business rule into the multi-provider collection.
 */
export function provideBusinessRule(ruleClass: new (...args: any[]) => BusinessRule): Provider {
  return {
    provide: BUSINESS_RULES,
    useClass: ruleClass,
    multi: true,
  };
}

/**
 * Helper to provide a business rule instance or factory value into the multi-provider collection.
 */
export function provideBusinessRuleValue(rule: BusinessRule): Provider {
  return {
    provide: BUSINESS_RULES,
    useValue: rule,
    multi: true,
  };
}
