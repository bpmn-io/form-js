import { expect } from 'chai';
import { bootstrapFormEditor, inject } from '../../../TestHelper';

import schema from './FormRules.form.json';

describe('features/rules - FormRules', function () {
  beforeEach(bootstrapFormEditor(schema));

  describe('formField.resize', function () {
    it('should disallow - min', inject(function (rules, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Textfield_1');

      // when
      const result = rules.check('formField.resize', { formField, columns: 1 });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Minimum 2 columns are allowed' });
    }));

    it('should disallow - max', inject(function (rules, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Textfield_1');

      // when
      const result = rules.check('formField.resize', { formField, columns: 20 });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Maximum 16 columns are allowed' });
    }));

    it('should allow - uneven', inject(function (rules, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Textfield_1');

      // when
      const result = rules.check('formField.resize', { formField, columns: 3 });

      // then
      expect(result).to.eql({ allowed: true, reason: undefined });
    }));

    it('should disallow - more than 16 columns per row', inject(function (rules, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Textfield_1');

      // when
      const result = rules.check('formField.resize', { formField, columns: 16 });

      // then
      expect(result).to.eql({
        allowed: false,
        reason: 'New value exceeds the maximum of 16 columns per row',
      });
    }));

    it('should disallow - auto columns', inject(function (rules, formFieldRegistry) {
      // given
      // two other auto fields in the row, 12 columns left
      const formField = formFieldRegistry.get('AutoTextfield_1');

      // when
      const result = rules.check('formField.resize', { formField, columns: 13 });

      // then
      expect(result.allowed).to.be.false;
    }));

    it('should allow - neighbor makes room', inject(function (rules, formFieldRegistry) {
      // given
      // Textfield_2 (6) next to Textarea_1 (10)
      const formField = formFieldRegistry.get('Textfield_2');

      // when
      const result = rules.check('formField.resize', { formField, columns: 10, hints: { edge: 'right' } });

      // then
      expect(result.allowed).to.be.true;
    }));

    it('should disallow - neighbor cannot make room', inject(function (rules, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Textfield_2');

      // when
      const result = rules.check('formField.resize', { formField, columns: 16, hints: { edge: 'right' } });

      // then
      expect(result).to.eql({
        allowed: false,
        reason: 'New value exceeds the maximum of 16 columns per row',
      });
    }));

    it('should not modify context', inject(function (rules, formFieldRegistry) {
      // given
      const context = { formField: formFieldRegistry.get('Textfield_1'), columns: 1 };

      // when
      rules.check('formField.resize', context);

      // then
      expect(context).not.to.have.property('reason');
    }));
  });

  describe('formFields.move', function () {
    it('should disallow - 16 columns but another field', inject(function (rules, formFieldRegistry, formLayouter) {
      // given
      const formField = formFieldRegistry.get('Datetime_1');

      // when
      const result = rules.check('formFields.move', {
        formFields: [formField],
        target: formFieldRegistry.getForm(),
        position: getColumnPosition(formLayouter, formFieldRegistry.getForm(), 'Row_2'),
      });

      // then
      expect(result).to.eql({
        allowed: false,
        reason: 'New value exceeds the maximum of 16 columns per row',
      });
    }));

    it('should disallow - more than 4 fields per row', inject(function (rules, formFieldRegistry, formLayouter) {
      // given
      const formField = formFieldRegistry.get('Textfield_2');

      // when
      const result = rules.check('formFields.move', {
        formFields: [formField],
        target: formFieldRegistry.getForm(),
        position: getColumnPosition(formLayouter, formFieldRegistry.getForm(), 'Row_1'),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Maximum 4 fields per row are allowed' });
    }));

    it('should allow - width becomes auto', inject(function (rules, formFieldRegistry, formLayouter) {
      // given
      const formField = formFieldRegistry.get('Checkbox_1');

      // when
      const result = rules.check('formFields.move', {
        formFields: [formField],
        target: formFieldRegistry.getForm(),
        position: getColumnPosition(formLayouter, formFieldRegistry.getForm(), 'Row_4'),
      });

      // then
      expect(result).to.eql({ allowed: true, reason: undefined });
    }));

    it('should allow - new row', inject(function (rules, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Textarea_1');

      // when
      const result = rules.check('formFields.move', {
        formFields: [formField],
        target: formFieldRegistry.get('Group_1'),
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result.allowed).to.be.true;
    }));

    it('should disallow - into itself', inject(function (rules, formFieldRegistry) {
      // given
      const group = formFieldRegistry.get('Group_1');

      // when
      const result = rules.check('formFields.move', {
        formFields: [group],
        target: group,
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Cannot move a component into itself' });
    }));

    it('should disallow - into non-container', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_1')],
        target: formFieldRegistry.get('Textarea_1'),
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Target is not a container' });
    }));

    it('should disallow - binding in use', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_3')],
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Binding "invoiceNumber" is already in use' });
    }));

    it('should allow - many, new row', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_2'), formFieldRegistry.get('Textarea_1')],
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result).to.eql({ allowed: true, reason: undefined });
    }));

    it('should disallow - many, into a row', inject(function (rules, formFieldRegistry, formLayouter) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_2'), formFieldRegistry.get('Textarea_1')],
        target: formFieldRegistry.getForm(),
        position: getColumnPosition(formLayouter, formFieldRegistry.getForm(), 'Row_2'),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'New value exceeds the maximum of 16 columns per row' });
    }));

    it('should disallow - many, binding in use', inject(function (rules, formFieldRegistry) {
      // when
      const result = rules.check('formFields.move', {
        formFields: [formFieldRegistry.get('Textfield_1'), formFieldRegistry.get('Number_1')],
        target: formFieldRegistry.get('Group_1'),
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Binding "nested.invoiceNumber" is already in use' });
    }));

    it('should disallow - many, different parents', inject(function (rules, formFieldRegistry) {
      // given
      // both bound to <foo>, each within its own group
      const formFields = [formFieldRegistry.get('Textfield_4'), formFieldRegistry.get('Textfield_5')];

      // when
      const result = rules.check('formFields.move', {
        formFields,
        target: formFieldRegistry.getForm(),
        position: { kind: 'row', index: 0 },
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Form fields moved together must share a parent' });
    }));
  });

  describe('formField.add', function () {
    it('should disallow - full row', inject(function (rules, formFieldRegistry, formLayouter) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'textfield' },
        target: formFieldRegistry.getForm(),
        position: getColumnPosition(formLayouter, formFieldRegistry.getForm(), 'Row_1'),
      });

      // then
      expect(result).to.eql({ allowed: false, reason: 'Maximum 4 fields per row are allowed' });
    }));

    it('should disallow - no space', inject(function (rules, formFieldRegistry, formLayouter) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'textfield' },
        target: formFieldRegistry.getForm(),
        position: getColumnPosition(formLayouter, formFieldRegistry.getForm(), 'Row_3'),
      });

      // then
      expect(result).to.eql({
        allowed: false,
        reason: 'New value exceeds the maximum of 16 columns per row',
      });
    }));

    it('should allow', inject(function (rules, formFieldRegistry, formLayouter) {
      // when
      const result = rules.check('formField.add', {
        formField: { type: 'textfield' },
        target: formFieldRegistry.getForm(),
        position: getColumnPosition(formLayouter, formFieldRegistry.getForm(), 'Row_4'),
      });

      // then
      expect(result.allowed).to.be.true;
    }));
  });
});

// helpers //////////

function getColumnPosition(formLayouter, parent, rowId) {
  const rowIndex = formLayouter.getRows(parent.id).findIndex((row) => row.id === rowId);

  return { kind: 'column', rowIndex, index: 0 };
}
