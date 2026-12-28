import { expect } from 'chai';

import { FormFields } from '../../../src/render/FormFields';

describe('FormFields', function () {
  it('should get registered types', function () {
    // given
    const formFields = new FormFields();

    const CustomField = () => null;

    CustomField.config = { label: 'Custom' };

    formFields.register('custom', CustomField);

    // when
    const types = formFields.getTypes();

    // then
    expect(types).to.include.members(['default', 'textfield', 'custom']);
  });
});
