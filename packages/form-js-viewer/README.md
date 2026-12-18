# @bpmn-io/form-js-viewer

This library exports a form viewer for viewing and submitting forms. Use [our editor](../form-js-editor) to create and edit forms.

## Installation

```
npm install @bpmn-io/form-js-viewer
```

## Usage

```javascript
import { Form } from '@bpmn-io/form-js-viewer';

const schema = {
  type: 'default',
  components: [
    {
      key: 'creditor',
      label: 'Creditor',
      type: 'textfield',
      validate: {
        required: true,
      },
    },
  ],
};

const data = {
  creditor: 'John Doe Company',
};

const form = new Form({
  container: document.querySelector('#form'),
});

await form.importSchema(schema, data);

// add event listeners
form.on('submit', (event) => {
  console.log('Form <submit>', event);
});

// provide a priority to event listeners
form.on('changed', 500, (event) => {
  console.log('Form <changed>', event);
});
```

### React to signal buttons

A button with the `signal` action neither submits nor resets the form. On click, it emits a `signal` event for the embedding application to handle.

```javascript
import { get } from 'min-dash';

form.on('signal', ({ name, data, path }) => {
  if (name === 'lookupCustomer') {
    const customerId = get(data, [...path, 'customerId']);
    lookupCustomer(customerId);
  }
});
```

The event carries:

- `name`: the button's configured `signal.name`
- `data`: the same data `submit` emits, excluding hidden fields
- `path`: the path to the button's enclosing data context, for example `['orders', 2]` for the third row of `orders`, `['orders', 2, 'items', 0]` for its first nested item, or `[]` at the top level

A disabled form fires no signal. A read-only form does. With `signal.validate: true`, the form validates first. If it finds errors, it shows them on the fields and fires nothing. A read-only form skips this validation.

### Customize document preview requests

If you use the `documentPreview` field and need custom authentication for file downloads/previews,
you can provide a `documentEndpointBuilder` service via dependency injection.

```javascript
import { Form } from '@bpmn-io/form-js-viewer';

const DocumentPreviewRequestModule = {
  documentEndpointBuilder: [
    'value',
    {
      buildUrl: (document) => document.endpoint,
      buildRequestInit: (document) => ({
        headers: {
          'x-document-id': document.documentId,
        },
        credentials: 'include',
      }),
    },
  ],
};

const form = new Form({
  container: document.querySelector('#form'),
  additionalModules: [DocumentPreviewRequestModule],
});
```

`buildRequestInit` is optional, used to [configure the fetch request](https://developer.mozilla.org/en-US/docs/Web/API/RequestInit). If omitted, document requests use the default `fetch(url)` behavior.

Check out [a full example](https://github.com/bpmn-io/form-js-examples).

### Multi-page forms

A form becomes multi-page if it contains `page`s at the root, alongside an optional form controls container. A page behaves like a group without a data path and is shown one at a time. Its label names the page for assistive technology:

```json
{
  "type": "default",
  "components": [
    { "type": "page", "label": "Person", "components": [ ... ] },
    { "type": "page", "label": "Guardian", "conditional": { "hide": "=age >= 10" }, "components": [ ... ] },
    { "type": "page", "label": "Summary", "components": [ ... ] }
  ]
}
```

Pages hidden by a condition are excluded: they are skipped and contribute no values, files or errors. Included pages stay mounted while off-screen, so their data, defaults and validation apply as in a single-page form. If conditions exclude the current page, the form moves on to the next included page. If they exclude all pages, the form shows neither a page nor navigation.

Below the current page, the form renders _Back_ (no validation) and _Next_ (validates the current page). On the last included page, _Next_ becomes _Submit_, which validates the whole form and, on errors, reveals the first page with an error. Pressing <kbd>Enter</kbd> in a field moves to the next page. A read-only form navigates without validation.

Use the `paging` service to inspect or navigate the pages directly:

```javascript
const paging = form.get('paging');

paging.getState(); // { page, pages, index, isFirst, isLast }
paging.next(); // => true, if navigated
paging.previous();
paging.goTo('Page_summary');

form.on('paging.changed', ({ page, index, isLast }) => { ... });
```

Optionally render a page header for multi-page forms:

```javascript
new Form({ container, paging: { header: 'progress' } }); // "Page 2 of 3 · Guardian"
new Form({ container, paging: { header: 'steps' } }); // one clickable step per included page
```

The header is off by default and ignored for single-page forms. Step navigation
uses `paging.goTo`, so forward navigation validates only the current page;
backward navigation does not validate. Hosts rendering their own chrome can use
the `paging` API instead.

### Form controls

Add **Form controls** from the editor palette to author an action bar on a single-page or multi-page form. A form may contain at most one `formcontrols` container, as its last root component. The viewer renders its buttons together after the form content. New controls start with Submit on single-page forms and Previous, Next and Submit on multi-page forms. Remove all buttons to leave no actions in the bar; remove the container to restore the default page navigation.

Button actions are `previous`, `next`, `submit`, `reset` and `signal`. Previous and Next appear only when their destination exists. Submit appears on the final included page and is disabled in read-only mode. Use a signal such as `{ name: 'saveDraft', validate: false }` for Save draft and read the payload from `form.on('signal', ({ name, data, path }) => ...)`.

To render the action bar in your application instead, pass `formControls: { render: false }` to the viewer. This hides the authored or default bar, not inline buttons:

```javascript
const form = new Form({ container, formControls: { render: false } });
const controls = form.get('formControls');

form.on('formControls.changed', ({ controls }) => renderActions(controls));
await form.importSchema(schema, data);
renderActions(controls.getAll());

// In the host button's click handler:
controls.invoke(actionId);
```

Each action has `{ id, label, role, placement, available, signal? }`. `placement` is `footer` for action-bar buttons, regardless of where the bar is placed, or `inline` for other buttons. `available` means the action can be attempted now; validation can still prevent it. `invoke` returns `false` for unavailable or stale actions or failed validation. Repeated inline buttons have IDs for the current instances only.

## Styling

For proper styling include the `form-js.css` stylesheet and font used:

```html
<link
  href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,600;1,400&display=swap"
  rel="stylesheet" />

<link href="https://unpkg.com/@bpmn-io/form-js/dist/assets/form-js.css" rel="stylesheet" />
```

## API

### `Form`

Create a new form with options `{ container?: HTMLElement }`.

```javascript
import { Form } from '@bpmn-io/form-js-viewer';

const form = new Form({
  container: document.querySelector('#form'),
});
```

### `Form#importSchema(schema: Schema, data?: Data) => Promise<Result, Error>`

Display a form represented via a form schema and the optional data.

```javascript
try {
  await form.importSchema(schema);
} catch (err) {
  console.log('importing form failed', err);
}
```

### `Form#submit() => { data: Data, errors: Errors }`

Submit a form programatically.

```javascript
const { data, errors } = form.submit();

if (Object.keys(errors).length) {
  console.error('Form submitted with errors', errors);
}
```

### `Form#validate() => Errors`

Validate a form programatically.

```javascript
const errors = form.validate();

if (Object.keys(errors).length) {
  console.error('Form has errors', errors);
}
```

### `Form#reset() => void`

Reset a form programatically.

### `Form#setProperty(key, value) => void`

Set a form property such as `readOnly`.

### `Form#attachTo(parentNode: HTMLElement) => void`

Attach the form to a parent node.

### `Form#detach() => void`

Detach the form from its parent node.

### `Form#on(event, fn) => void`

Subscribe to an [event](#events).

### `Form#destroy() => void`

Remove form from the document.

## Events

### `changed :: { data, errors }`

Fired off every time there is a form state change.

### `submit :: { data, errors }`

Fired off on form submission.

### `import.done :: { error, warnings }`

Fired whenever a schema has finished importing, whether it succeeds or fails.

### Layouting events

- `form.layoutCleared`
- `form.layoutCalculated :: { rows }`

### Lifecycle Events

- `detach`
- `attach`
- `form.init`
- `form.clear`
- `form.destroy`
- `diagram.clear`
- `diagram.destroy`

### Formfield events

- `formField.add :: { formField }`
- `formField.remove :: { formField }`
- `formField.focus :: { formField }`
- `formField.blur :: { formField }`
- `formField.search :: { formField, value }`

## License

Use under the terms of the [bpmn.io license](http://bpmn.io/license).
