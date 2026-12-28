import { expect } from 'chai';
import { act, fireEvent } from '@testing-library/preact/pure';
import userEvent from '@testing-library/user-event';

import { createForm, Form } from '../../../../src';

import { isSingleStart } from '../../../TestHelper';

import schema from './paging.json';

const singleStart = isSingleStart('paging');

describe('features/paging', function () {
  let container, form;

  const bootstrapForm = (options) => {
    return act(async () => {
      form = await createForm({ container, schema, debounce: false, ...options });
    });
  };

  const getCurrentPageId = () => form.get('paging').getCurrentPage().id;

  const getRect = (selector) => {
    const { top, bottom, left } = container.querySelector(selector).getBoundingClientRect();
    const origin = container.getBoundingClientRect();

    return { top: top - origin.top, bottom: bottom - origin.top, left: left - origin.left };
  };

  const getShownPages = () => container.querySelectorAll('.fjs-pages > [data-page-id]:not([hidden])');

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

  (singleStart ? it.only : it)('should render one page at a time', async function () {
    // when
    await bootstrapForm();

    // then
    const shownPages = getShownPages();

    expect(shownPages).to.have.length(1);

    // page label names the page, but is not shown
    const page = shownPages[0].querySelector('.fjs-form-field-page');

    expect(page.getAttribute('aria-label')).to.eql('Person');
    expect(page.querySelector(':scope > .fjs-form-field-label')).not.to.exist;

    // navigation is up to the host
    expect(container.querySelectorAll('.fjs-pages > :not([data-page-id])')).to.be.empty;
  });

  it('should keep off-screen pages mounted', async function () {
    // when
    await bootstrapForm();

    // then
    // condition-hidden guardian page is not rendered
    expect(container.querySelectorAll('.fjs-form-field-page')).to.have.length(2);
    expect(container.querySelector('input[id$="Field_comment"]')).to.exist;
  });

  it('should not page non-paged form', async function () {
    // when
    await bootstrapForm({
      schema: {
        type: 'default',
        components: [{ type: 'textfield', key: 'name' }],
      },
    });

    // then
    expect(form.get('paging').isPaged()).to.be.false;
    expect(container.querySelector('.fjs-pages')).not.to.exist;
  });

  describe('layout', function () {
    const textField = { id: 'Field_name', type: 'textfield', key: 'name', label: 'Name' };

    const getRect = (selector) => container.querySelector(selector).getBoundingClientRect();

    const getInputOffset = () => {
      const input = getRect('input[id$="Field_name"]');
      const form = getRect('.fjs-form');

      return { left: input.left - form.left, top: input.top - form.top };
    };

    it('should lay out page content like a single-page form', async function () {
      // given
      await bootstrapForm({ schema: { type: 'default', components: [textField] } });

      const singlePageOffset = getInputOffset();

      form.destroy();

      // when
      await bootstrapForm({
        schema: { type: 'default', components: [{ id: 'Page_1', type: 'page', components: [textField] }] },
      });

      // then
      expect(getInputOffset()).to.eql(singlePageOffset);
    });
  });

  describe('next', function () {
    it('should validate current page only', async function () {
      // given
      await bootstrapForm();

      // when
      let result;

      await act(() => {
        result = form.get('paging').next();
      });

      // then
      expect(result).to.be.false;
      expect(getCurrentPageId()).to.eql('Page_person');

      expect(Object.keys(form._getState().errors)).to.have.members(['Field_name', 'Field_age']);
    });

    it('should NOT publish errors of other pages', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 } });

      const errorStates = [];

      form.on('changed', ({ errors }) => errorStates.push(Object.keys(errors)));

      // when
      await act(() => form.get('paging').next());

      // then
      expect(getCurrentPageId()).to.eql('Page_guardian');
      expect(errorStates.flat()).to.be.empty;
    });

    it('should navigate to next page', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 } });

      // when
      await act(() => form.get('paging').next());

      // then
      expect(getCurrentPageId()).to.eql('Page_guardian');
      expect(getShownPages()[0].querySelector('.fjs-form-field-page').getAttribute('aria-label')).to.eql('Guardian');
    });

    it('should skip condition-hidden page', async function () {
      // given
      await bootstrapForm({ data: { name: 'Alice', age: 30 } });

      // when
      await act(() => form.get('paging').next());

      // then
      expect(getCurrentPageId()).to.eql('Page_summary');
      expect(form.get('paging').getPages()).to.have.length(2);
      expect(form.get('paging').getState().isLast).to.be.true;
    });
  });

  describe('navigation', function () {
    describe('conditions', function () {
      it('should move on if conditions exclude the current page', async function () {
        // given
        await bootstrapForm({
          data: { skip: false },
          schema: {
            type: 'default',
            components: [
              { id: 'Page_A', type: 'page', components: [] },
              { id: 'Page_B', type: 'page', conditional: { hide: '=skip' }, components: [] },
              { id: 'Page_C', type: 'page', components: [] },
            ],
          },
        });

        await act(() => form.get('paging').next());

        const changes = [];

        form.on('paging.changed', ({ page }) => changes.push(page.id));

        // when
        await act(() => form._setState({ data: { skip: true } }));

        // then
        expect(changes).to.eql(['Page_C']);
        expect(getCurrentPageId()).to.eql('Page_C');

        // when
        await act(() => form._setState({ data: { skip: false } }));

        // then
        // no snap-back
        expect(getCurrentPageId()).to.eql('Page_C');
      });

      it('should restore first page on reset', async function () {
        // given
        await bootstrapForm({ data: { name: 'Bob', age: 5 } });

        await act(() => form.get('paging').next());

        // when
        await act(() => form.reset());

        // then
        expect(getCurrentPageId()).to.eql('Page_person');
      });

      it('should render no page if all pages are excluded', async function () {
        // given
        await bootstrapForm({
          schema: {
            type: 'default',
            components: [{ id: 'Page_A', type: 'page', conditional: { hide: '=true' }, components: [] }],
          },
        });

        // then
        expect(form.get('paging').getState()).to.include({ page: null, index: -1, isFirst: true, isLast: true });
        expect(form.get('paging').next()).to.be.false;
        expect(getShownPages()).to.be.empty;
      });

      it('should render the page revealed by the answer when navigating back', async function () {
        // given
        await bootstrapForm({
          schema: {
            type: 'default',
            components: [
              {
                id: 'Page_A',
                type: 'page',
                conditional: { hide: '=answer != "yes"' },
                components: [{ type: 'text', text: 'A content' }],
              },
              {
                id: 'Page_B',
                type: 'page',
                conditional: { hide: '=answer = "yes"' },
                components: [{ type: 'text', text: 'B content' }],
              },
              {
                id: 'Page_C',
                type: 'page',
                components: [{ id: 'Field_answer', type: 'textfield', key: 'answer', label: 'Answer' }],
              },
            ],
          },
        });

        // assume
        expect(getCurrentPageId()).to.eql('Page_B');

        await act(() => form.get('paging').next());

        expect(getCurrentPageId()).to.eql('Page_C');

        // when
        await userEvent.type(container.querySelector('input[id$="Field_answer"]'), 'yes');
        await act(() => form.get('paging').previous());

        // then
        expect(getCurrentPageId()).to.eql('Page_A');
        expect(
          form
            .get('paging')
            .getPages()
            .map(({ id }) => id),
        ).to.eql(['Page_A', 'Page_C']);
        expect(getShownPages()).to.have.length(1);
        expect(getShownPages()[0].textContent).to.contain('A content');
        expect(getShownPages()[0].textContent).not.to.contain('B content');
        expect(form.get('paging').getState().isFirst).to.be.true;
      });
    });

    const skipSchema = {
      type: 'default',
      components: [
        {
          id: 'Page_1',
          type: 'page',
          components: [{ id: 'Field_skip', type: 'checkbox', key: 'skip', label: 'Skip' }],
        },
        { id: 'Page_2', type: 'page', conditional: { hide: '=skip' }, components: [] },
      ],
    };

    it('should notify if conditions make current page the last one', async function () {
      // given
      await bootstrapForm({ schema: skipSchema });

      const changes = [];

      form.on('paging.changed', ({ page, isLast }) => changes.push({ id: page.id, isLast }));

      // when
      await userEvent.click(container.querySelector('input[id$="Field_skip"]'));

      // then
      expect(changes).to.eql([{ id: 'Page_1', isLast: true }]);
    });
  });

  describe('Enter in controls', function () {
    const values = [
      { label: 'First', value: 'first' },
      { label: 'Second', value: 'second' },
    ];

    for (const { name, field, selector, expected } of [
      { name: 'select', field: { type: 'select', values }, selector: 'input', expected: 'first' },
      {
        name: 'searchable select',
        field: { type: 'select', searchable: true, values },
        selector: 'input',
        expected: 'first',
      },
      { name: 'taglist', field: { type: 'taglist', values }, selector: 'input', expected: ['first'] },
    ]) {
      it(`should select in ${name} without navigating`, async function () {
        // given
        await bootstrapForm({
          schema: {
            type: 'default',
            components: [
              {
                id: 'Page_controls',
                type: 'page',
                components: [{ ...field, id: 'Field_choice', key: 'choice', label: 'Choice' }],
              },
              { id: 'Page_after', type: 'page', components: [] },
            ],
          },
        });

        const input = container.querySelector(selector);
        const submissions = [];

        form.on('submit', (event) => submissions.push(event));

        await act(() => userEvent.click(input));

        // assume
        expect(container.querySelector('.fjs-dropdownlist')).to.exist;

        // when
        await act(() => userEvent.keyboard('{Enter}'));

        // then
        expect(form._getState().data.choice).to.eql(expected);
        expect(getCurrentPageId()).to.eql('Page_controls');
        expect(submissions).to.be.empty;
      });
    }
  });

  describe('Enter', function () {
    const bootstrapEnterForm = (field) =>
      bootstrapForm({
        schema: {
          type: 'default',
          components: [
            { id: 'Page_1', type: 'page', components: [{ ...field, id: 'Field_1', label: 'Field' }] },
            {
              id: 'Page_2',
              type: 'page',
              components: [
                { id: 'Field_2', type: 'textfield', key: 'other', label: 'Other' },
                { id: 'Button_submit', type: 'button', action: 'submit', label: 'Submit' },
              ],
            },
          ],
        },
      });

    it('should NOT submit before the last page', async function () {
      // given
      await bootstrapEnterForm({ type: 'textfield', key: 'name' });

      const submissions = [];

      form.on('submit', (event) => submissions.push(event));

      // when
      await userEvent.type(container.querySelector('input[id$="Field_1"]'), 'Bob{enter}');

      // then
      // the submit button on the hidden last page does not submit implicitly
      expect(submissions).to.be.empty;
      expect(getCurrentPageId()).to.eql('Page_1');
    });

    it('should submit on the last page', async function () {
      // given
      await bootstrapEnterForm({ type: 'textfield', key: 'name' });

      const submissions = [];

      form.on('submit', (event) => submissions.push(event));

      await act(() => form.get('paging').next());

      // when
      await userEvent.type(container.querySelector('input[id$="Field_2"]'), 'Alice{enter}');

      // then
      expect(submissions).to.have.length(1);
    });

    it('should NOT interfere while composing', async function () {
      // given
      await bootstrapEnterForm({ type: 'textfield', key: 'name' });

      // when
      const notPrevented = fireEvent.keyDown(container.querySelector('input[id$="Field_1"]'), {
        key: 'Enter',
        isComposing: true,
      });

      // then
      expect(notPrevented).to.be.true;
    });
  });

  describe('goTo', function () {
    it('should validate the current page when going forward', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob' } });

      // when
      let result;

      await act(() => {
        result = form.get('paging').goTo('Page_summary');
      });

      // then
      expect(result).to.be.false;
      expect(getCurrentPageId()).to.eql('Page_person');
      expect(Object.keys(form._getState().errors)).to.eql(['Field_age']);
    });

    it('should skip pages in between without validating them', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 } });

      // when
      await act(() => form.get('paging').goTo('Page_summary'));

      // then
      expect(getCurrentPageId()).to.eql('Page_summary');
      expect(form._getState().errors).to.be.empty;
    });

    it('should NOT navigate to excluded page', async function () {
      // given
      await bootstrapForm({ data: { name: 'Alice', age: 30 } });

      // when
      const result = form.get('paging').goTo('Page_guardian');

      // then
      expect(result).to.be.false;
      expect(getCurrentPageId()).to.eql('Page_person');
    });

    it('should navigate without validation in read-only form', async function () {
      // given
      await bootstrapForm({ properties: { readOnly: true } });

      // when
      await act(() => form.get('paging').next());

      // then
      expect(getCurrentPageId()).to.eql('Page_summary');
      expect(form._getState().errors).to.be.empty;
    });
  });

  describe('header', function () {
    const getSteps = () => [...container.querySelectorAll('.fjs-paging-step')];

    it('should be off by default', async function () {
      // when
      await bootstrapForm();

      // then
      expect(container.querySelector('.fjs-paging-header')).not.to.exist;
    });

    it('should ignore the header option for single-page forms', async function () {
      // when
      await bootstrapForm({
        schema: {
          type: 'default',
          components: [{ type: 'textfield', key: 'name' }],
        },
        paging: { renderHeader: 'steps' },
      });

      // then
      expect(container.querySelector('.fjs-paging-header')).not.to.exist;
    });

    it('should show progress with the current included-page total', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 }, paging: { renderHeader: 'progress' } });

      // then
      expect(container.querySelector('.fjs-paging-progress').textContent).to.eql('Page 1 of 3 · Person');

      // when
      const age = container.querySelector('input[id$="Field_age"]');

      await userEvent.clear(age);
      await userEvent.type(age, '30');

      // then
      expect(container.querySelector('.fjs-paging-progress').textContent).to.eql('Page 1 of 2 · Person');
    });

    it('should show progress without a page label', async function () {
      // when
      await bootstrapForm({
        schema: {
          type: 'default',
          components: [
            { id: 'Page_1', type: 'page', components: [] },
            { id: 'Page_2', type: 'page', components: [] },
          ],
        },
        paging: { renderHeader: 'progress' },
      });

      // then
      expect(container.querySelector('.fjs-paging-progress').textContent).to.eql('Page 1 of 2');
    });

    it('should navigate steps by keyboard and expose the current step', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 }, paging: { renderHeader: 'steps' } });

      const navigation = container.querySelector('nav[aria-label="Pages"]');
      let steps = getSteps();

      // then
      expect(steps.map((step) => step.textContent)).to.eql(['1Person', '2Guardian', '3Summary']);
      expect(steps[0].getAttribute('aria-current')).to.eql('step');

      // when
      const age = container.querySelector('input[id$="Field_age"]');

      await userEvent.clear(age);
      await userEvent.type(age, '30');

      // then
      steps = getSteps();
      expect(steps.map((step) => step.textContent)).to.eql(['1Person', '2Summary']);

      // when
      steps[1].focus();
      await userEvent.keyboard('{Enter}');

      // then
      expect(getCurrentPageId()).to.eql('Page_summary');
      expect(form._getState().errors).to.be.empty;
      expect(steps[1].getAttribute('aria-current')).to.eql('step');
      expect(navigation.getAttribute('aria-label')).to.eql('Pages');
    });

    it('should not navigate forward if the current page is invalid', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob' }, paging: { renderHeader: 'steps' } });

      const summaryStep = getSteps().find((step) => step.textContent.endsWith('Summary'));

      // when
      await userEvent.click(summaryStep);

      // then
      expect(getCurrentPageId()).to.eql('Page_person');
      expect(Object.keys(form._getState().errors)).to.eql(['Field_age']);
    });

    it('should disable steps for disabled forms', async function () {
      // given
      await bootstrapForm({ paging: { renderHeader: 'steps' }, properties: { disabled: true } });

      // when
      await userEvent.click(getSteps()[1]);

      // then
      expect(getSteps().every((step) => step.disabled)).to.be.true;
      expect(getCurrentPageId()).to.eql('Page_person');
    });

    it('should navigate steps without validation in read-only forms', async function () {
      // given
      await bootstrapForm({ paging: { renderHeader: 'steps' }, properties: { readOnly: true } });
      const summaryStep = getSteps().find((step) => step.textContent.endsWith('Summary'));

      expect(summaryStep).to.exist;

      // when
      await userEvent.click(summaryStep);

      // then
      expect(getCurrentPageId()).to.eql('Page_summary');
      expect(form._getState().errors).to.be.empty;
    });
    for (const header of ['progress', 'steps']) {
      it(`should align ${header} header with page content`, async function () {
        // given
        await bootstrapForm({ data: { name: 'Bob', age: 5 } });

        const withoutHeader = getRect('.fjs-form-field-textfield');

        form.destroy();

        // when
        await bootstrapForm({ data: { name: 'Bob', age: 5 }, paging: { renderHeader: header } });

        // then
        const headerRect = getRect('.fjs-paging-header');
        const name = getRect('.fjs-form-field-textfield');
        const age = getRect('.fjs-form-field-number');

        expect(headerRect.left).to.be.closeTo(name.left, 1);
        expect(headerRect.top).to.be.closeTo(withoutHeader.top, 1);
        expect(name.top - headerRect.bottom).to.be.closeTo(age.top - name.bottom, 1);
      });
    }
  });

  describe('page change', function () {
    it('should focus new page', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 } });

      // when
      await act(() => form.get('paging').next());

      // then
      expect(document.activeElement).to.equal(getShownPages()[0].querySelector('.fjs-form-field-page'));
    });
  });

  describe('paging.changed', function () {
    const importWithEvents = async (importSchema, data) => {
      const events = [];

      form = new Form({ container });

      form.on('paging.changed', (event) => events.push(event));

      await act(() => form.importSchema(importSchema, data));

      return events;
    };

    const expectState = (event) => {
      const state = form.get('paging').getState();

      Object.keys(state).forEach((key) => expect(event[key]).to.eql(state[key]));
    };

    it('should fire once after import', async function () {
      // when
      const events = await importWithEvents(schema, { name: 'Alice', age: 30 });

      // then
      expect(events).to.have.length(1);
      expect(events[0].page.id).to.eql('Page_person');
      expectState(events[0]);
    });

    it('should fire once after import of single-page form', async function () {
      // when
      const events = await importWithEvents({ type: 'default', components: [{ type: 'textfield', key: 'name' }] });

      // then
      expect(events).to.have.length(1);
      expect(events[0]).to.include({ page: null, index: -1, isFirst: true, isLast: true });
      expect(events[0].pages).to.be.empty;
    });

    it('should fire on navigation, revealing errors and reset', async function () {
      // given
      const events = await importWithEvents(schema, { name: 'Bob', age: 5 });

      const paging = form.get('paging');

      // computed `isChild` includes the guardian page after import
      const importEvents = events.length;

      const getPageIds = () => events.slice(importEvents).map(({ page }) => page.id);

      // when
      await act(() => paging.next());
      await act(() => paging.previous());
      await act(() => paging.goTo('Page_guardian'));
      await act(() => paging.previous());
      await act(() => form.submit());

      // then
      expect(getPageIds()).to.eql(['Page_guardian', 'Page_person', 'Page_guardian', 'Page_person', 'Page_guardian']);
      expectState(events[events.length - 1]);

      const beforeReset = events.length;

      // when
      await act(() => form.reset());

      // then
      expect(events.length).to.be.above(beforeReset);
      expect(events[events.length - 1].page.id).to.eql('Page_person');
    });

    it('should NOT fire on value change keeping the pages', async function () {
      // given
      const events = await importWithEvents(schema, { name: 'Alice', age: 30 });

      // when
      await userEvent.type(container.querySelector('input[id$="Field_name"]'), 'by');

      // then
      expect(events).to.have.length(1);
    });
  });

  describe('getState', function () {
    it('should describe current position', async function () {
      // given
      await bootstrapForm({ data: { name: 'Alice', age: 30 } });

      // when
      const { page, pages, index, isFirst, isLast } = form.get('paging').getState();

      // then
      expect(page.id).to.eql('Page_person');
      expect(pages.map(({ id }) => id)).to.eql(['Page_person', 'Page_summary']);
      expect({ index, isFirst, isLast }).to.eql({ index: 0, isFirst: true, isLast: false });
    });
  });

  describe('previous', function () {
    it('should navigate back without validation', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 } });

      await act(() => form.get('paging').next());

      // assume
      expect(getCurrentPageId()).to.eql('Page_guardian');

      // when
      await act(() => form.get('paging').previous());

      // then
      expect(getCurrentPageId()).to.eql('Page_person');
      expect(form._getState().errors).to.be.empty;
    });
  });

  describe('submit', function () {
    it('should submit data of all visible pages', async function () {
      // given
      await bootstrapForm({ data: { name: 'Alice', age: 30, guardian: 'Eve' } });

      // when
      const { data, errors } = form.submit();

      // then
      // off-screen defaults are included, condition-hidden page data is not
      expect(errors).to.be.empty;
      expect(data).to.eql({ name: 'Alice', age: 30, isChild: false, comment: 'none' });
    });

    it('should NOT submit values or files of excluded page', async function () {
      // given
      await bootstrapForm({
        data: { age: 8 },
        schema: {
          type: 'default',
          components: [
            {
              id: 'Page_person',
              type: 'page',
              components: [{ id: 'Field_age', type: 'number', key: 'age', label: 'Age' }],
            },
            {
              id: 'Page_guardian',
              type: 'page',
              conditional: { hide: '=age >= 10' },
              components: [
                { id: 'Field_guardian', type: 'textfield', key: 'guardian', label: 'Guardian' },
                { id: 'Field_consent', type: 'filepicker', key: 'consent', label: 'Consent' },
              ],
            },
          ],
        },
      });

      await act(() => form.get('paging').next());

      await userEvent.type(container.querySelector('input[id$="Field_guardian"]'), 'Eve');
      const fileInput = container.querySelector('input[type="file"]');
      const transfer = new DataTransfer();

      transfer.items.add(new File([''], 'consent.pdf', { type: 'application/pdf' }));
      fileInput.files = transfer.files;

      await act(() => fileInput.dispatchEvent(new Event('change', { bubbles: true })));

      await act(() => form.get('paging').previous());

      // assume
      expect(form.get('fileRegistry').getKeys()).to.have.length(1);

      // when
      const age = container.querySelector('input[id$="Field_age"]');

      await userEvent.clear(age);
      await userEvent.type(age, '18');

      const { data, files } = form.submit();

      // then
      expect(data).to.eql({ age: 18 });
      expect(files.size).to.eql(0);
    });

    it('should reveal first page with errors', async function () {
      // given
      await bootstrapForm({ data: { name: 'Bob', age: 5 } });

      await act(() => form.get('paging').next());

      // assume
      expect(getCurrentPageId()).to.eql('Page_guardian');

      await act(() => form.get('paging').previous());

      // when
      let errors;

      await act(() => {
        errors = form.submit().errors;
      });

      // then
      expect(Object.keys(errors)).to.eql(['Field_guardian']);
      expect(getCurrentPageId()).to.eql('Page_guardian');
    });

    it('should reveal first page with errors on blocked signal', async function () {
      // given
      await bootstrapForm({
        schema: {
          type: 'default',
          components: [
            {
              id: 'Page_1',
              type: 'page',
              components: [
                {
                  id: 'Button_save',
                  type: 'button',
                  action: 'signal',
                  label: 'Save',
                  signal: { name: 'save', validate: true },
                },
              ],
            },
            {
              id: 'Page_2',
              type: 'page',
              components: [{ id: 'Field_name', type: 'textfield', key: 'name', validate: { required: true } }],
            },
          ],
        },
      });

      // when
      await userEvent.click(container.querySelector('button[data-action="signal"], .fjs-form-field-button button'));

      // then
      expect(getCurrentPageId()).to.eql('Page_2');
    });
  });
});
