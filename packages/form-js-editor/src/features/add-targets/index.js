import { RulesModule } from '../rules';

import { AddTargets } from './AddTargets';

export const AddTargetsModule = {
  __depends__: [RulesModule],
  addTargets: ['type', AddTargets],
};

export { AddTargets };
