import { AddTargetsModule } from '../add-targets';
import { EditorActionsModule } from '../editor-actions';

import { FormFieldContextActions } from './FormFieldContextActions';
import { AddActionProvider } from './AddActionProvider';
import { DeleteActionProvider } from './DeleteActionProvider';

export const ContextPadModule = {
  __depends__: [AddTargetsModule, EditorActionsModule],
  __init__: ['formFieldContextActions', 'addActionProvider', 'deleteActionProvider'],
  formFieldContextActions: ['type', FormFieldContextActions],
  addActionProvider: ['type', AddActionProvider],
  deleteActionProvider: ['type', DeleteActionProvider],
};

export { FormFieldContextActions } from './FormFieldContextActions';
export { AddActionProvider } from './AddActionProvider';
export { DeleteActionProvider } from './DeleteActionProvider';
