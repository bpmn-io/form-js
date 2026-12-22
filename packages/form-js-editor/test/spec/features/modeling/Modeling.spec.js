import { expect } from 'chai';
import { clone } from '@bpmn-io/form-js-viewer';

import { bootstrapFormEditor, insertStyles, inject } from '../../../TestHelper';

import { ModelingModule } from 'src/features/modeling';

import schema from '../../form.json';

insertStyles();

describe('features/modeling', function () {
  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [ModelingModule],
    }),
  );

  describe('#addFormField', function () {
    const targetIndex = 0;

    const formField = {
      id: 'foo',
      type: 'button',
    };

    let parent, formFieldIds, formFieldsLength;

    beforeEach(inject(function (formFieldRegistry) {
      // given
      formFieldsLength = formFieldRegistry.getAll().length;

      parent = formFieldRegistry.get('Form_1');

      formFieldIds = parent.components.map(({ id }) => id);
    }));

    it('<do>', inject(function (modeling, formFieldRegistry) {
      // when
      const field = modeling.addFormField(formField, parent, { kind: 'row', index: targetIndex });

      // then
      expect(field.id).to.exist;

      expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength + 1);
      expect(formFieldRegistry.get(field.id)).to.equal(field);

      expect(parent.components.map(({ id }) => id)).to.eql([formField.id, ...formFieldIds]);
    }));

    it('<undo>', inject(function (modeling, commandStack, formFieldRegistry) {
      // given
      const field = modeling.addFormField(formField, parent, { kind: 'row', index: targetIndex });

      // when
      commandStack.undo();

      // then
      expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);
      expect(formFieldRegistry.get(field.id)).not.to.exist;

      expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds);
    }));

    it('<redo>', inject(function (modeling, commandStack, formFieldRegistry) {
      // given
      const field = modeling.addFormField(formField, parent, { kind: 'row', index: targetIndex });

      // when
      commandStack.undo();
      commandStack.redo();

      // then
      expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength + 1);
      expect(formFieldRegistry.get(field.id)).to.equal(field);

      expect(parent.components.map(({ id }) => id)).to.eql([formField.id, ...formFieldIds]);
    }));

    it('should add to row', inject(function (modeling, formLayouter) {
      // given
      const row = formLayouter.getRowForField(parent.components[1]);

      // when
      const field = modeling.addFormField(formField, parent, { kind: 'column', rowIndex: 1, index: 1 });

      // then
      expect(parent.components.map(({ id }) => id)).to.eql([
        formFieldIds[0],
        formFieldIds[1],
        field.id,
        ...formFieldIds.slice(2),
      ]);

      expect(field.layout.row).to.eql(row.id);
    }));

    it('should add after last row', inject(function (modeling) {
      // when
      const field = modeling.addFormField(formField, parent);

      // then
      expect(parent.components.map(({ id }) => id)).to.eql([...formFieldIds, field.id]);
    }));

    it('should throw on non-existing position', inject(function (modeling, commandStack, formFieldRegistry) {
      // when
      const add = () => modeling.addFormField(formField, parent, { kind: 'column', rowIndex: 100, index: 0 });

      // then
      expect(add).to.throw(/position <.*> does not exist in <Form_1>/);

      expect(commandStack.canUndo()).to.be.false;
      expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);
    }));

    it('should throw on legacy signature', inject(function (modeling) {
      // then
      expect(() => modeling.addFormField(formField, parent, targetIndex)).to.throw(
        /modeling.addFormField\(attrs, parent, index\) is no longer supported/,
      );
    }));
  });

  describe('#editFormField', function () {
    describe('single property', function () {
      let oldFormField;

      beforeEach(inject(function (formFieldRegistry, modeling) {
        // given
        const formField = formFieldRegistry.get('Text_1');

        oldFormField = clone(formField);

        // when
        modeling.editFormField(formField, 'text', 'foo');
      }));

      it('<do>', inject(function (formFieldRegistry) {
        // then
        expect(formFieldRegistry.get(oldFormField.id)).to.eql({
          ...oldFormField,
          text: 'foo',
        });
      }));

      it('<undo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();

        // then
        expect(formFieldRegistry.get(oldFormField.id)).to.eql({
          ...oldFormField,
        });
      }));

      it('<redo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expect(formFieldRegistry.get(oldFormField.id)).to.eql({
          ...oldFormField,
          text: 'foo',
        });
      }));
    });

    describe('multiple properties', function () {
      let oldFormField;

      beforeEach(inject(function (formFieldRegistry, modeling) {
        // given
        const formField = formFieldRegistry.get('Textfield_1');

        oldFormField = clone(formField);

        // when
        modeling.editFormField(formField, {
          key: 'foo',
          label: 'Foo',
        });
      }));

      it('<do>', inject(function (formFieldRegistry) {
        // then
        expect(formFieldRegistry.get(oldFormField.id)).to.eql({
          ...oldFormField,
          key: 'foo',
          label: 'Foo',
        });
      }));

      it('<undo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();

        // then
        expect(formFieldRegistry.get(oldFormField.id)).to.eql({
          ...oldFormField,
        });
      }));

      it('<redo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expect(formFieldRegistry.get(oldFormField.id)).to.eql({
          ...oldFormField,
          key: 'foo',
          label: 'Foo',
        });
      }));
    });

    describe('id property', function () {
      it('<do>', inject(function (modeling, formFieldRegistry) {
        // given
        const field = formFieldRegistry.get('Text_1');

        // when
        modeling.editFormField(field, 'id', 'OtherText');

        // then
        expect(formFieldRegistry.get('Text_1')).not.to.exist;
        expect(formFieldRegistry.get('OtherText')).to.equal(field);
      }));

      it('<undo>', inject(function (commandStack, modeling, formFieldRegistry) {
        // given
        const field = formFieldRegistry.get('Text_1');

        modeling.editFormField(field, 'id', 'OtherText');

        // when
        commandStack.undo();

        // then
        expect(formFieldRegistry.get('OtherText')).not.to.exist;
        expect(formFieldRegistry.get('Text_1')).to.equal(field);
      }));

      it('<redo>', inject(function (modeling, commandStack, formFieldRegistry) {
        // given
        const field = formFieldRegistry.get('Text_1');

        modeling.editFormField(field, 'id', 'OtherText');

        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expect(formFieldRegistry.get('Text_1')).not.to.exist;
        expect(formFieldRegistry.get('OtherText')).to.equal(field);
      }));

      // essentially an empty update; still emitted
      // by the form editor though, so it shall work
      it('<do> - update with no change', inject(function (modeling, formFieldRegistry) {
        // given
        const field = formFieldRegistry.get('Text_1');

        // when
        modeling.editFormField(field, 'id', 'Text_1');

        // then
        expect(formFieldRegistry.get('Text_1')).to.equal(field);
      }));

      // this is necessary due to the fact that _parent
      // is not an object reference but rather a plain
      // string *sad*
      it('<do> - updating <_parent> references', inject(function (modeling, formFieldRegistry) {
        // given
        const field = formFieldRegistry.get('Form_1');

        // when
        modeling.editFormField(field, 'id', 'Form_AAA');

        // then
        expect(formFieldRegistry.get('Form_AAA')).to.equal(field);

        for (const component of field.components) {
          expect(component).to.have.property('_parent', 'Form_AAA');
        }
      }));
    });
  });

  describe('#moveFormField', function () {
    it('should throw on legacy signature', inject(function (modeling, formFieldRegistry) {
      // given
      const parent = formFieldRegistry.get('Form_1');
      const formField = parent.components[0];

      // then
      expect(() => modeling.moveFormField(formField, parent, parent, 0, 2)).to.throw(
        /modeling.moveFormField\(formField, sourceFormField, .*\) is no longer supported/,
      );
    }));

    it('should throw on non-existing position', inject(function (modeling, commandStack, formFieldRegistry) {
      // given
      const parent = formFieldRegistry.get('Form_1');
      const formField = parent.components[0];

      // when
      const move = () => modeling.moveFormField(formField, parent, { kind: 'row', index: -1 });

      // then
      expect(move).to.throw(/position <.*> does not exist in <Form_1>/);

      expect(commandStack.canUndo()).to.be.false;
      expect(parent.components[0]).to.equal(formField);
    }));

    it('should keep new row on <redo>', inject(function (commandStack, formFieldRegistry, formLayouter, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      const text = formFieldRegistry.get('Text_1'),
        html = formFieldRegistry.get('Html_1');

      modeling.moveFormField(text, form, { kind: 'row' });

      const rowIndex = formLayouter.getRows(form.id).length - 1;

      modeling.moveFormField(html, form, { kind: 'column', rowIndex, index: 1 });

      commandStack.undo();
      commandStack.undo();

      // when
      commandStack.redo();
      commandStack.redo();

      // then
      const rows = formLayouter
        .getRows(form.id)
        .filter(({ components }) => components.includes('Text_1') || components.includes('Html_1'));

      expect(rows).to.have.length(1);
      expect(rows[0].components).to.eql(['Text_1', 'Html_1']);
      expect(html.layout.row).to.equal(text.layout.row);
    }));

    describe('same parent', function () {
      describe('down', function () {
        const sourceIndex = 0,
          targetIndex = 2;

        let formFieldIds, formFieldsLength;

        beforeEach(inject(function (formFieldRegistry, modeling) {
          // given
          formFieldsLength = formFieldRegistry.getAll().length;

          const parent = formFieldRegistry.get('Form_1');

          const formField = parent.components[sourceIndex];

          formFieldIds = parent.components.map(({ id }) => id);

          // when
          modeling.moveFormField(formField, parent, { kind: 'row', index: targetIndex });
        }));

        it('<do>', inject(function (formFieldRegistry) {
          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const parent = formFieldRegistry.get('Form_1');

          expect(parent.components.map(({ id }) => id)).to.eql([
            formFieldIds[1],
            formFieldIds[0],
            ...formFieldIds.slice(2),
          ]);
        }));

        it('<undo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const parent = formFieldRegistry.get('Form_1');

          expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds);
        }));

        it('<redo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();
          commandStack.redo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const parent = formFieldRegistry.get('Form_1');

          expect(parent.components.map(({ id }) => id)).to.eql([
            formFieldIds[1],
            formFieldIds[0],
            ...formFieldIds.slice(2),
          ]);
        }));
      });

      describe('up', function () {
        const sourceIndex = 1,
          targetIndex = 0;

        let formFieldIds, formFieldsSize;

        beforeEach(inject(function (formFieldRegistry, modeling) {
          // given
          formFieldsSize = formFieldRegistry.getAll().length;

          const parent = formFieldRegistry.get('Form_1');

          const formField = parent.components[sourceIndex];

          formFieldIds = parent.components.map(({ id }) => id);

          // when
          modeling.moveFormField(formField, parent, { kind: 'row', index: targetIndex });
        }));

        it('<do>', inject(function (formFieldRegistry) {
          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsSize);

          const parent = formFieldRegistry.get('Form_1');

          expect(parent.components.map(({ id }) => id)).to.eql([
            formFieldIds[1],
            formFieldIds[0],
            ...formFieldIds.slice(2),
          ]);
        }));

        it('<undo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsSize);

          const parent = formFieldRegistry.get('Form_1');

          expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds);
        }));

        it('<redo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();
          commandStack.redo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsSize);

          const parent = formFieldRegistry.get('Form_1');

          expect(parent.components.map(({ id }) => id)).to.eql([
            formFieldIds[1],
            formFieldIds[0],
            ...formFieldIds.slice(2),
          ]);
        }));
      });

      describe('to row', function () {
        const sourceIndex = 0,
          targetIndex = 2;

        let formFieldIds, formFieldsLength, sourceRow, targetRow;

        beforeEach(inject(function (formFieldRegistry, modeling, formLayouter) {
          // given
          formFieldsLength = formFieldRegistry.getAll().length;

          const parent = formFieldRegistry.get('Form_1');

          const formField = parent.components[sourceIndex];
          const otherFormField = parent.components[targetIndex];

          sourceRow = formLayouter.getRowForField(formField);
          targetRow = formLayouter.getRowForField(otherFormField);

          formFieldIds = parent.components.map(({ id }) => id);

          // when
          modeling.moveFormField(formField, parent, { kind: 'column', rowIndex: targetIndex, index: 0 });
        }));

        it('<do>', inject(function (formFieldRegistry) {
          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const parent = formFieldRegistry.get('Form_1');
          const formField = formFieldRegistry.get(formFieldIds[0]);

          expect(parent.components.map(({ id }) => id)).to.eql([
            formFieldIds[1],
            formFieldIds[0],
            ...formFieldIds.slice(2),
          ]);

          expect(formField.layout.row).eql(targetRow.id);
        }));

        it('<undo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const parent = formFieldRegistry.get('Form_1');
          const formField = formFieldRegistry.get(formFieldIds[0]);

          expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds);
          expect(formField.layout.row).to.eql(sourceRow.id);
        }));

        it('<redo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();
          commandStack.redo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const parent = formFieldRegistry.get('Form_1');
          const formField = formFieldRegistry.get(formFieldIds[0]);

          expect(parent.components.map(({ id }) => id)).to.eql([
            formFieldIds[1],
            formFieldIds[0],
            ...formFieldIds.slice(2),
          ]);

          expect(formField.layout.row).eql(targetRow.id);
        }));
      });
    });

    describe('different parent', function () {
      describe('into inner', function () {
        const sourceIndex = 0,
          targetIndex = 0;

        let sourceFormFieldIds, targetFormFieldIds, formFieldsLength, sourceParent, targetParent;

        beforeEach(inject(function (formFieldRegistry, modeling) {
          // given
          formFieldsLength = formFieldRegistry.getAll().length;

          sourceParent = formFieldRegistry.get('Form_1');
          targetParent = formFieldRegistry.get('Group_1');

          const formField = sourceParent.components[sourceIndex];

          sourceFormFieldIds = sourceParent.components.map(({ id }) => id);
          targetFormFieldIds = targetParent.components.map(({ id }) => id);

          // when
          modeling.moveFormField(formField, targetParent, { kind: 'row', index: targetIndex });
        }));

        it('<do>', inject(function (formFieldRegistry) {
          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const sourceParent = formFieldRegistry.get('Form_1');
          const targetParent = formFieldRegistry.get('Group_1');

          expect(sourceParent.components.map(({ id }) => id)).to.eql(sourceFormFieldIds.slice(1));
          expect(targetParent.components.map(({ id }) => id)).to.eql([sourceFormFieldIds[0], ...targetFormFieldIds]);
        }));

        it('should NOT set empty row', inject(function (formFieldRegistry) {
          // then
          const formField = formFieldRegistry.get('Text_1');

          expect(formField.layout.row).to.exist;
        }));

        it('<undo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const sourceParent = formFieldRegistry.get('Form_1');
          const targetParent = formFieldRegistry.get('Group_1');

          expect(sourceParent.components.map(({ id }) => id)).to.eql(sourceFormFieldIds);
          expect(targetParent.components.map(({ id }) => id)).to.eql(targetFormFieldIds);
        }));

        it('<redo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();
          commandStack.redo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const sourceParent = formFieldRegistry.get('Form_1');
          const targetParent = formFieldRegistry.get('Group_1');

          expect(sourceParent.components.map(({ id }) => id)).to.eql(sourceFormFieldIds.slice(1));
          expect(targetParent.components.map(({ id }) => id)).to.eql([sourceFormFieldIds[0], ...targetFormFieldIds]);
        }));
      });

      describe('into outer', function () {
        const sourceIndex = 0,
          targetIndex = 0;

        let sourceFormFieldIds, targetFormFieldIds, formFieldsLength, sourceParent, targetParent;

        beforeEach(inject(function (formFieldRegistry, modeling) {
          // given
          formFieldsLength = formFieldRegistry.getAll().length;

          sourceParent = formFieldRegistry.get('Group_1');
          targetParent = formFieldRegistry.get('Form_1');

          const formField = sourceParent.components[sourceIndex];

          sourceFormFieldIds = sourceParent.components.map(({ id }) => id);
          targetFormFieldIds = targetParent.components.map(({ id }) => id);

          // when
          modeling.moveFormField(formField, targetParent, { kind: 'row', index: targetIndex });
        }));

        it('<do>', inject(function (formFieldRegistry) {
          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const sourceParent = formFieldRegistry.get('Group_1');
          const targetParent = formFieldRegistry.get('Form_1');

          expect(sourceParent.components.map(({ id }) => id)).to.eql(sourceFormFieldIds.slice(1));
          expect(targetParent.components.map(({ id }) => id)).to.eql([sourceFormFieldIds[0], ...targetFormFieldIds]);
        }));

        it('should NOT set empty row', inject(function (formFieldRegistry) {
          // then
          const formField = formFieldRegistry.get('GroupTextfield_1');

          expect(formField.layout.row).to.exist;
        }));

        it('<undo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const sourceParent = formFieldRegistry.get('Group_1');
          const targetParent = formFieldRegistry.get('Form_1');

          expect(sourceParent.components.map(({ id }) => id)).to.eql(sourceFormFieldIds);
          expect(targetParent.components.map(({ id }) => id)).to.eql(targetFormFieldIds);
        }));

        it('<redo>', inject(function (commandStack, formFieldRegistry) {
          // when
          commandStack.undo();
          commandStack.redo();

          // then
          expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

          const sourceParent = formFieldRegistry.get('Group_1');
          const targetParent = formFieldRegistry.get('Form_1');

          expect(sourceParent.components.map(({ id }) => id)).to.eql(sourceFormFieldIds.slice(1));
          expect(targetParent.components.map(({ id }) => id)).to.eql([sourceFormFieldIds[0], ...targetFormFieldIds]);
        }));
      });
    });
  });

  describe('#moveFormFields', function () {
    let formFieldsLength, sourceFormFieldIds, targetFormFieldIds;

    beforeEach(inject(function (formFieldRegistry, modeling) {
      // given
      formFieldsLength = formFieldRegistry.getAll().length;

      const sourceParent = formFieldRegistry.get('Form_1');
      const targetParent = formFieldRegistry.get('Group_1');

      sourceFormFieldIds = sourceParent.components.map(({ id }) => id);
      targetFormFieldIds = targetParent.components.map(({ id }) => id);

      const formFields = [formFieldRegistry.get('Text_1'), formFieldRegistry.get('Html_1')];

      // when
      modeling.moveFormFields(formFields, targetParent, { kind: 'row', index: 1 });
    }));

    function expectMoved(formFieldRegistry) {
      expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

      expect(formFieldRegistry.get('Form_1').components.map(({ id }) => id)).to.eql(
        sourceFormFieldIds.filter((id) => id !== 'Text_1' && id !== 'Html_1'),
      );

      expect(formFieldRegistry.get('Group_1').components.map(({ id }) => id)).to.eql([
        targetFormFieldIds[0],
        'Text_1',
        'Html_1',
        ...targetFormFieldIds.slice(1),
      ]);
    }

    function expectInitial(formFieldRegistry) {
      expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

      expect(formFieldRegistry.get('Form_1').components.map(({ id }) => id)).to.eql(sourceFormFieldIds);
      expect(formFieldRegistry.get('Group_1').components.map(({ id }) => id)).to.eql(targetFormFieldIds);
    }

    it('<do>', inject(function (formFieldRegistry, formLayouter) {
      // then
      expectMoved(formFieldRegistry);

      const text = formFieldRegistry.get('Text_1');
      const html = formFieldRegistry.get('Html_1');

      expect(text._parent).to.equal('Group_1');
      expect(text.layout.row).to.exist;
      expect(html.layout.row).to.equal(text.layout.row);

      expect(formLayouter.getRows('Group_1')[1].components).to.eql(['Text_1', 'Html_1']);
    }));

    it('<undo>', inject(function (commandStack, formFieldRegistry) {
      // when
      commandStack.undo();

      // then
      expectInitial(formFieldRegistry);

      expect(formFieldRegistry.get('Text_1')._parent).to.equal('Form_1');
    }));

    it('<redo>', inject(function (commandStack, formFieldRegistry) {
      // when
      commandStack.undo();
      commandStack.redo();

      // then
      expectMoved(formFieldRegistry);
    }));
  });

  describe('#moveFormFields - composition', function () {
    it('should move each form field', inject(function (eventBus, formFieldRegistry, modeling) {
      // given
      const moved = [];

      eventBus.on('commandStack.formField.move.postExecuted', ({ context }) => moved.push(context.formField.id));

      const formFields = [formFieldRegistry.get('Text_1'), formFieldRegistry.get('Html_1')];

      // when
      modeling.moveFormFields(formFields, formFieldRegistry.get('Group_1'), { kind: 'row', index: 1 });

      // then
      expect(moved).to.eql(['Text_1', 'Html_1']);
    }));

    it('should undo in one step', inject(function (commandStack, formFieldRegistry, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      const formFieldIds = form.components.map(({ id }) => id);

      const formFields = [formFieldRegistry.get('Text_1'), formFieldRegistry.get('Html_1')];

      modeling.moveFormFields(formFields, form, { kind: 'row' });

      // when
      commandStack.undo();

      // then
      expect(form.components.map(({ id }) => id)).to.eql(formFieldIds);
      expect(commandStack.canUndo()).to.be.false;
    }));

    it('should move within parent', inject(function (formFieldRegistry, formLayouter, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      const formFields = [formFieldRegistry.get('Text_1'), formFieldRegistry.get('Html_1')];

      // when
      modeling.moveFormFields(formFields, form, { kind: 'row' });

      // then
      const rows = formLayouter.getRows(form.id);

      expect(rows[rows.length - 1].components).to.eql(['Text_1', 'Html_1']);
      expect(form.components.slice(-2).map(({ id }) => id)).to.eql(['Text_1', 'Html_1']);
    }));

    it('should keep row on <redo>', inject(function (commandStack, formFieldRegistry, formLayouter, modeling) {
      // given
      const form = formFieldRegistry.getForm();

      const text = formFieldRegistry.get('Text_1'),
        html = formFieldRegistry.get('Html_1');

      modeling.moveFormFields([text, html], form, { kind: 'row' });

      commandStack.undo();

      // when
      commandStack.redo();

      // then
      const rows = formLayouter
        .getRows(form.id)
        .filter(({ components }) => components.includes('Text_1') || components.includes('Html_1'));

      expect(rows).to.have.length(1);
      expect(rows[0].components).to.eql(['Text_1', 'Html_1']);
      expect(html.layout.row).to.equal(text.layout.row);
    }));
  });

  describe('#resizeFormField', function () {
    let textfield;

    beforeEach(inject(function (formFieldRegistry, modeling) {
      // given
      textfield = formFieldRegistry.get('Textfield_1');

      // when
      modeling.resizeFormField(textfield, 6);
    }));

    it('<do>', function () {
      // then
      expect(textfield.layout.columns).to.eql(6);
    });

    it('<undo>', inject(function (commandStack) {
      // when
      commandStack.undo();

      // then
      expect((textfield.layout || {}).columns).not.to.exist;
    }));

    it('<redo>', inject(function (commandStack) {
      // when
      commandStack.undo();
      commandStack.redo();

      // then
      expect(textfield.layout.columns).to.eql(6);
    }));
  });

  describe('#removeFormField', function () {
    it('should throw on legacy signature', inject(function (modeling, formFieldRegistry) {
      // given
      const parent = formFieldRegistry.get('Form_1');
      const formField = parent.components[0];

      // then
      expect(() => modeling.removeFormField(formField, parent, 0)).to.throw(
        /modeling.removeFormField\(formField, sourceFormField, sourceIndex\) is no longer supported/,
      );
    }));

    describe('simple field', function () {
      const sourceIndex = 0;

      let formFieldIds, formFieldsLength;

      beforeEach(inject(function (formFieldRegistry, modeling) {
        // given
        formFieldsLength = formFieldRegistry.getAll().length;

        const parent = formFieldRegistry.get('Form_1');

        const formField = parent.components[sourceIndex];

        formFieldIds = parent.components.map(({ id }) => id);

        // when
        modeling.removeFormField(formField);
      }));

      it('<do>', inject(function (formFieldRegistry) {
        // then
        expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength - 1);

        const parent = formFieldRegistry.get('Form_1');

        expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds.slice(1));
      }));

      it('<undo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();

        // then
        expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

        const parent = formFieldRegistry.get('Form_1');

        expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds);
      }));

      it('<redo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength - 1);

        const parent = formFieldRegistry.get('Form_1');

        expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds.slice(1));
      }));
    });

    describe('group', function () {
      let formFieldIds, sourceIndex, groupFieldCount, formFieldsLength;

      beforeEach(inject(function (formFieldRegistry, modeling) {
        // given
        formFieldsLength = formFieldRegistry.getAll().length;

        const parent = formFieldRegistry.get('Form_1');

        const group = formFieldRegistry.get('Group_1');

        sourceIndex = parent.components.indexOf(group);

        groupFieldCount = group.components.length + 1;

        formFieldIds = parent.components.map(({ id }) => id);

        // when
        modeling.removeFormField(group);
      }));

      it('<do>', inject(function (formFieldRegistry) {
        // then
        expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength - groupFieldCount);

        const parent = formFieldRegistry.get('Form_1');

        expect(parent.components.map(({ id }) => id)).to.eql([
          ...formFieldIds.slice(0, sourceIndex),
          ...formFieldIds.slice(sourceIndex + 1),
        ]);
      }));

      it('<undo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();

        // then
        expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);

        const parent = formFieldRegistry.get('Form_1');

        expect(parent.components.map(({ id }) => id)).to.eql(formFieldIds);
      }));

      it('<redo>', inject(function (commandStack, formFieldRegistry) {
        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength - groupFieldCount);

        const parent = formFieldRegistry.get('Form_1');

        expect(parent.components.map(({ id }) => id)).to.eql([
          ...formFieldIds.slice(0, sourceIndex),
          ...formFieldIds.slice(sourceIndex + 1),
        ]);
      }));
    });
  });

  describe('#claimId', function () {
    const formField = {
      id: 'foo',
      key: 'foo',
      type: 'textfield',
    };

    it('<do>', inject(function (formFieldRegistry, modeling) {
      // when
      modeling.claimId(formField, formField.id);

      // then
      expect(formFieldRegistry._ids.assigned(formField.id)).to.equal(formField);
    }));

    it('<undo>', inject(function (commandStack, formFieldRegistry, modeling) {
      // given
      modeling.claimId(formField, formField.id);

      // when
      commandStack.undo();

      // then
      expect(formFieldRegistry._ids.assigned(formField.id)).to.be.false;
    }));

    it('<redo>', inject(function (commandStack, formFieldRegistry, modeling) {
      // given
      modeling.claimId(formField, formField.id);

      commandStack.undo();

      // when
      commandStack.redo();

      // then
      expect(formFieldRegistry._ids.assigned(formField.id)).to.equal(formField);
    }));
  });

  describe('#unclaimId', function () {
    const formField = {
      id: 'foo',
      key: 'foo',
      type: 'textfield',
    };

    this.beforeEach(
      inject(function (modeling) {
        modeling.claimId(formField, formField.id);
      }),
    );

    it('<do>', inject(function (formFieldRegistry, modeling) {
      // when
      modeling.unclaimId(formField, formField.id);

      // then
      expect(formFieldRegistry._ids.assigned(formField.id)).to.be.false;
    }));

    it('<undo>', inject(function (commandStack, formFieldRegistry, modeling) {
      // given
      modeling.unclaimId(formField, formField.id);

      // when
      commandStack.undo();

      // then
      expect(formFieldRegistry._ids.assigned(formField.id)).to.equal(formField);
    }));

    it('<redo>', inject(function (commandStack, formFieldRegistry, modeling) {
      // given
      modeling.unclaimId(formField, formField.id);

      commandStack.undo();

      // when
      commandStack.redo();

      // then
      expect(formFieldRegistry._ids.assigned(formField.id)).to.be.false;
    }));
  });

  describe('#claimKey', function () {
    const formField = {
      id: 'foo',
      key: 'foo',
      type: 'textfield',
    };

    it('<do>', inject(function (pathRegistry, modeling) {
      // when
      modeling.claimKey(formField, formField.key);

      // then
      expect(pathRegistry.canClaimPath([formField.key])).to.be.false;
    }));

    it('<undo>', inject(function (commandStack, pathRegistry, modeling) {
      // given
      modeling.claimKey(formField, formField.key);

      // when
      commandStack.undo();

      // then
      expect(pathRegistry.canClaimPath([formField.key])).to.be.true;
    }));

    it('<redo>', inject(function (commandStack, pathRegistry, modeling) {
      // given
      modeling.claimKey(formField, formField.key);

      commandStack.undo();

      // when
      commandStack.redo();

      // then
      expect(pathRegistry.canClaimPath([formField.key])).to.be.false;
    }));
  });

  describe('#unclaimKey', function () {
    const formField = {
      id: 'foo',
      key: 'foo',
      type: 'textfield',
    };

    this.beforeEach(
      inject(function (modeling) {
        modeling.claimKey(formField, formField.key);
      }),
    );

    it('<do>', inject(function (pathRegistry, modeling) {
      // when
      modeling.unclaimKey(formField, formField.key);

      // then
      expect(pathRegistry.canClaimPath([formField.key])).to.be.true;
    }));

    it('<undo>', inject(function (commandStack, pathRegistry, modeling) {
      // given
      modeling.unclaimKey(formField, formField.key);

      // when
      commandStack.undo();

      // then
      expect(pathRegistry.canClaimPath([formField.key])).to.be.false;
    }));

    it('<redo>', inject(function (commandStack, pathRegistry, modeling) {
      // given
      modeling.unclaimKey(formField, formField.key);

      commandStack.undo();

      // when
      commandStack.redo();

      // then
      expect(pathRegistry.canClaimPath([formField.key])).to.be.true;
    }));
  });

  describe('#updatePaging', function () {
    let form, componentIds;

    beforeEach(inject(function (formFieldRegistry) {
      form = formFieldRegistry.getForm();
      componentIds = form.components.map(({ id }) => id);
    }));

    describe('enable', function () {
      it('<do>', inject(function (modeling, formLayouter) {
        // given
        const rows = formLayouter.getRows(form.id).map(({ components }) => components);

        // when
        modeling.updatePaging(true);

        // then
        expect(form.components).to.have.length(1);

        const [page] = form.components;

        expect(page.type).to.eql('page');
        expect(page.components.map(({ id }) => id)).to.eql(componentIds);
        expect(formLayouter.getRows(page.id).map(({ components }) => components)).to.eql(rows);
      }));

      it('<undo>', inject(function (modeling, commandStack) {
        // given
        modeling.updatePaging(true);

        // when
        commandStack.undo();

        // then
        expect(form.components.map(({ id }) => id)).to.eql(componentIds);
      }));

      it('<redo>', inject(function (modeling, commandStack) {
        // given
        modeling.updatePaging(true);

        commandStack.undo();

        // when
        commandStack.redo();

        // then
        expect(form.components).to.have.length(1);
        expect(form.components[0].components.map(({ id }) => id)).to.eql(componentIds);
      }));
    });

    describe('disable', function () {
      beforeEach(inject(function (modeling) {
        modeling.updatePaging(true);

        // move last field to a second page
        const page = modeling.addFormField({ type: 'page' }, form);
        const [firstPage] = form.components;

        modeling.moveFormField(firstPage.components.at(-1), page);
      }));

      it('<do>', inject(function (modeling, formFieldRegistry) {
        // when
        modeling.updatePaging(false);

        // then
        expect(form.components.map(({ id }) => id)).to.eql(componentIds);
        expect(form.components.every(({ type }) => type !== 'page')).to.be.true;
        expect(formFieldRegistry.getAll().filter(({ type }) => type === 'page')).to.be.empty;
      }));

      it('<undo>', inject(function (modeling, commandStack) {
        // when
        modeling.updatePaging(false);

        commandStack.undo();

        // then
        expect(form.components.map(({ type }) => type)).to.eql(['page', 'page']);
      }));
    });

    it('should do nothing if unchanged', inject(function (modeling) {
      // when
      modeling.updatePaging(false);

      // then
      expect(form.components.map(({ id }) => id)).to.eql(componentIds);
    }));
  });
});

describe('features/modeling - resize with neighbors', function () {
  beforeEach(
    bootstrapFormEditor(
      {
        type: 'default',
        components: [
          { id: 'Textfield_1', key: 'textfield1', type: 'textfield', layout: { row: 'Row_1', columns: 8 } },
          { id: 'Textfield_2', key: 'textfield2', type: 'textfield', layout: { row: 'Row_1', columns: 8 } },
        ],
      },
      {
        modules: [ModelingModule],
      },
    ),
  );

  it('should shrink right neighbor in a single step', inject(function (formFieldRegistry, modeling, commandStack) {
    // given
    const left = formFieldRegistry.get('Textfield_1');
    const right = formFieldRegistry.get('Textfield_2');

    // when
    modeling.resizeFormField(left, 10, { edge: 'right' });

    // then
    expect(left.layout.columns).to.eql(10);
    expect(right.layout.columns).to.eql(6);

    // when
    commandStack.undo();

    // then
    expect(left.layout.columns).to.eql(8);
    expect(right.layout.columns).to.eql(8);
  }));
});
