import { expect } from 'chai';

import { bootstrapFormEditor, inject } from '../../../../TestHelper';

describe('features/modeling - FormActionsBehavior', function () {
  const getButtons = (actions) => actions.components.map(({ action, label }) => ({ action, label }));

  describe('single-page form', function () {
    beforeEach(
      bootstrapFormEditor({
        id: 'Form_1',
        type: 'default',
        components: [{ id: 'Textfield_1', type: 'textfield', key: 'name' }],
      }),
    );

    it('should start form actions with submit', inject(function (formFieldRegistry, modeling) {
      // when
      const actions = modeling.addFormField({ type: 'actions' }, formFieldRegistry.getForm());

      // then
      expect(getButtons(actions)).to.eql([{ action: 'submit', label: 'Submit' }]);
    }));

    it('should add form fields above form actions', inject(function (formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      modeling.addFormField({ type: 'actions' }, form);

      // when
      modeling.addFormField({ type: 'textfield' }, form);

      // then
      expect(form.components.map(({ type }) => type)).to.eql(['textfield', 'textfield', 'actions']);
    }));

    it('should keep form actions at root when enclosing content in a page', inject(function (
      formFieldRegistry,
      modeling,
    ) {
      // given
      const form = formFieldRegistry.getForm();

      modeling.addFormField({ type: 'actions' }, form);

      // when
      const page = modeling.addFormField({ type: 'page' }, form);

      // then
      expect(form.components.map(({ type }) => type)).to.eql(['page', 'actions']);
      expect(page.components.map(({ id }) => id)).to.eql(['Textfield_1']);
    }));

    it('should keep form actions last when turning back into single-page form', inject(function (
      formFieldRegistry,
      modeling,
    ) {
      // given
      const form = formFieldRegistry.getForm();

      modeling.addFormField({ type: 'actions' }, form);
      modeling.updatePaging(true);

      // when
      modeling.updatePaging(false);

      // then
      expect(form.components.map(({ type }) => type)).to.eql(['textfield', 'actions']);
    }));
  });

  describe('form with form actions only', function () {
    beforeEach(
      bootstrapFormEditor({
        id: 'Form_1',
        type: 'default',
        components: [{ id: 'Actions_1', type: 'actions', components: [] }],
      }),
    );

    it('should add page above form actions, enclosing nothing', inject(function (formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      // when
      const page = modeling.addFormField({ type: 'page' }, form);

      // then
      expect(form.components.map(({ id }) => id)).to.eql([page.id, 'Actions_1']);
      expect(page.components).to.be.empty;
    }));
  });

  describe('multi-page form', function () {
    beforeEach(
      bootstrapFormEditor({
        id: 'Form_1',
        type: 'default',
        components: [{ id: 'Page_1', type: 'page', components: [] }],
      }),
    );

    it('should start form actions with back, next and submit', inject(function (
      formFieldRegistry,
      formLayouter,
      modeling,
    ) {
      // when
      const actions = modeling.addFormField({ type: 'actions' }, formFieldRegistry.getForm());

      // then
      expect(getButtons(actions)).to.eql([
        { action: 'previous', label: 'Back' },
        { action: 'next', label: 'Next' },
        { action: 'submit', label: 'Submit' },
      ]);

      // in one row
      expect(formLayouter.getRows(actions.id)).to.have.length(1);
    }));

    it('should undo in a single step', inject(function (commandStack, formFieldRegistry, modeling) {
      // given
      modeling.addFormField({ type: 'actions' }, formFieldRegistry.getForm());

      // when
      commandStack.undo();

      // then
      expect(formFieldRegistry.getAll().map(({ type }) => type)).to.eql(['default', 'page']);
    }));

    it('should add pages above form actions', inject(function (formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      modeling.addFormField({ type: 'actions' }, form);

      // when
      modeling.addFormField({ type: 'page' }, form);

      // then
      expect(form.components.map(({ type }) => type)).to.eql(['page', 'page', 'actions']);
    }));
  });
});
