import { expect } from 'chai';

import { bootstrapFormEditor, inject } from '../../../../TestHelper';

describe('features/modeling - PagingBehavior', function () {
  const schema = {
    id: 'Form_1',
    type: 'default',
    components: [
      { id: 'Textfield_1', type: 'textfield', key: 'firstName', layout: { row: 'Row_1' } },
      { id: 'Textfield_2', type: 'textfield', key: 'lastName', layout: { row: 'Row_1' } },
      { id: 'Textfield_3', type: 'textfield', key: 'email', layout: { row: 'Row_2' } },
    ],
  };

  describe('single-page form', function () {
    beforeEach(bootstrapFormEditor(schema));

    it('should move form content into first page', inject(function (formFieldRegistry, formLayouter, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      // when
      const page = modeling.addFormField({ type: 'page' }, form);

      // then
      expect(form.components).to.eql([page]);
      expect(page.components.map(({ id }) => id)).to.eql(['Textfield_1', 'Textfield_2', 'Textfield_3']);

      // rows are kept
      expect(formLayouter.getRows(page.id).map(({ components }) => components)).to.eql([
        ['Textfield_1', 'Textfield_2'],
        ['Textfield_3'],
      ]);
    }));

    it('should undo in a single step', inject(function (commandStack, formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      modeling.addFormField({ type: 'page' }, form);

      // when
      commandStack.undo();

      // then
      expect(form.components.map(({ id }) => id)).to.eql(['Textfield_1', 'Textfield_2', 'Textfield_3']);
      expect(formFieldRegistry.getAll().some(({ type }) => type === 'page')).to.be.false;
      expect(commandStack.canUndo()).to.be.false;
    }));

    it('should NOT move form content into other form fields', inject(function (formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      // when
      const group = modeling.addFormField({ type: 'group' }, form);

      // then
      expect(group.components).to.be.empty;
      expect(form.components).to.have.length(4);
    }));
  });

  describe('multi-page form', function () {
    beforeEach(
      bootstrapFormEditor({
        id: 'Form_1',
        type: 'default',
        components: [
          { id: 'Page_1', type: 'page', components: [{ id: 'Textfield_1', type: 'textfield', key: 'name' }] },
        ],
      }),
    );

    it('should add page only', inject(function (formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      // when
      const page = modeling.addFormField({ type: 'page' }, form);

      // then
      expect(form.components.map(({ id }) => id)).to.eql(['Page_1', page.id]);
      expect(page.components).to.be.empty;
    }));
  });

  describe('empty form', function () {
    beforeEach(bootstrapFormEditor({ id: 'Form_1', type: 'default', components: [] }));

    it('should add page only', inject(function (formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      // when
      const page = modeling.addFormField({ type: 'page' }, form);

      // then
      expect(form.components).to.eql([page]);
      expect(page.components).to.be.empty;
    }));
  });
});
