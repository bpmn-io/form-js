import { expect } from 'chai';
import { act } from '@testing-library/preact/pure';
import userEvent from '@testing-library/user-event';

import { createForm, Form } from '../../../../src';
import '../../../TestHelper';

import pagingSchema from './paging.json';

const bar = {
  id: 'Controls',
  type: 'formcontrols',
  components: [
    { id: 'Previous', type: 'button', action: 'previous', label: 'Previous' },
    { id: 'Save', type: 'button', action: 'signal', signal: { name: 'saveDraft' }, label: 'Save {{name}}' },
    { id: 'Next', type: 'button', action: 'next', label: 'Continue' },
    { id: 'Send', type: 'button', action: 'submit', label: 'Send' },
  ],
};

const schema = { ...pagingSchema, components: [...pagingSchema.components, bar] };

describe('features/formControls', function () {
  let form, container;

  async function bootstrap(options = {}) {
    container = document.body.appendChild(document.createElement('div'));

    await act(async () => {
      form = await createForm({ container, schema, debounce: false, ...options });
    });
  }

  function available() {
    return form
      .get('formControls')
      .getAll()
      .filter((action) => action.available)
      .map(({ id }) => id);
  }

  afterEach(function () {
    form?.destroy();
    container?.remove();
  });

  it('resolves actions and emits changes as the current page changes', async function () {
    // given
    await bootstrap({ data: { name: 'Alex', age: 30 }, formControls: { render: false } });
    const controls = form.get('formControls');
    let updated;
    form.on('formControls.changed', ({ controls }) => {
      updated = controls;
    });

    // assume
    expect(available()).to.eql(['Save', 'Next']);
    expect(controls.getAll()[1]).to.eql({
      id: 'Save',
      label: 'Save Alex',
      role: 'signal',
      placement: 'footer',
      available: true,
      signal: { name: 'saveDraft' },
    });
    expect(container.querySelector('.fjs-form-actions button').getClientRects()).to.have.length(0);

    // when
    await act(() => {
      expect(controls.invoke('Next')).to.be.true;
    });

    // then
    expect(available()).to.eql(['Previous', 'Save', 'Send']);
    expect(updated).to.eql(controls.getAll());
    expect(form.get('paging').getCurrentPage().id).to.eql('Page_summary');
  });

  it('allows saving invalid data without submitting it or validating other pages', async function () {
    // given
    await bootstrap({ data: { age: 30, guardian: 'hidden' } });
    let signal;
    form.on('signal', (event) => {
      signal = event;
    });

    // when
    await userEvent.click(container.querySelector('[data-action="signal"]'));

    // then
    expect(signal.name).to.eql('saveDraft');
    expect(signal.path).to.eql([]);
    expect(signal.data).not.to.have.property('guardian');

    // when
    await userEvent.click(container.querySelector('[data-action="next"]'));

    // then
    expect(form.get('formControls').invoke('Send')).to.be.false;
    expect(form.get('paging').getCurrentPage().id).to.eql('Page_person');
    expect(form._getState().errors).to.have.property('Field_name');
  });

  it('keeps an authored empty bar from falling back to default navigation or Enter', async function () {
    // given
    await bootstrap({
      schema: { ...pagingSchema, components: [...pagingSchema.components, { ...bar, components: [] }] },
      data: { name: 'Alex', age: 30 },
    });

    // when
    await userEvent.type(container.querySelector('input[id$="Field_name"]'), '{enter}');

    // then
    expect(container.querySelector('.fjs-page-navigation')).not.to.exist;
    expect(form.get('formControls').getAll()).to.eql([]);
    expect(form.get('paging').getCurrentPage().id).to.eql('Page_person');
  });

  it('renders the action bar after the content on single-page forms', async function () {
    // when
    await bootstrap({
      schema: { type: 'default', components: [{ type: 'textfield', key: 'name' }, bar] },
    });

    // then
    expect(container.querySelector('input, .fjs-form-actions')).to.equal(container.querySelector('input'));
    expect([...container.querySelectorAll('.fjs-form-actions button')].map((button) => button.dataset.action)).to.eql([
      'signal',
      'submit',
    ]);
  });

  it('rejects duplicate or misplaced controls on import without reordering', async function () {
    // given
    form = new Form();
    const invalid = { ...schema, components: [...schema.components, { ...bar, id: 'Other_controls' }] };

    // when
    const result = await form.importSchema(invalid).catch((error) => error);

    // then
    expect(result).to.be.instanceOf(Error);
    expect(result.message).to.include('at most once');
    const misplaced = { ...schema, components: [bar, ...pagingSchema.components] };
    const error = await form.importSchema(misplaced).catch((error) => error);
    expect(error.message).to.include('last at the root');
  });

  it('preserves ordinary inline submit, reset, signal and Enter behavior without a bar', async function () {
    // given
    await bootstrap({
      schema: {
        type: 'default',
        components: [
          { type: 'textfield', key: 'name' },
          { id: 'Submit', type: 'button', action: 'submit', label: 'Submit' },
          { id: 'Reset', type: 'button', action: 'reset', label: 'Reset' },
          { id: 'Save', type: 'button', action: 'signal', signal: { name: 'saveDraft' }, label: 'Save' },
        ],
      },
      data: { name: 'Initial' },
    });
    const submitted = [];
    let signal;
    form.on('submit', ({ data }) => {
      submitted.push(data);
    });
    form.on('signal', (event) => {
      signal = event;
    });
    const input = container.querySelector('input');

    // when
    await userEvent.clear(input);
    await userEvent.type(input, 'Edited{enter}');
    await userEvent.click(container.querySelector('button[type="submit"]'));
    await userEvent.click(container.querySelector('.fjs-form-field-button button[type="button"]'));
    await userEvent.click(container.querySelector('button[type="reset"]'));

    // then
    expect(submitted).to.eql([{ name: 'Edited' }, { name: 'Edited' }]);
    expect(signal.data).to.eql({ name: 'Edited' });
    expect(input.value).to.eql('Initial');
  });
});
