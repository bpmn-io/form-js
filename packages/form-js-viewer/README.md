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

A form becomes multi-page if its root components are `page`s. A page behaves like a group without a data path and is shown one at a time. Its label names the page for assistive technology:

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

Pages hidden by a condition are excluded: they are skipped and contribute no values, files or errors. Included pages stay mounted while off-screen, so their data, defaults and validation apply as in a single-page form. If conditions exclude the current page, the form moves on to the next included page. If they exclude all pages, the form shows no page.

The form renders the current page only. Your application renders the navigation, e.g. _Back_, _Next_ and _Submit_ buttons, via the `paging` service, or via [form actions](#form-actions):

```javascript
const paging = form.get('paging');

// update your navigation as the current page or the included pages change:
// Back unless `isFirst`, Next unless `isLast`, Submit otherwise
form.on('paging.changed', ({ page, isFirst, isLast }) => { ... });

paging.isPaged(); // whether the form is multi-page
paging.getState(); // { page, pages, index, isFirst, isLast }
paging.next(); // validates the current page => true, if navigated
paging.previous(); // no validation
paging.goTo('Page_summary');

form.submit(); // validates the whole form, revealing the first page with an error
```

`isFirst` and `isLast` tell whether no included page comes before or after the current one. Both hold if there is no current page, i.e. if conditions exclude all pages or the form is single-page. `paging.changed` carries `getState()`. It fires after every import (a single-page form gets `page: null, pages: []`), on navigation, when submit reveals a page with errors, on reset, and when conditions include or exclude pages. It does not fire on value changes that leave the current page and the included pages unchanged, on validation errors, or when the form turns read-only or disabled.

A read-only form navigates without validation. Pressing <kbd>Enter</kbd> in a field submits the form on the last page only.

### Form actions

The `formActions` service tells which actions a form offers, so your application can render them in its own UI:

```javascript
const formActions = form.get('formActions');

formActions.getAll(); // [ { id, role, label, placement, available, signal? } ]
formActions.invoke('next'); // runs an available action => true, if it succeeded

// update your UI as the actions change
form.on('formActions.changed', ({ actions }) => { ... });
```

An action has a `role`: `previous`, `next`, `submit`, `reset` or `signal`. Each authored button is an `inline` action. The form adds `footer` actions by default: _Back_ and _Next_ on multi-page forms, and _Submit_ unless the form has a submit button of its own.

To choose the footer actions, add an `actions` field as the last root component. Its buttons replace the defaults; without buttons, the form has no footer actions. It may contain buttons only and appears at most once, in a row of its own:

```json
{
  "type": "default",
  "components": [
    { "type": "page", "label": "Person", "components": [ ... ] },
    { "type": "page", "label": "Summary", "components": [ ... ] },
    {
      "type": "actions",
      "components": [
        { "type": "button", "action": "previous", "label": "Back" },
        { "type": "button", "action": "signal", "label": "Save draft", "signal": { "name": "saveDraft" } },
        { "type": "button", "action": "next", "label": "Next" },
        { "type": "button", "action": "submit", "label": "Submit" }
      ]
    }
  ]
}
```

An action is `available` if it applies on the current page and the form permits it. _Back_ applies after the first page, _Next_ before the last one, and _Submit_ on the last one. A disabled form permits no action. A read-only form permits navigation and signals, but not submit or reset. `formActions.changed` fires after every import and reset, and whenever `getAll()` changes.

To let the form render its footer actions as buttons below the content, enable rendering:

```javascript
const form = new Form({
  container,
  formActions: { render: true },
});
```

With rendering enabled, pressing <kbd>Enter</kbd> in a field before the last page moves to the next page. Rendering is off by default, then the form renders no footer actions.

Your application may also ignore form actions and render its own buttons via `paging` and `form.submit()`.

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
