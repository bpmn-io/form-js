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

A form whose root holds only `page`s shows one page at a time. Pages hidden by a condition are skipped.

Your application renders the navigation via the `paging` service, or via [form actions](#form-actions):

```javascript
const paging = form.get('paging');

// Back unless `isFirst`, Next unless `isLast`, Submit otherwise
form.on('paging.changed', ({ isFirst, isLast }) => {
  renderNavigation({ isFirst, isLast });
});

back.onclick = () => paging.previous();
next.onclick = () => paging.next(); // validates the current page
submit.onclick = () => form.submit();
```

Optionally render a page header for multi-page forms, off by default:

```javascript
new Form({ container, paging: { renderHeader: 'progress' | 'steps' } });
```

### Form actions

The `formActions` service tells which actions, such as _Back_, _Next_ and _Submit_, a form offers and whether they are available. Let the form render them as buttons below its content:

```javascript
const form = new Form({ container, formActions: { render: true } });
```

Or render your own buttons from them:

```javascript
const formActions = form.get('formActions');

form.on('formActions.changed', ({ actions }) => {
  renderButtons(actions); // [ { id, role, label, available, ... } ]
});

button.onclick = () => formActions.invoke(action.id);
```

By default, a form offers _Back_ and _Next_ if it is multi-page, and _Submit_ unless it has a submit button of its own.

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

### `paging.changed :: { page, pages, index, isFirst, isLast }`

Fired whenever the current page or the included pages of a multi-page form change.

### `formActions.changed :: { actions }`

Fired whenever the actions a form offers, or their availability, change.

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
