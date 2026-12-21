import { FormRules } from './FormRules';
import { Rules } from './Rules';

export const RulesModule = {
  __init__: ['formRules'],
  rules: ['type', Rules],
  formRules: ['type', FormRules],
};

export { FormRules, Rules };
