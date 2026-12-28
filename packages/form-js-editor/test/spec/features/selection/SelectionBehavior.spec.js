import { expect } from 'chai';
import { bootstrapFormEditor, inject } from '../../../TestHelper';

import { SelectionModule } from 'src/features/selection';
import { ModelingModule } from 'src/features/modeling';

describe('features/selection', function () {
  const schema = {
    components: [
      {
        id: 'Text_1',
        text: 'Foo',
        type: 'text',
      },
      {
        id: 'Text_2',
        text: 'Bar',
        type: 'text',
      },
      {
        id: 'Group_1',
        type: 'group',
        components: [
          {
            id: 'Text_3',
            text: 'Baz',
            type: 'text',
          },
        ],
      },
    ],
    id: 'Form_1',
    type: 'default',
  };

  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [ModelingModule, SelectionModule],
    }),
  );

  it('should NOT select added form field', inject(function (formFieldRegistry, modeling, selection) {
    // given
    const text1 = formFieldRegistry.get('Text_1');

    selection.set(text1);

    // when
    modeling.addFormField({ type: 'text', text: 'TEXT 3' }, formFieldRegistry.getForm(), { kind: 'row', index: 0 });

    // then
    expect(selection.get()).to.equal(text1);
  }));

  it('should NOT select moved form field', inject(function (formFieldRegistry, modeling, selection) {
    // given
    const text2 = formFieldRegistry.get('Text_2');

    // when
    modeling.moveFormField(text2, formFieldRegistry.getForm(), { kind: 'row', index: 0 });

    // then
    // the form is selected
    expect(selection.get()).to.be.null;
  }));

  it('should NOT select form fields moved together', inject(function (formFieldRegistry, modeling, selection) {
    // given
    const text1 = formFieldRegistry.get('Text_1'),
      text3 = formFieldRegistry.get('Text_3');

    selection.set(text3);

    // when
    modeling.moveFormFields([text1], formFieldRegistry.get('Group_1'), { kind: 'row' });

    // then
    expect(selection.get()).to.equal(text3);
  }));

  it('should NOT change selection on remove', inject(function (formFieldRegistry, modeling, selection) {
    // given
    const text1 = formFieldRegistry.get('Text_1'),
      text2 = formFieldRegistry.get('Text_2');

    selection.set(text1);

    // when
    modeling.removeFormField(text2);

    // then
    expect(selection.get()).to.equal(text1);
  }));

  it('should select form when removing selected form field', inject(function (formFieldRegistry, modeling, selection) {
    // given
    const text1 = formFieldRegistry.get('Text_1');

    selection.set(text1);

    // when
    modeling.removeFormField(text1);

    // then
    // the form is selected
    expect(selection.get()).to.be.null;
  }));

  it('should select form when removing parent of selected form field', inject(function (
    formFieldRegistry,
    modeling,
    selection,
  ) {
    // given
    selection.set(formFieldRegistry.get('Text_3'));

    // when
    modeling.removeFormField(formFieldRegistry.get('Group_1'));

    // then
    // the form is selected
    expect(selection.get()).to.be.null;
  }));

  it('should select form when undoing add of selected form field', inject(function (
    commandStack,
    formFieldRegistry,
    modeling,
    selection,
  ) {
    // given
    const formField = modeling.addFormField({ type: 'text', text: 'TEXT 3' }, formFieldRegistry.getForm(), {
      kind: 'row',
      index: 0,
    });

    selection.set(formField);

    // when
    commandStack.undo();

    // then
    // the form is selected
    expect(selection.get()).to.be.null;
  }));

  it('should NOT select on redo', inject(function (commandStack, formFieldRegistry, modeling, selection) {
    // given
    modeling.addFormField({ type: 'text', text: 'TEXT 3' }, formFieldRegistry.getForm(), { kind: 'row', index: 0 });

    commandStack.undo();

    // when
    commandStack.redo();

    // then
    // the form is selected
    expect(selection.get()).to.be.null;
  }));
});
