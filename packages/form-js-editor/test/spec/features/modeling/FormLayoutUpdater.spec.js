import { expect } from 'chai';
import { bootstrapFormEditor, inject } from '../../../TestHelper';

import { ModelingModule } from 'src/features/modeling';

import schema from '../../form.json';

describe('features/modeling - FormLayoutUpdater', function () {
  beforeEach(
    bootstrapFormEditor(schema, {
      additionalModules: [ModelingModule],
    }),
  );

  it('should update rows', inject(function (formFieldRegistry, modeling) {
    // given
    const formField = formFieldRegistry.get('Textfield_1'),
      otherFormField = formFieldRegistry.get('Text_1');

    // assume
    expect(formField.layout).to.not.exist;

    // when
    modeling.removeFormField(otherFormField);

    // then
    expect(formField.layout).to.exist;
    expect(formField.layout.row).to.be.a.string;
  }));
});
