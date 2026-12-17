import { expect } from 'chai';

import { bootstrapFormEditor, inject } from '../../../TestHelper';

const pagedSchema = {
  id: 'Form_1',
  type: 'default',
  components: [
    {
      id: 'Page_1',
      type: 'page',
      label: 'Page 1',
      layout: { row: 'Row_1' },
      components: [{ id: 'Textfield_1', type: 'textfield', key: 'name', layout: { row: 'Row_2' } }],
    },
  ],
};

const schema = {
  id: 'Form_1',
  type: 'default',
  components: [{ id: 'Textfield_1', type: 'textfield', key: 'name', layout: { row: 'Row_1' } }],
};

describe('features/dragging', function () {
  let container;

  const getContainer = (id) => container.querySelector(`.fjs-drop-container-vertical[data-id="${id}"]`);

  const getRow = (id) => container.querySelector(`.fjs-layout-row[data-row-id="${id}"]`);

  const getFieldElement = (id) => container.querySelector(`.fjs-element[data-id="${id}"]`).parentNode;

  const createPaletteElement = (type) => {
    const element = document.createElement('div');

    element.dataset.fieldType = type;

    return element;
  };

  describe('multi-page form', function () {
    beforeEach(bootstrapFormEditor(pagedSchema));

    beforeEach(inject(function (formEditor) {
      container = formEditor._container;
    }));

    it('should allow page at root', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(createPaletteElement('page'), getContainer('Form_1'));

      // then
      expect(error).not.to.exist;
    }));

    it('should NOT allow page in existing row', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(createPaletteElement('page'), getRow('Row_1'));

      // then
      expect(error).to.exist;
    }));

    it('should NOT allow nested page', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(createPaletteElement('page'), getContainer('Page_1'));

      // then
      expect(error).to.exist;
    }));

    it('should allow field in page', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(createPaletteElement('textfield'), getContainer('Page_1'));

      // then
      expect(error).not.to.exist;
    }));

    it('should NOT allow new field at root', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(createPaletteElement('textfield'), getContainer('Form_1'));

      // then
      expect(error).to.exist;
    }));

    it('should NOT allow moving field to root', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(getFieldElement('Textfield_1'), getContainer('Form_1'));

      // then
      expect(error).to.exist;
    }));
  });

  describe('single-page form', function () {
    beforeEach(bootstrapFormEditor(schema));

    beforeEach(inject(function (formEditor) {
      container = formEditor._container;
    }));

    it('should NOT allow page', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(createPaletteElement('page'), getContainer('Form_1'));

      // then
      expect(error).to.exist;
    }));

    it('should allow field at root', inject(function (dragging) {
      // when
      const error = dragging.validateDrop(createPaletteElement('textfield'), getContainer('Form_1'));

      // then
      expect(error).not.to.exist;
    }));

    it('should only accept Form controls as the last root row', inject(function (dragging) {
      const root = getContainer('Form_1');
      const entry = createPaletteElement('formcontrols');

      expect(dragging.validateDrop(entry, root, root.firstElementChild)).to.exist;
      expect(dragging.validateDrop(entry, getRow('Row_1'))).to.exist;
      expect(dragging.validateDrop(entry, root)).not.to.exist;

      dragging.handleElementDrop(entry, root, container.querySelector('.fjs-palette-fields'), null, { cancel() {} });

      expect(dragging.validateDrop(createPaletteElement('textfield'), root)).to.exist;
      expect(dragging.validateDrop(entry, root)).to.exist;
    }));
  });
});
