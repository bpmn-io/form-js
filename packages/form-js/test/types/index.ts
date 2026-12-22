// Verifies that the published types resolve for a strict TypeScript
// project that also checks library types (`skipLibCheck: false`)
import { Form, FormEditor, FormPlayground, createForm, createFormEditor } from '@bpmn-io/form-js';

const container = document.createElement('div');
const schema = { type: 'default', components: [] };

export const form: Form = new Form({ container });
export const createdForm: Promise<Form> = createForm({ container, schema, properties: { readOnly: true } });

export const editor: FormEditor = new FormEditor({ container });
export const createdEditor: Promise<FormEditor> = createFormEditor({ container, schema });

export const playground = new FormPlayground({
  container,
  schema,
  data: {},
  viewerProperties: { readOnly: true },
  editorProperties: {},
});
