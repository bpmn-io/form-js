import BaseRules from 'diagram-js/lib/features/rules/Rules';

/**
 * @typedef { { allowed: boolean|null, reason?: string } } RuleCheckResult
 */

/**
 * Rules that, in addition to whether an action is allowed,
 * explain why it is not.
 */
export class Rules extends BaseRules {
  /**
   * Check whether an action is allowed in the given context, and why.
   *
   * Rule providers explain their decision by setting `context.reason`.
   * The given context is not modified.
   *
   * @param {string} action
   * @param {Object} [context]
   *
   * @return {RuleCheckResult}
   */
  check(action, context = {}) {
    const checkContext = { ...context };

    const allowed = this.allowed(action, checkContext);

    return {
      allowed,
      reason: checkContext.reason,
    };
  }
}
