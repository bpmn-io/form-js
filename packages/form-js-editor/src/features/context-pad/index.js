import { FormFieldContextActions } from './FormFieldContextActions';
import { DeleteActionProvider } from './DeleteActionProvider';
import { EditorActionsModule } from '../editor-actions';

export const ContextPadModule = {
  __depends__: [EditorActionsModule],
  __init__: ['formFieldContextActions', 'deleteActionProvider'],
  formFieldContextActions: ['type', FormFieldContextActions],
  deleteActionProvider: ['type', DeleteActionProvider],
};

export { FormFieldContextActions } from './FormFieldContextActions';
export { DeleteActionProvider } from './DeleteActionProvider';
