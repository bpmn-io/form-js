import { expect } from 'chai';
import { act } from '@testing-library/preact/pure';
import userEvent from '@testing-library/user-event';

import { createForm, Form } from '../../../../src';

import { isSingleStart } from '../../../TestHelper';

import pagingSchema from '../paging/paging.json';

const singleStart = isSingleStart('formActions');

const singlePageSchema = {
  type: 'default',
  components: [
    { id: 'Field_name', type: 'textfield', key: 'name', label: 'Name', validate: { required: true } },
    { id: 'Field_accept', type: 'checkbox', key: 'accept', label: 'Accept' },
  ],
};

const submitButton = { id: 'Button_submit', type: 'button', action: 'submit', label: 'Send' };

describe('features/formActions', function () {
  let container, form;

  const bootstrapForm = (options) => {
    return act(async () => {
      form = await createForm({ container, schema: pagingSchema, debounce: false, ...options });
    });
  };

  const getActions = () =>
    form
      .get('formActions')
      .getAll()
      .map(({ id, role, placement, available }) => ({ id, role, placement, available }));

  const getAvailable = () =>
    form
      .get('formActions')
      .getAll()
      .filter(({ available }) => available)
      .map(({ id }) => id);

  const update = (id, value) =>
    act(() => {
      const fieldInstance = form
        .get('formFieldInstanceRegistry')
        .getAll()
        .find((instance) => instance.id === id);

      form._update({ fieldInstance, value });
    });

  const invoke = async (id) => {
    let result;

    await act(() => {
      result = form.get('formActions').invoke(id);
    });

    return result;
  };

  const getButtons = () => [...container.querySelectorAll('.fjs-form-actions .fjs-button')];

  beforeEach(function () {
    container = document.createElement('div');

    document.body.appendChild(container);
  });

  !singleStart &&
    afterEach(function () {
      document.body.removeChild(container);
      form && form.destroy();
      form = null;
    });

  describe('getAll', function () {
    (singleStart ? it.only : it)('should resolve default actions of multi-page form', async function () {
      // when
      await bootstrapForm({ data: { name: 'Bob', age: 30 } });

      // then
      expect(getActions()).to.eql([
        { id: 'previous', role: 'previous', placement: 'footer', available: false },
        { id: 'next', role: 'next', placement: 'footer', available: true },
        { id: 'submit', role: 'submit', placement: 'footer', available: false },
      ]);

      expect(
        form
          .get('formActions')
          .getAll()
          .map(({ label }) => label),
      ).to.eql(['Back', 'Next', 'Submit']);

      // when
      await act(() => form.get('paging').next());

      // then
      expect(getAvailable()).to.eql(['previous', 'submit']);
    });

    it('should resolve default submit of single-page form', async function () {
      // when
      await bootstrapForm({ schema: singlePageSchema });

      // then
      expect(getActions()).to.eql([{ id: 'submit', role: 'submit', placement: 'footer', available: true }]);
    });

    it('should resolve submit if conditions exclude all pages', async function () {
      // given
      const schema = {
        ...pagingSchema,
        components: pagingSchema.components.map((page) => ({ ...page, conditional: { hide: '=true' } })),
      };

      // when
      await bootstrapForm({ schema });

      // then
      expect(getAvailable()).to.eql(['submit']);
    });

    it('should resolve authored buttons instead of default submit', async function () {
      // given
      const schema = {
        ...singlePageSchema,
        components: [
          ...singlePageSchema.components,

          // hidden until accepted: the form still submits via its own button only
          { ...submitButton, conditional: { hide: '=accept != true' } },
          { id: 'Button_save', type: 'button', action: 'signal', label: 'Save {{name}}', signal: { name: 'save' } },
        ],
      };

      // when
      await bootstrapForm({ schema, data: { name: 'Bob' } });

      // then
      expect(form.get('formActions').getAll()).to.eql([
        { id: 'Button_submit', role: 'submit', label: 'Send', placement: 'inline', available: false },
        {
          id: 'Button_save',
          role: 'signal',
          label: 'Save Bob',
          placement: 'inline',
          available: true,
          signal: { name: 'save' },
        },
      ]);

      // when
      await update('Field_accept', true);

      // then
      expect(getAvailable()).to.eql(['Button_submit', 'Button_save']);
    });

    it('should let read-only form navigate, but not submit', async function () {
      // when
      await bootstrapForm({ properties: { readOnly: true } });

      // then
      expect(getAvailable()).to.eql(['next']);

      // when
      await act(() => form.get('paging').next());

      // then
      expect(getAvailable()).to.eql(['previous']);
    });

    it('should make nothing available in disabled form', async function () {
      // when
      await bootstrapForm({ properties: { disabled: true }, data: { name: 'Bob', age: 30 } });

      // then
      expect(getAvailable()).to.be.empty;
    });
  });

  describe('invoke', function () {
    it('should navigate, validating the current page', async function () {
      // given
      await bootstrapForm();

      // when
      const navigated = await invoke('next');

      // then
      expect(navigated).to.be.false;
      expect(form._getState().errors).to.have.keys('Field_name', 'Field_age');

      // when
      await act(() => form.setProperty('readOnly', true));

      // then
      expect(await invoke('next')).to.be.true;
      expect(await invoke('previous')).to.be.true;
    });

    it('should submit', async function () {
      // given
      await bootstrapForm({ schema: singlePageSchema, data: { name: 'Bob' } });

      const submissions = [];

      form.on('submit', (event) => submissions.push(event));

      // when
      const submitted = await invoke('submit');

      // then
      expect(submitted).to.be.true;
      expect(submissions).to.have.length(1);
    });

    it('should signal', async function () {
      // given
      const schema = {
        type: 'default',
        components: [{ id: 'Button_save', type: 'button', action: 'signal', signal: { name: 'save' } }],
      };

      await bootstrapForm({ schema });

      const signals = [];

      form.on('signal', ({ name }) => signals.push(name));

      // when
      await invoke('Button_save');

      // then
      expect(signals).to.eql(['save']);
    });

    it('should NOT run unavailable action', async function () {
      // given
      await bootstrapForm({ properties: { disabled: true }, data: { name: 'Bob', age: 30 } });

      // when
      const navigated = form.get('formActions').invoke('next');

      // then
      expect(navigated).to.be.false;
      expect(form.get('paging').getCurrentPage().id).to.eql('Page_person');
    });

    it('should NOT run unknown action', async function () {
      // given
      await bootstrapForm();

      // then
      expect(form.get('formActions').invoke('unknown')).to.be.false;
    });
  });

  describe('formActions.changed', function () {
    it('should fire after import and on effective change only', async function () {
      // given
      const events = [];

      form = new Form({ container, debounce: false });

      form.on('formActions.changed', (event) => events.push(event));

      // when
      await act(() => form.importSchema(pagingSchema, { age: 30 }));

      // then
      expect(events).to.have.length(1);
      expect(events[0].actions).to.eql(form.get('formActions').getAll());

      // when
      await update('Field_name', 'Bob');

      // then
      expect(events).to.have.length(1);

      // when
      await act(() => form.get('paging').next());

      // then
      expect(events).to.have.length(2);
      expect(events[1].actions).to.eql(form.get('formActions').getAll());
    });
  });

  describe('render', function () {
    it('should NOT render by default', async function () {
      // when
      await bootstrapForm();

      // then
      expect(container.querySelector('.fjs-form-actions')).not.to.exist;
    });

    it('should render footer actions of multi-page form', async function () {
      // given
      await bootstrapForm({ formActions: { render: true }, data: { name: 'Bob', age: 30 } });

      // assume
      expect(getButtons().map((button) => button.textContent)).to.eql(['Next']);

      // when
      await act(() => getButtons()[0].click());

      // then
      expect(form.get('paging').getCurrentPage().id).to.eql('Page_summary');
      expect(getButtons().map((button) => button.textContent)).to.eql(['Back', 'Submit']);
    });

    it('should render submit of single-page form', async function () {
      // given
      await bootstrapForm({ schema: singlePageSchema, formActions: { render: true }, data: { name: 'Bob' } });

      const submissions = [];

      form.on('submit', (event) => submissions.push(event));

      // assume
      expect(getButtons().map((button) => button.textContent)).to.eql(['Submit']);

      // when
      await act(() => getButtons()[0].click());

      // then
      expect(submissions).to.have.length(1);
    });

    it('should NOT add submit to form with its own', async function () {
      // when
      await bootstrapForm({
        schema: { ...singlePageSchema, components: [...singlePageSchema.components, submitButton] },
        formActions: { render: true },
      });

      // then
      expect(container.querySelectorAll('.fjs-button')).to.have.length(1);
      expect(getButtons()).to.be.empty;
    });

    it('should disable unavailable actions', async function () {
      // when
      await bootstrapForm({ formActions: { render: true }, properties: { disabled: true } });

      // then
      expect(getButtons().map((button) => button.disabled)).to.eql([true]);
    });

    describe('Enter', function () {
      it('should navigate to next page', async function () {
        // given
        await bootstrapForm({ formActions: { render: true }, data: { name: 'Bob' } });

        // when
        await userEvent.type(container.querySelector('input[id$="Field_age"]'), '30{enter}');

        // then
        expect(form.get('paging').getCurrentPage().id).to.eql('Page_summary');
      });

      it('should NOT navigate if not rendered', async function () {
        // given
        await bootstrapForm({ data: { name: 'Bob' } });

        // when
        await userEvent.type(container.querySelector('input[id$="Field_age"]'), '30{enter}');

        // then
        expect(form.get('paging').getCurrentPage().id).to.eql('Page_person');
      });
    });

    describe('layout', function () {
      const signalButton = { id: 'Button_save', type: 'button', action: 'signal', label: 'Save draft' };

      const expectActionRow = (buttons, primaryLabel) => {
        const fields = [...container.querySelectorAll('.fjs-input-group')].filter(
          (field) => field.getClientRects().length,
        );
        const rects = buttons.map((button) => button.getBoundingClientRect());

        // buttons share one row below the content, starting at the field edge...
        expect(new Set(rects.map(({ top }) => top)).size).to.eql(1);
        expect(rects[0].top).to.be.above(fields[fields.length - 1].getBoundingClientRect().bottom);
        expect(rects[0].left).to.eql(fields[0].getBoundingClientRect().left);

        // ...adjacent, not spread over columns
        rects.slice(1).forEach((rect, index) => {
          expect(rect.left - rects[index].right).to.be.within(1, 24);
        });

        // one primary action
        const primary = buttons.filter((button) => getComputedStyle(button).fontWeight === '600');

        expect(primary.map((button) => button.textContent)).to.eql([primaryLabel]);
      };

      it('should lay out actions of multi-page form in one row', async function () {
        // given
        await bootstrapForm({ formActions: { render: true }, data: { name: 'Bob', age: 30 } });

        // when
        await act(() => form.get('paging').goTo('Page_summary'));

        // then
        expectActionRow(getButtons(), 'Submit');
      });

      it('should lay out actions of single-page form in one row', async function () {
        // when
        await bootstrapForm({ schema: singlePageSchema, formActions: { render: true } });

        // then
        expectActionRow(getButtons(), 'Submit');
      });

      it('should lay out actions field of single-page form in one row', async function () {
        // when
        await bootstrapForm({
          schema: {
            ...singlePageSchema,
            components: [
              ...singlePageSchema.components,
              {
                type: 'actions',
                components: [
                  { type: 'button', action: 'reset', label: 'Reset', layout: { row: 'Row_actions' } },
                  { ...signalButton, signal: { name: 'saveDraft' }, layout: { row: 'Row_actions' } },
                  { ...submitButton, layout: { row: 'Row_actions' } },
                ],
              },
            ],
          },
          formActions: { render: true },
        });

        // then
        expectActionRow(getButtons(), 'Send');
      });

      it('should keep authored buttons in place', async function () {
        // when
        await bootstrapForm({
          schema: { ...singlePageSchema, components: [...singlePageSchema.components, signalButton] },
          formActions: { render: true },
        });

        // then
        const inline = container.querySelector('.fjs-form-field-button button');
        const footer = getButtons()[0];

        expect(inline.closest('.fjs-form-actions')).not.to.exist;
        expect(footer.getBoundingClientRect().top).to.be.above(inline.getBoundingClientRect().bottom);
      });

      it('should wrap actions that do not fit', async function () {
        // given
        container.style.width = '240px';

        await bootstrapForm({ formActions: { render: true }, data: { name: 'Bob', age: 30 } });

        // when
        await act(() => form.get('paging').goTo('Page_summary'));

        // then
        const bar = container.querySelector('.fjs-form-actions').getBoundingClientRect();
        const rects = getButtons().map((button) => button.getBoundingClientRect());

        expect(rects[1].top).to.be.above(rects[0].top);
        expect(rects[1].left).to.eql(rects[0].left);

        rects.forEach((rect) => expect(rect.right).to.be.at.most(bar.right));
      });
    });
  });

  describe('actions field', function () {
    const actionsField = (components) => ({ id: 'Actions_1', type: 'actions', components });

    const withActions = (schema, components) => ({
      ...schema,
      components: [...schema.components, actionsField(components)],
    });

    const pagedSchema = withActions(pagingSchema, [
      { id: 'Button_back', type: 'button', action: 'previous', label: 'Back' },
      { id: 'Button_save', type: 'button', action: 'signal', label: 'Save draft', signal: { name: 'saveDraft' } },
      { id: 'Button_next', type: 'button', action: 'next', label: 'Continue' },
      { id: 'Button_send', type: 'button', action: 'submit', label: 'Send for {{name}}' },
    ]);

    const importError = async (schema) => {
      try {
        await bootstrapForm({ schema });
      } catch (error) {
        return error;
      }
    };

    it('should resolve its buttons instead of default actions', async function () {
      // when
      await bootstrapForm({ schema: pagedSchema, data: { name: 'Bob', age: 30 } });

      // then
      expect(
        form
          .get('paging')
          .getState()
          .pages.map(({ id }) => id),
      ).to.eql(['Page_person', 'Page_summary']);

      expect(getActions()).to.eql([
        { id: 'Button_back', role: 'previous', placement: 'footer', available: false },
        { id: 'Button_save', role: 'signal', placement: 'footer', available: true },
        { id: 'Button_next', role: 'next', placement: 'footer', available: true },
        { id: 'Button_send', role: 'submit', placement: 'footer', available: false },
      ]);

      expect(
        form
          .get('formActions')
          .getAll()
          .map(({ label }) => label),
      ).to.eql(['Back', 'Save draft', 'Continue', 'Send for Bob']);

      // when
      await invoke('Button_next');

      // then
      expect(getAvailable()).to.eql(['Button_back', 'Button_save', 'Button_send']);
    });

    it('should resolve no footer actions if empty', async function () {
      // when
      await bootstrapForm({ schema: withActions(singlePageSchema, []) });

      // then
      expect(getActions()).to.be.empty;
    });

    it('should signal', async function () {
      // given
      await bootstrapForm({ schema: pagedSchema, data: { name: 'Bob', age: 30 } });

      const signals = [];

      form.on('signal', (event) => signals.push(event));

      // when
      const result = await invoke('Button_save');

      // then
      expect(result).to.be.true;
      expect(signals.map(({ name }) => name)).to.eql(['saveDraft']);
    });

    it('should render its buttons in the footer', async function () {
      // given
      await bootstrapForm({ schema: pagedSchema, formActions: { render: true }, data: { name: 'Bob', age: 30 } });

      // assume
      expect(getButtons().map((button) => button.textContent)).to.eql(['Save draft', 'Continue']);

      // when
      await act(() => getButtons()[1].click());

      // then
      expect(form.get('paging').getCurrentPage().id).to.eql('Page_summary');
      expect(getButtons().map((button) => button.textContent)).to.eql(['Back', 'Save draft', 'Send for Bob']);
    });

    it('should NOT render if rendering is off', async function () {
      // when
      await bootstrapForm({ schema: pagedSchema, data: { name: 'Bob', age: 30 } });

      // then
      expect(container.querySelector('.fjs-form-actions')).not.to.exist;
      expect(container.querySelector('.fjs-button')).not.to.exist;
    });

    it('should navigate via inline buttons', async function () {
      // given
      const schema = {
        ...pagingSchema,
        components: pagingSchema.components.map((page) =>
          page.id === 'Page_person'
            ? {
                ...page,
                components: [...page.components, { id: 'Button_inline', type: 'button', action: 'next', label: 'Go' }],
              }
            : page,
        ),
      };

      await bootstrapForm({ schema, data: { name: 'Bob', age: 30 } });

      // when
      await act(() => container.querySelector('.fjs-form-field-button button').click());

      // then
      expect(form.get('paging').getCurrentPage().id).to.eql('Page_summary');
    });

    describe('import', function () {
      it('should reject if not last at root', async function () {
        // when
        const error = await importError({
          ...singlePageSchema,
          components: [actionsField([]), ...singlePageSchema.components],
        });

        // then
        expect(error.message).to.eql('form actions must be the last component at the root of a form');
      });

      it('should reject if nested', async function () {
        // when
        const error = await importError({
          type: 'default',
          components: [{ type: 'group', components: [actionsField([])] }],
        });

        // then
        expect(error.message).to.eql('form actions must be the last component at the root of a form');
      });

      it('should reject if sharing a row', async function () {
        // when
        const error = await importError({
          type: 'default',
          components: [
            { type: 'textfield', key: 'name', layout: { row: 'Row_1' } },
            { ...actionsField([]), layout: { row: 'Row_1' } },
          ],
        });

        // then
        expect(error.message).to.eql('form actions must have a row of their own');
      });

      it('should reject other than buttons', async function () {
        // when
        const error = await importError(
          withActions({ type: 'default', components: [] }, [{ type: 'textfield', key: 'name' }]),
        );

        // then
        expect(error.message).to.eql('form actions can only contain buttons');
      });
    });
  });
});
