import { expect } from 'chai';
import * as sinon from 'sinon';
import { bootstrapFormEditor, inject } from '../../../TestHelper';

import { SelectionModule } from 'src/features/selection';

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
    ],
    id: 'Form_1',
    type: 'default',
  };

  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [SelectionModule],
    }),
  );

  it('should get and set', inject(function (selection, eventBus, formFieldRegistry) {
    // given
    const text1 = formFieldRegistry.get('Text_1');

    // assume
    expect(text1).to.exist;

    expect(selection.get()).not.to.exist;

    // when
    const changedSpy = sinon.spy();

    // when
    eventBus.on('selection.changed', function (event) {
      changedSpy(event.selection);
    });

    selection.set(text1);

    // then
    expect(changedSpy).to.have.been.calledOnceWith(text1);

    expect(selection.get()).to.equal(text1);

    // but when
    selection.set(text1);

    // then
    expect(changedSpy).to.have.been.calledOnce;

    // but when
    selection.set(null);

    // then
    expect(changedSpy).to.have.been.calledTwice;
    expect(changedSpy).to.have.been.calledWith(null);

    expect(selection.get()).not.to.exist;
  }));

  it('should toggle', inject(function (selection, eventBus, formFieldRegistry) {
    // given
    const text1 = formFieldRegistry.get('Text_1');
    const text2 = formFieldRegistry.get('Text_2');

    // assume
    expect(text1).to.exist;
    expect(text2).to.exist;

    // when
    const changedSpy = sinon.spy();

    // when
    eventBus.on('selection.changed', function (event) {
      changedSpy(event.selection);
    });

    selection.toggle(text1);

    // then
    expect(changedSpy).to.have.been.calledOnceWith(text1);

    expect(selection.get()).to.equal(text1);

    // but when
    selection.toggle(text2);

    // then
    expect(changedSpy).to.have.been.calledTwice;
    expect(changedSpy).to.have.been.calledWith(text2);

    // but when
    selection.toggle(text2);

    // then
    expect(changedSpy).to.have.been.calledThrice;
    expect(changedSpy).to.have.been.calledWith(null);

    expect(selection.get()).not.to.exist;
  }));

  it('should not select form', inject(function (selection, formFieldRegistry) {
    // given
    selection.set(formFieldRegistry.get('Text_1'));

    // when
    selection.set(formFieldRegistry.getForm());

    // then
    // nothing selected means the form is selected
    expect(selection.get()).to.be.null;
  }));

  it('should clear on <form.clear>', inject(function (selection, eventBus, formFieldRegistry) {
    // given
    selection.set(formFieldRegistry.get('Text_1'));

    // when
    eventBus.fire('form.clear');

    // then
    expect(selection.get()).to.be.null;
  }));
});
