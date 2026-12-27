import { expect } from 'chai';

import { bootstrapFormEditor, inject } from '../../../TestHelper';

describe('features/rules - FormActionsRules', function () {
  const PLACEMENT_ERROR = 'Form actions go last at the root of a form, at most once';
  const CONTENT_ERROR = 'Form actions can only contain buttons';
  const ABOVE_ERROR = 'Form fields go above form actions';

  describe('without form actions', function () {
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

    it('should allow form actions last at root', inject(function (rules, formFieldRegistry) {
      // when
      const results = [undefined, { kind: 'row' }, { kind: 'row', index: 2 }].map((position) =>
        rules.check('formField.add', { formField: { type: 'actions' }, target: formFieldRegistry.getForm(), position }),
      );

      // then
      expect(results.map(({ allowed }) => allowed)).to.eql([true, true, true]);
    }));

    it('should disallow form actions above other form fields', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'actions' },
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 1 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PLACEMENT_ERROR });
    }));

    it('should disallow form actions in a row', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'actions' },
        target: formFieldRegistry.getForm(),
        position: { kind: 'column', rowIndex: 1, index: 1 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PLACEMENT_ERROR });
    }));

    it('should disallow form actions in container', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'actions' },
        target: formFieldRegistry.get('Group_1'),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PLACEMENT_ERROR });
    }));
  });

  describe('with form actions', function () {
    beforeEach(
      bootstrapFormEditor({
        id: 'Form_1',
        type: 'default',
        components: [
          { id: 'Textfield_1', type: 'textfield', key: 'name' },
          { id: 'Textfield_2', type: 'textfield', key: 'email' },
          {
            id: 'Actions_1',
            type: 'actions',
            components: [{ id: 'Button_1', type: 'button', action: 'submit', label: 'Submit' }],
          },
        ],
      }),
    );

    it('should disallow second form actions', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'actions' },
        target: formFieldRegistry.getForm(),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PLACEMENT_ERROR });
    }));

    it('should allow moving form actions in place', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Actions_1')],
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 2 },
      });

      // then
      expect(result.allowed).to.be.true;
    }));

    it('should disallow moving form actions up', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Actions_1')],
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 1 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: PLACEMENT_ERROR });
    }));

    it('should allow form field above form actions', inject(function (rules, formFieldRegistry) {
      // when
      const results = [undefined, { kind: 'row', index: 2 }].map((position) =>
        rules.check('formFields.move', {
          formFields: [formFieldRegistry.get('Textfield_1')],
          target: formFieldRegistry.getForm(),
          position,
        }),
      );

      // then
      expect(results.map(({ allowed }) => allowed)).to.eql([true, true]);
    }));

    it('should disallow form field below or next to form actions', inject(function (rules, formFieldRegistry) {
      // when
      const results = [
        { kind: 'row', index: 3 },
        { kind: 'column', rowIndex: 2, index: 0 },
      ].map((position) =>
        rules.check('formFields.move', {
          formFields: [formFieldRegistry.get('Textfield_1')],
          target: formFieldRegistry.getForm(),
          position,
        }),
      );

      // then
      expect(results).to.eql([
        { allowed: false, reason: ABOVE_ERROR },
        { allowed: false, reason: ABOVE_ERROR },
      ]);
    }));

    it('should allow button in form actions', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'button' },
        target: formFieldRegistry.get('Actions_1'),
      });

      // then
      expect(result.allowed).to.be.true;
    }));

    it('should disallow other form fields in form actions', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_1')],
        target: formFieldRegistry.get('Actions_1'),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: CONTENT_ERROR });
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

    it('should allow form actions at root', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'actions' },
        target: formFieldRegistry.getForm(),
      });

      // then
      expect(result.allowed).to.be.true;
    }));
  });
});
