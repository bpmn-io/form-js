import { FormActionsRules } from './FormActionsRules';
import { FormRules } from './FormRules';
import { PagingRules } from './PagingRules';
import { Rules } from './Rules';

export const RulesModule = {
  __init__: ['formRules', 'pagingRules', 'formActionsRules'],
  rules: ['type', Rules],
  formRules: ['type', FormRules],
  pagingRules: ['type', PagingRules],
  formActionsRules: ['type', FormActionsRules],
};

export { FormActionsRules, FormRules, PagingRules, Rules };
