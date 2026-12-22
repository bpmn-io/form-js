import { expect } from 'chai';

import { bootstrapFormEditor, inject } from '../../../TestHelper';

describe('features/rules - PagingRules', function () {
  const PAGE_PLACEMENT_ERROR = 'Pages can only be placed at the root of a form';
  const PAGED_ROOT_ERROR = 'Multi-page forms can only contain pages at the root';
  const FIRST_PAGE_ERROR = 'The first page is added to the form as a whole';

  describe('single-page form', function () {
    beforeEach(
      bootstrapFormEditor({
        id: 'Form_1',
        type: 'default',
        components: [
          { id: 'Textfield_1', type: 'textfield', key: 'name' },
          { id: 'Group_1', type: 'group', components: [] },
        ],
      }),
    );

    it('should allow page added to form', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'page' },
        target: formFieldRegistry.getForm(),
      });

      // then
      expect(result.allowed).to.be.true;
    }));

    it('should disallow page at position', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'page' },
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 1 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: FIRST_PAGE_ERROR });
    }));

    it('should disallow page in row', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'page' },
        target: formFieldRegistry.getForm(),
        position: { kind: 'column', rowIndex: 0, index: 1 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PAGE_PLACEMENT_ERROR });
    }));

    it('should disallow page in container', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'page' },
        target: formFieldRegistry.get('Group_1'),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PAGE_PLACEMENT_ERROR });
    }));
  });

  describe('multi-page form', function () {
    beforeEach(
      bootstrapFormEditor({
        id: 'Form_1',
        type: 'default',
        components: [
          { id: 'Page_1', type: 'page', components: [{ id: 'Textfield_1', type: 'textfield', key: 'name' }] },
          { id: 'Page_2', type: 'page', components: [] },
        ],
      }),
    );

    it('should allow page between pages', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Page_2')],
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result.allowed).to.be.true;
    }));

    it('should allow form field in page', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_1')],
        target: formFieldRegistry.get('Page_2'),
      });

      // then
      expect(result.allowed).to.be.true;
    }));

    it('should disallow page in page', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Page_2')],
        target: formFieldRegistry.get('Page_1'),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PAGE_PLACEMENT_ERROR });
    }));

    it('should disallow form field at root', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_1')],
        target: formFieldRegistry.getForm(),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PAGED_ROOT_ERROR });
    }));

    it('should disallow new form field at root', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'textfield' },
        target: formFieldRegistry.getForm(),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PAGED_ROOT_ERROR });
    }));
  });
});
