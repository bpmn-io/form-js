import commandModule from 'diagram-js/lib/command';

import { BehaviorModule } from './behavior';
import { RulesModule } from '../rules';
import { FormLayoutUpdater } from './FormLayoutUpdater';
import { Modeling } from './Modeling';

export const ModelingModule = {
  __depends__: [BehaviorModule, RulesModule, commandModule],
  __init__: ['formLayoutUpdater', 'modeling'],
  formLayoutUpdater: ['type', FormLayoutUpdater],
  modeling: ['type', Modeling],
};
