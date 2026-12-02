import { expect } from 'chai';
import { bootstrapFormEditor, inject } from '../../../../TestHelper';

import { ModelingModule } from 'src/features/modeling';

import schema from '../../../form.json';

describe('features/modeling - ValidateBehavior', function () {
  beforeEach(
    bootstrapFormEditor(schema, {
      additionalModules: [ModelingModule],
    }),
  );

  it('should NOT remove custom validate properties', inject(function (formFieldRegistry, modeling) {
    // given
    const formField = formFieldRegistry.get('Textfield_2');

    // when
    modeling.editFormField(formField, 'validate', {
      ...formField.validate,
      minLength: 2,
    });

    // then
    const { validate } = formField;

    expect(validate).to.eql({
      pattern: '^C-[0-9]+$',
      minLength: 2,
    });
  }));

  it('should remove custom validate properties', inject(function (formFieldRegistry, modeling) {
    // given
    const formField = formFieldRegistry.get('Textfield_2');

    // when
    modeling.editFormField(formField, 'validate', {
      ...formField.validate,
      validationType: 'email',
    });

    // then
    const { validate } = formField;

    expect(validate.pattern).to.not.exist;
    expect(validate).to.eql({
      validationType: 'email',
    });
  }));

  it('undo', inject(function (formFieldRegistry, modeling, commandStack) {
    // given
    const formField = formFieldRegistry.get('Textfield_2');

    modeling.editFormField(formField, 'validate', {
      ...formField.validate,
      validationType: 'email',
    });

    // when
    commandStack.undo();

    // then
    const { validate } = formField;

    expect(validate).to.eql({
      pattern: '^C-[0-9]+$',
    });
  }));

  it('redo', inject(function (formFieldRegistry, modeling, commandStack) {
    // given
    const formField = formFieldRegistry.get('Textfield_2');

    modeling.editFormField(formField, 'validate', {
      ...formField.validate,
      validationType: 'email',
    });

    // when
    commandStack.undo();
    commandStack.redo();

    // then
    const { validate } = formField;

    expect(validate.pattern).to.not.exist;
    expect(validate).to.eql({
      validationType: 'email',
    });
  }));

  describe('read-only', function () {
    it('should remove validation when field becomes read-only', inject(function (formFieldRegistry, modeling) {
      // given
      const formField = formFieldRegistry.get('Textfield_2');

      // when
      modeling.editFormField(formField, 'readonly', true);

      // then
      expect(formField.readonly).to.be.true;
      expect(formField.validate).not.to.exist;
    }));

    it('should keep validation for read-only expression', inject(function (formFieldRegistry, modeling) {
      // given
      const formField = formFieldRegistry.get('Textfield_2');

      // when
      modeling.editFormField(formField, 'readonly', '=isApproved');

      // then
      // field may still be editable at runtime
      expect(formField.validate).to.eql({
        pattern: '^C-[0-9]+$',
      });
    }));

    it('should keep validation when read-only is turned off', inject(function (formFieldRegistry, modeling) {
      // given
      const formField = formFieldRegistry.get('Textfield_2');

      // when
      modeling.editFormField(formField, 'readonly', false);

      // then
      expect(formField.validate).to.eql({
        pattern: '^C-[0-9]+$',
      });
    }));

    it('should remove validation set together with read-only', inject(function (formFieldRegistry, modeling) {
      // given
      const formField = formFieldRegistry.get('Textfield_3');

      // when
      modeling.editFormField(formField, {
        readonly: true,
        validate: { required: true },
      });

      // then
      expect(formField.readonly).to.be.true;
      expect(formField.validate).not.to.exist;
    }));

    it('should not add validation to field without validation', inject(function (formFieldRegistry, modeling) {
      // given
      const formField = formFieldRegistry.get('Textfield_3');

      // assume
      expect(formField.validate).not.to.exist;

      // when
      modeling.editFormField(formField, 'readonly', true);

      // then
      expect(formField).not.to.have.property('validate');
    }));

    it('undo', inject(function (formFieldRegistry, modeling, commandStack) {
      // given
      const formField = formFieldRegistry.get('Textfield_2');

      modeling.editFormField(formField, 'readonly', true);

      // when
      commandStack.undo();

      // then
      expect(formField.readonly).not.to.exist;
      expect(formField.validate).to.eql({
        pattern: '^C-[0-9]+$',
      });
    }));

    it('redo', inject(function (formFieldRegistry, modeling, commandStack) {
      // given
      const formField = formFieldRegistry.get('Textfield_2');

      modeling.editFormField(formField, 'readonly', true);

      // when
      commandStack.undo();
      commandStack.redo();

      // then
      expect(formField.readonly).to.be.true;
      expect(formField.validate).not.to.exist;
    }));
  });
});
