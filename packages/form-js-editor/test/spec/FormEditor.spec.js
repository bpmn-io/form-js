import { expect } from 'chai';
import * as sinon from 'sinon';
import { createFormEditor, FormEditor, schemaVersion } from '../../src';

import { act, fireEvent, screen, waitFor } from '@testing-library/preact/pure';

import { query as domQuery } from 'min-dom';

import { Fill } from '../../src/features/render-injection/slot-fill';
import { RenderInjectionModule } from '../../src/features/render-injection';

import { insertStyles, isSingleStart, countComponents, expectNoViolations } from '../TestHelper';

import schema from './form.json';
import schemaNoIds from './form-no-ids.json';
import schemaRows from './form-rows.json';
import schemaGroup from './form-group.json';

insertStyles();

const spy = sinon.spy;

const singleStartBasic = isSingleStart('basic');
const singleStartRows = isSingleStart('rows');

const singleStart = singleStartBasic || singleStartRows;

describe('FormEditor', function () {
  let container, formEditor;

  const bootstrapFormEditor = ({ bootstrapExecute = () => {}, ...options }) => {
    return act(async () => {
      formEditor = await createFormEditor(options);
      bootstrapExecute(formEditor);
    });
  };

  beforeEach(function () {
    container = document.createElement('div');

    container.style.height = '100%';

    document.body.appendChild(container);
  });

  !singleStart &&
    afterEach(function () {
      document.body.removeChild(container);
      formEditor && formEditor.destroy();
      formEditor = null;
    });

  (singleStartBasic ? it.only : it)('should render', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema,
    });

    formEditor.on('changed', (event) => {
      console.log('Form Editor <changed>', event, formEditor.getSchema());
    });

    // then
    expect(formEditor.get('formFieldRegistry').getAll()).to.have.length(countComponents(schema));
  });

  (singleStartRows ? it.only : it)('should render rows layout', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema: schemaRows,
      debugColumns: true,
    });

    formEditor.on('changed', (event) => {
      console.log('Form Editor <changed>', event, formEditor.getSchema());
    });

    // then
    expect(formEditor.get('formFieldRegistry').getAll()).to.have.length(8);
  });

  describe('pages', function () {
    const pagedSchema = {
      type: 'default',
      components: [
        { id: 'Page_1', type: 'page', label: 'Person', components: [] },
        { id: 'Page_2', type: 'page', components: [] },
      ],
    };

    const getPageLabels = () =>
      [...container.querySelectorAll('.fjs-form-field-page > label')].map(({ textContent }) => textContent.trim());

    it('should show page position and label', async function () {
      // when
      await bootstrapFormEditor({ container, schema: pagedSchema });

      // then
      expect(getPageLabels()).to.eql(['Page 1 · Person', 'Page 2']);
    });

    it('should keep the selection when toggling Multi-page', async function () {
      // given
      await bootstrapFormEditor({
        container,
        schema: {
          type: 'default',
          components: [{ id: 'Textfield_1', type: 'textfield', key: 'one' }],
        },
      });

      const selection = formEditor.get('selection');
      const form = formEditor.get('formFieldRegistry').getForm();

      const getToggle = () => container.querySelector('input[name="paging"]');

      await act(() => selection.set(null));

      // when
      await act(() => fireEvent.click(getToggle()));

      // then
      expect(form.components[0].type).to.eql('page');
      expect(selection.get()).to.be.null;
      expect(getToggle()).to.exist;

      // when
      await act(() => fireEvent.click(getToggle()));

      // then
      expect(form.components[0].id).to.eql('Textfield_1');
      expect(selection.get()).to.be.null;
      expect(getToggle()).to.exist;
    });

    it('should NOT enclose form actions via the Multi-page toggle', async function () {
      // given
      await bootstrapFormEditor({
        container,
        schema: {
          type: 'default',
          components: [
            { id: 'Page_1', type: 'page', components: [] },
            { id: 'Actions_1', type: 'actions', components: [] },
          ],
        },
      });

      const form = formEditor.get('formFieldRegistry').getForm();

      const toggle = () => act(() => fireEvent.click(container.querySelector('input[name="paging"]')));

      // when
      await toggle();

      // then
      expect(form.components.map(({ type }) => type)).to.eql(['actions']);

      // when
      await toggle();

      // then
      expect(form.components.map(({ type }) => type)).to.eql(['page', 'actions']);
      expect(form.components[0].components).to.be.empty;
    });
  });

  it('should render compact', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema,
      debounce: true,
      renderer: {
        compact: true,
      },
    });

    // then
    await waitFor(() => {
      const editorContainer = container.querySelector('.fjs-editor-container');
      expect(editorContainer).to.exist;
      expect(editorContainer.matches('.fjs-editor-compact')).to.be.true;
    });
  });

  it('should render empty placeholder', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema: {
        type: 'default',
      },
      debounce: true,
    });

    // then
    await waitFor(() => {
      const editorContainer = container.querySelector('.fjs-editor-container');
      expect(editorContainer).to.exist;

      const emptyEditorContainer = container.querySelector('.fjs-empty-editor');
      expect(emptyEditorContainer).to.exist;
    });
  });

  it('should render empty placeholder for an empty group', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema: {
        type: 'default',
        components: [{ type: 'group', id: 'Group_1', label: 'Group', components: [] }],
      },
      debounce: true,
    });

    // then
    await waitFor(() => {
      const emptyGroup = container.querySelector('.fjs-empty-component');

      expect(emptyGroup).to.exist;
      expect(emptyGroup.textContent).to.contain('Drop components here');
    });
  });

  it('should render empty state slot fill', async function () {
    // given
    function EmptyStateExtension(props) {
      return (
        <Fill slot="editor-empty-state__footer">
          <div class="custom-empty-state-fill">Custom Content</div>
        </Fill>
      );
    }

    class EmptyStateExtensionRenderer {
      constructor(renderInjector) {
        renderInjector.attachRenderer('empty-state-extension', EmptyStateExtension);
      }
    }

    EmptyStateExtensionRenderer.$inject = ['renderInjector'];

    const EmptyStateExtensionModule = {
      __init__: ['emptyStateExtensionRenderer'],
      emptyStateExtensionRenderer: ['type', EmptyStateExtensionRenderer],
    };

    // when
    await bootstrapFormEditor({
      container,
      schema: {
        type: 'default',
      },
      additionalModules: [RenderInjectionModule, EmptyStateExtensionModule],
      debounce: true,
    });

    // then
    await waitFor(() => {
      const fillContent = container.querySelector('.fjs-empty-editor .custom-empty-state-fill');
      expect(fillContent).to.exist;
      expect(fillContent.textContent).to.equal('Custom Content');
    });
  });

  it('should render empty state slot fill via slots config', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema: {
        type: 'default',
      },
      slots: {
        'editor-empty-state__footer': (containerEl) => {
          containerEl.innerHTML = '<div class="custom-slots-config-fill">Slots Config Content</div>';

          return () => {
            containerEl.innerHTML = '';
          };
        },
      },
      debounce: true,
    });

    // then
    await waitFor(() => {
      const fillContent = container.querySelector('.fjs-empty-editor .custom-slots-config-fill');
      expect(fillContent).to.exist;
      expect(fillContent.textContent).to.equal('Slots Config Content');
    });
  });

  it('should render fields with visibility conditions', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema: {
        type: 'default',
        id: 'Form_1',
        components: [
          {
            id: 'Field_1',
            type: 'textfield',
            key: 'field1',
            label: 'Field 1',
            conditional: { hide: '=true' },
          },
        ],
      },
    });

    // then
    await waitFor(() => {
      const fieldContent = container.querySelector('[data-id="Field_1"] .fjs-form-field');
      expect(fieldContent).to.exist;
    });
  });

  it('should NOT render empty placeholder', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema: {
        type: 'default',
        components: [
          {
            type: 'textfield',
          },
        ],
      },
      debounce: true,
    });

    // then
    await waitFor(() => {
      const editorContainer = container.querySelector('.fjs-editor-container');
      expect(editorContainer).to.exist;
    });

    const emptyEditorContainer = container.querySelector('.fjs-empty-editor');
    expect(emptyEditorContainer).not.to.exist;
  });

  describe('#importSchema', function () {
    it('should import empty schema', async function () {
      // given
      const schema = {
        type: 'default',
      };

      // when
      formEditor = new FormEditor();

      await formEditor.importSchema(schema);

      // then
      expect(formEditor.get('formFieldRegistry').getAll()).to.have.length(1);
    });

    it('should import without errors', async function () {
      // given
      formEditor = new FormEditor();

      await formEditor.importSchema(schema);

      // then
      expect(formEditor.get('formFieldRegistry').getAll()).to.have.length(countComponents(schema));
    });

    it('should fail instantiation with import error', async function () {
      // given
      const schema = {
        type: 'default',
        components: [
          {
            type: 'unknown-component',
          },
        ],
      };

      let error;

      // when
      try {
        await bootstrapFormEditor({
          container,
          schema,
        });
      } catch (_error) {
        error = _error;
      }

      // then
      expect(error).to.exist;
      expect(error.message).to.eql('form field of type <unknown-component> not supported');
    });

    it('should fire <*.clear> before import', async function () {
      // given
      formEditor = new FormEditor();

      const importDoneSpy = spy();

      formEditor.on('import.done', importDoneSpy);

      await formEditor.importSchema(schema);

      // then
      expect(importDoneSpy).to.have.been.calledOnce;
    });

    it('should fire <import.done> after import success', async function () {
      // given
      formEditor = new FormEditor();

      const importDoneSpy = spy();

      formEditor.on('import.done', importDoneSpy);

      await formEditor.importSchema(schema);

      // then
      expect(importDoneSpy).to.have.been.calledOnce;
    });

    it('should fire <import.done> after import error', async function () {
      // given
      const schema = {
        type: 'default',
        components: [
          {
            type: 'unknown-component',
          },
        ],
      };

      formEditor = new FormEditor();

      const importDoneSpy = spy();

      formEditor.on('import.done', importDoneSpy);

      try {
        await formEditor.importSchema(schema);
      } catch (err) {
        // then
        expect(importDoneSpy).to.have.been.calledOnce;
        expect(importDoneSpy).to.have.been.calledWithMatch({ error: err, warnings: err.warnings });
      }
    });
  });

  it('should attach', async function () {
    // when
    await bootstrapFormEditor({
      schema,
    });

    // assume
    expect(formEditor._container.parentNode).not.to.exist;

    // when
    formEditor.attachTo(container);

    // then
    expect(formEditor._container.parentNode).to.exist;
  });

  it('should detach', async function () {
    // when
    await bootstrapFormEditor({
      container,
      schema,
    });

    // assume
    expect(formEditor._container.parentNode).to.exist;

    // when
    formEditor.detach();

    // then
    expect(formEditor._container.parentNode).not.to.exist;
  });

  it('#saveSchema', async function () {
    // given
    await bootstrapFormEditor({
      container,
      schema,
    });

    // when
    const exportedSchema = formEditor.saveSchema();

    // then
    const tagged = exportTagged(schema);
    expect(exportedSchema).to.eql(tagged);

    const exportedString = JSON.stringify(exportedSchema);
    expect(exportedString).not.to.contain('"_path"');
    expect(exportedString).not.to.contain('"_parent"');
  });

  it('#clear', async function () {
    // given
    await bootstrapFormEditor({
      container,
      schema,
    });

    const diagramClearSpy = spy(),
      formClearSpy = spy();

    formEditor.on('diagram.clear', diagramClearSpy);
    formEditor.on('form.clear', formClearSpy);

    // when
    formEditor.clear();

    // then
    expect(container.childNodes).not.to.be.empty;

    expect(diagramClearSpy).to.have.been.calledOnce;
    expect(formClearSpy).to.have.been.calledOnce;

    expect(formEditor.get('formFieldRegistry').getAll()).to.be.empty;
  });

  it('#destroy', async function () {
    // given
    await bootstrapFormEditor({
      container,
      schema,
    });

    const diagramDestroySpy = spy(),
      formDestroySpy = spy();

    formEditor.on('diagram.destroy', diagramDestroySpy);
    formEditor.on('form.destroy', formDestroySpy);

    // when
    formEditor.destroy();

    // then
    expect(container.childNodes).to.be.empty;

    expect(diagramDestroySpy).to.have.been.calledOnce;
    expect(formDestroySpy).to.have.been.calledOnce;
  });

  it('#on', async function () {
    // given
    await bootstrapFormEditor({
      container,
      schema,
    });

    const fooSpy = spy();

    // when
    formEditor.on('foo', fooSpy);

    formEditor._emit('foo');

    // then
    expect(fooSpy).to.have.been.calledOnce;
  });

  it('#off', async function () {
    // given
    await bootstrapFormEditor({
      container,
      schema,
    });

    const fooSpy = spy();

    formEditor.on('foo', fooSpy);

    formEditor._emit('foo');

    // when
    formEditor.off('foo', fooSpy);

    formEditor._emit('foo');

    // then
    expect(fooSpy).to.have.been.calledOnce;
  });

  describe('event emitting', function () {
    it('should emit <formEditor.rendered>', async function () {
      // given
      const spy = sinon.spy();

      formEditor = new FormEditor();

      const eventBus = formEditor.get('eventBus');

      eventBus.on('formEditor.rendered', spy);

      // when
      await act(async () => await formEditor.importSchema(schema));

      // then
      expect(spy).to.have.been.called;
    });
  });

  describe('export', function () {
    it('should expose schema', async function () {
      // given
      await bootstrapFormEditor({
        container,
        schema,
      });

      // when
      const exportedSchema = formEditor.saveSchema();

      // then
      expect(exportedSchema).to.eql(exportTagged(schema));

      const exportedString = JSON.stringify(exportedSchema);

      expect(exportedString).not.to.contain('"_path"');
      expect(exportedString).not.to.contain('"_parent"');
    });

    it('should expose custom exporter', async function () {
      // given
      const exporter = {
        name: 'Foo',
        version: 'bar',
      };

      await bootstrapFormEditor({
        container,
        schema,
        exporter,
      });

      // when
      const exportedSchema = formEditor.saveSchema();

      // then
      expect(exportedSchema).to.eql(exportTagged(schema, exporter));
    });

    it('should override custom exporter', async function () {
      // given
      const oldExporter = {
        name: 'Foo',
        version: 'bar',
      };

      const newExporter = {
        name: 'Baz',
        version: 'qux',
      };

      const taggedSchema = exportTagged(schema, oldExporter);

      await bootstrapFormEditor({
        container,
        schema: taggedSchema,
        exporter: newExporter,
      });

      // when
      const exportedSchema = formEditor.saveSchema();

      // then
      expect(exportedSchema.exporter).to.eql(newExporter);
      expect(exportedSchema).to.eql(exportTagged(schema, newExporter));
    });

    it('should generate ids', async function () {
      // assume
      expect(schemaNoIds.id).not.to.exist;

      // given
      await bootstrapFormEditor({
        container,
        schema: schemaNoIds,
      });

      // when
      const exportedSchema = formEditor.saveSchema();

      // then
      expect(exportedSchema.id).to.exist;

      for (const component of exportedSchema.components) {
        expect(component.id).to.exist;
      }
    });
  });

  it('should generate unique ID for every instance', async function () {
    // given
    const schema = {
      components: [
        {
          id: 'Text_1',
          type: 'textfield',
        },
      ],
      id: 'Form_1',
      type: 'default',
    };

    // when
    await bootstrapFormEditor({
      container,
      schema,
    });

    // then
    expect(formEditor._id).to.exist;
  });

  describe('palette', function () {
    const schema = {
      components: [
        {
          id: 'Text_1',
          text: 'Foo',
          type: 'text',
        },
      ],
      id: 'Form_1',
      type: 'default',
    };

    it('should provide palette module', async function () {
      // when
      await bootstrapFormEditor({
        container,
        schema,
      });

      expect(formEditor.get('palette')).to.exist;
    });

    it('should render palette per default', async function () {
      // when
      await bootstrapFormEditor({
        container,
        schema,
      });

      // then
      await waitFor(() => {
        const paletteContainer = domQuery('.fjs-palette-container', container);
        expect(paletteContainer).to.exist;
      });
    });

    it('should render palette on given container', async function () {
      // given
      const paletteParent = document.createElement('div');
      document.body.appendChild(paletteParent);

      // when
      await bootstrapFormEditor({
        container,
        schema,
        palette: {
          parent: paletteParent,
        },
      });

      // then
      await waitFor(() => {
        const paletteContainer = paletteParent.querySelector('.fjs-palette-container');
        expect(paletteContainer).to.exist;
      });

      // cleanup
      document.body.removeChild(paletteParent);
    });

    it('should theme palette rendered on given container', async function () {
      // given
      const paletteParent = document.createElement('div');
      document.body.appendChild(paletteParent);

      // when
      await bootstrapFormEditor({
        container,
        schema,
        palette: {
          parent: paletteParent,
        },
      });

      // then
      await waitFor(() => {
        const paletteContainer = paletteParent.querySelector('.fjs-palette-container');
        expect(paletteContainer.classList.contains('bio-theme-parent')).to.be.true;
      });

      // cleanup
      document.body.removeChild(paletteParent);
    });
  });

  describe('properties panel', function () {
    it('should provide propertiesPanel module', async function () {
      // when
      await bootstrapFormEditor({
        container,
        schema,
      });

      expect(formEditor.get('propertiesPanel')).to.exist;
    });

    it('should render propertiesPanel on given container', async function () {
      // given
      const propertiesParent = document.createElement('div');
      document.body.appendChild(propertiesParent);

      await bootstrapFormEditor({
        container,
        schema,
        propertiesPanel: {
          parent: propertiesParent,
        },
      });

      // when
      const propertiesContainer = domQuery('.fjs-properties-container', propertiesParent);

      // then
      expect(domQuery('.fjs-editor-properties-container', container)).to.not.exist;
      expect(propertiesContainer).to.exist;

      document.body.removeChild(propertiesParent);
    });

    describe('selection behavior', function () {
      const schema = {
        components: [
          {
            id: 'Text_1',
            text: 'Foo',
            type: 'text',
          },
        ],
        id: 'Form_1',
        type: 'default',
      };

      it('should show schema per default', async function () {
        // when
        await bootstrapFormEditor({
          container,
          schema,
        });

        // assume
        expect(formEditor.get('selection').get()).not.to.exist;

        // then
        await expectSelected('Form_1');
      });

      it('should update on selection changed', async function () {
        // given
        await bootstrapFormEditor({
          container,
          schema,
        });

        await expectSelected('Form_1');

        const text1 = formEditor.get('formFieldRegistry').get('Text_1');

        // when
        formEditor.get('selection').set(text1);

        await expectSelected('Text_1');

        // then
        expectSelected('Text_1');
      });

      it('should NOT scroll partly visible element on select', async function () {
        // given
        await bootstrapFormEditor({
          container,
          schema: {
            components: [
              ...[1, 2, 3, 4].map((index) => ({
                id: `Text_${index}`,
                text: `Text ${index}`,
                type: 'text',
              })),
              {
                id: 'Group_1',
                type: 'group',
                label: 'Group',
                components: [1, 2, 3, 4].map((index) => ({
                  id: `Textfield_${index}`,
                  key: `textfield${index}`,
                  label: `Textfield ${index}`,
                  type: 'textfield',
                })),
              },
            ],
            id: 'Form_1',
            type: 'default',
          },
        });

        const scrollContainer = container.querySelector('.fjs-form-container');
        const groupElement = container.querySelector('.fjs-element[data-id="Group_1"]');

        scrollContainer.style.height = '200px';

        // only the top of the group is visible
        scrollContainer.scrollTop +=
          groupElement.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().bottom + 40;

        const scrollTop = scrollContainer.scrollTop;

        // assume
        expect(groupElement.offsetHeight).to.be.above(scrollContainer.clientHeight);
        expect(scrollContainer.getBoundingClientRect().bottom - groupElement.getBoundingClientRect().top).to.be.closeTo(
          40,
          1,
        );

        // when
        await act(() => fireEvent.pointerDown(groupElement, { button: 0 }));

        // then
        await expectSelected('Group_1');

        expect(scrollContainer.scrollTop).to.eql(scrollTop);
      });

      it('should reveal element added via palette', async function () {
        // given
        await bootstrapFormEditor({
          container,
          schema: {
            components: [1, 2, 3, 4, 5, 6].map((index) => ({
              id: `Textfield_${index}`,
              key: `textfield${index}`,
              label: `Textfield ${index}`,
              type: 'textfield',
            })),
            id: 'Form_1',
            type: 'default',
          },
        });

        const formFieldRegistry = formEditor.get('formFieldRegistry');

        const scrollContainer = container.querySelector('.fjs-form-container');

        scrollContainer.style.height = '200px';

        const paletteEntry = container.querySelector('.fjs-palette-field[data-field-type="textfield"]');

        // when
        await act(() => fireEvent.click(paletteEntry, { detail: 0 }));

        // then
        const formField = formEditor.get('selection').get();

        expect(formField).to.exist;
        expect(formFieldRegistry.getForm().components).to.include(formField);

        await expectSelected(formField.id);

        const elementBounds = container
          .querySelector(`.fjs-element[data-id="${formField.id}"]`)
          .getBoundingClientRect();
        const scrollContainerBounds = scrollContainer.getBoundingClientRect();

        expect(scrollContainer.scrollTop).to.be.above(0);
        expect(elementBounds.top).to.be.at.least(scrollContainerBounds.top);
        expect(elementBounds.bottom).to.be.at.most(scrollContainerBounds.bottom);
      });

      it('should reveal element added via palette after pointer select of selected form', async function () {
        // given
        await bootstrapFormEditor({
          container,
          schema: {
            components: [1, 2, 3, 4, 5, 6].map((index) => ({
              id: `Textfield_${index}`,
              key: `textfield${index}`,
              label: `Textfield ${index}`,
              type: 'textfield',
            })),
            id: 'Form_1',
            type: 'default',
          },
        });

        const formFieldRegistry = formEditor.get('formFieldRegistry');

        const scrollContainer = container.querySelector('.fjs-form-container');

        scrollContainer.style.height = '200px';

        const root = getFieldNode('Form_1');

        // assume
        expect(formEditor.get('selection').get()).not.to.exist;

        await act(() => fireEvent.pointerDown(root, { button: 0 }));

        const paletteEntry = container.querySelector('.fjs-palette-field[data-field-type="textfield"]');

        // when
        await act(() => fireEvent.click(paletteEntry, { detail: 0 }));

        // then
        const formField = formEditor.get('selection').get();

        expect(formField).to.exist;
        expect(formFieldRegistry.getForm().components).to.include(formField);

        await expectSelected(formField.id);

        expect(scrollContainer.scrollTop).to.be.above(0);
      });

      it('should NOT scroll partly visible element on pointer select', async function () {
        // given
        await bootstrapFormEditor({
          container,
          schema: {
            components: [1, 2, 3, 4, 5, 6].map((index) => ({
              id: `Textfield_${index}`,
              key: `textfield${index}`,
              label: `Textfield ${index}`,
              type: 'textfield',
            })),
            id: 'Form_1',
            type: 'default',
          },
        });

        const scrollContainer = container.querySelector('.fjs-form-container');
        const element = container.querySelector('.fjs-element[data-id="Textfield_4"]');

        scrollContainer.style.height = '200px';

        // only the top of the form field is visible
        scrollContainer.scrollTop +=
          element.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().bottom + 20;

        const scrollTop = scrollContainer.scrollTop;

        // assume
        expect(element.offsetHeight).to.be.below(scrollContainer.clientHeight);
        expect(scrollContainer.getBoundingClientRect().bottom - element.getBoundingClientRect().top).to.be.closeTo(
          20,
          1,
        );

        // when
        await act(() => fireEvent.pointerDown(element, { button: 0 }));

        // then
        await expectSelected('Textfield_4');

        expect(scrollContainer.scrollTop).to.eql(scrollTop);
      });

      it('should NOT scroll element added via drop', async function () {
        // given
        await bootstrapFormEditor({
          container,
          schema: {
            components: [1, 2, 3, 4].map((index) => ({
              id: `Textfield_${index}`,
              key: `textfield${index}`,
              label: `Textfield ${index}`,
              type: 'textfield',
            })),
            id: 'Form_1',
            type: 'default',
          },
        });

        const scrollContainer = container.querySelector('.fjs-form-container');

        const target = getFieldNode('Textfield_2');

        // the drop target is visible, below it is not
        scrollContainer.style.height = `${target.getBoundingClientRect().bottom - scrollContainer.getBoundingClientRect().top + 10}px`;

        const position = below(target);

        // when
        drag(container.querySelector('.fjs-palette-field[data-field-type="textfield"]'), position);

        // then
        const formField = formEditor.get('selection').get();

        await expectSelected(formField.id);

        expect(formField.id).not.to.match(/^Textfield_/);

        // not revealed
        expect(scrollContainer.scrollTop).to.eql(0);
        expect(getFieldNode(formField.id).getBoundingClientRect().bottom).to.be.above(
          scrollContainer.getBoundingClientRect().bottom,
        );
      });

      it('should NOT scroll element moved via drop into another container', async function () {
        // given
        await bootstrapFormEditor({
          container,
          schema: {
            components: [
              {
                id: 'Textfield_1',
                key: 'textfield1',
                label: 'Textfield 1',
                type: 'textfield',
                layout: { row: 'Row_1' },
              },
              {
                id: 'Textfield_2',
                key: 'textfield2',
                label: 'Textfield 2',
                type: 'textfield',
                layout: { row: 'Row_1' },
              },
              {
                id: 'Group_1',
                label: 'Group 1',
                type: 'group',
                layout: { row: 'Row_2' },
                components: [{ id: 'Textfield_3', key: 'textfield3', label: 'Textfield 3', type: 'textfield' }],
              },
            ],
            id: 'Form_1',
            type: 'default',
          },
        });

        const formFieldRegistry = formEditor.get('formFieldRegistry');

        const scrollContainer = container.querySelector('.fjs-form-container');

        const target = getFieldNode('Textfield_3');

        // the drop target is visible, below it is not
        scrollContainer.style.height = `${target.getBoundingClientRect().bottom - scrollContainer.getBoundingClientRect().top + 10}px`;

        const position = below(target);

        // when
        drag(getFieldNode('Textfield_1'), position);

        // then
        await expectSelected('Textfield_1');

        expect(formFieldRegistry.get('Textfield_1')._parent).to.equal('Group_1');

        // not revealed
        expect(scrollContainer.scrollTop).to.eql(0);
        expect(getFieldNode('Textfield_1').getBoundingClientRect().bottom).to.be.above(
          scrollContainer.getBoundingClientRect().bottom,
        );
      });
    });

    describe('focus / blur events', function () {
      const schema = {
        components: [
          {
            id: 'Textfield_1',
            label: 'Foo',
            type: 'textfield',
          },
        ],
        id: 'Form_1',
        type: 'default',
      };

      it('should emit event on properties panel focus', async function () {
        // given
        await bootstrapFormEditor({
          schema,
          container,
        });

        const focusinSpy = sinon.spy();

        formEditor.on('propertiesPanel.focusin', focusinSpy);

        await expectSelected('Form_1');

        const textfield = formEditor.get('formFieldRegistry').get('Textfield_1');

        formEditor.get('selection').set(textfield);

        await expectSelected('Textfield_1');

        // open group to make entry focusable
        const group = await screen.getByText('General');
        fireEvent.click(group);

        const input = await screen.getByLabelText('Field label');

        // when
        input.focus();

        // then
        expect(focusinSpy).to.have.been.called;
      });

      it('should emit event on properties panel blur', async function () {
        // given
        await bootstrapFormEditor({
          schema,
          container,
        });

        const focusoutSpy = sinon.spy();

        formEditor.on('propertiesPanel.focusout', focusoutSpy);

        await expectSelected('Form_1');

        const textfield = formEditor.get('formFieldRegistry').get('Textfield_1');

        formEditor.get('selection').set(textfield);

        await expectSelected('Textfield_1');

        // open group to make entry focusable
        const group = await screen.getByText('General');
        fireEvent.click(group);

        const input = await screen.getByLabelText('Field label');

        input.focus();

        // when
        input.blur();

        // then
        expect(focusoutSpy).to.have.been.called;
      });
    });
  });

  describe('drag & drop', function () {
    it('should move form field below another', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      // when
      drag(getFieldNode('Radio_1'), below(getFieldNode('Checkbox_1')));

      // then
      expect(getComponentIds(formEditor)).to.eql([
        'Textfield_1',
        'Number_1',
        'Checkbox_1',
        'Radio_1',
        'Textfield_2',
        'Textarea_1',
        'Datetime_1',
      ]);

      expect(formEditor.get('selection').get()).to.equal(formFieldRegistry.get('Radio_1'));
    });

    it('should drop at release position', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      startDrag(getFieldNode('Radio_1'));
      moveDrag(below(getFieldNode('Textfield_2')));

      // when
      // released elsewhere, without moving there first
      endDrag(below(getFieldNode('Checkbox_1')));

      // then
      expect(getComponentIds(formEditor)).to.eql([
        'Textfield_1',
        'Number_1',
        'Checkbox_1',
        'Radio_1',
        'Textfield_2',
        'Textarea_1',
        'Datetime_1',
      ]);
    });

    it('should move form field to target without position', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const form = formEditor.get('formFieldRegistry').getForm();

      formEditor.on('move.move', 900, ({ context }) => {
        context.data.target = { parent: form };
      });

      // when
      drag(getFieldNode('Radio_1'), below(getFieldNode('Checkbox_1')));

      // then
      expect(getComponentIds(formEditor)).to.eql([
        'Textfield_1',
        'Number_1',
        'Checkbox_1',
        'Textfield_2',
        'Textarea_1',
        'Datetime_1',
        'Radio_1',
      ]);
    });

    it('should move form field in a single step', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const initialIds = getComponentIds(formEditor);

      drag(getFieldNode('Radio_1'), below(getFieldNode('Checkbox_1')));

      // when
      formEditor.get('commandStack').undo();

      // then
      expect(getComponentIds(formEditor)).to.eql(initialIds);
    });

    it('should move form field into the free space of a row', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      const rowNode = getRowParent(getFieldNode('Radio_1'));
      const bounds = rowNode.getBoundingClientRect();

      // when
      drag(getFieldNode('Datetime_1'), { clientX: bounds.right - 20, clientY: bounds.top + bounds.height / 2 });

      // then
      const radio = formFieldRegistry.get('Radio_1');
      const datetime = formFieldRegistry.get('Datetime_1');

      expect(datetime.layout.row).to.exist;
      expect(datetime.layout.row).to.equal(radio.layout.row);
    });

    it('should move form field beside a full width form field', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      const bounds = getFieldNode('Datetime_1').getBoundingClientRect();

      // right quarter, well away from the edge
      const offset = bounds.width * 0.15;

      // when
      drag(getFieldNode('Radio_1'), { clientX: bounds.right - offset, clientY: bounds.top + bounds.height / 2 });

      // then
      const datetime = formFieldRegistry.get('Datetime_1');
      const radio = formFieldRegistry.get('Radio_1');

      expect(radio.layout.row).to.equal(datetime.layout.row);
      expect(getComponentIds(formEditor).indexOf('Radio_1')).to.equal(
        getComponentIds(formEditor).indexOf('Datetime_1') + 1,
      );
    });

    it('should move form field after a full width form field, near its bottom border', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      const bounds = getFieldNode('Datetime_1').getBoundingClientRect();

      // right quarter, close to the bottom border
      const position = {
        clientX: bounds.right - bounds.width * 0.15,
        clientY: bounds.bottom - bounds.height * 0.1,
      };

      // when
      drag(getFieldNode('Textfield_1'), position);

      // then
      const datetime = formFieldRegistry.get('Datetime_1');
      const textfield = formFieldRegistry.get('Textfield_1');

      expect(textfield.layout.row).not.to.equal(datetime.layout.row);
      expect(getComponentIds(formEditor).slice(-3)).to.eql(['Datetime_1', 'Textfield_1', 'Radio_1']);
    });

    it('should move form field after a full width form field', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      const bounds = getFieldNode('Checkbox_1').getBoundingClientRect();

      // when
      drag(getFieldNode('Radio_1'), {
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height * 0.75,
      });

      // then
      const checkbox = formFieldRegistry.get('Checkbox_1');
      const radio = formFieldRegistry.get('Radio_1');

      expect(radio.layout.row).not.to.equal(checkbox.layout.row);
      expect(getComponentIds(formEditor)).to.eql([
        'Textfield_1',
        'Number_1',
        'Checkbox_1',
        'Radio_1',
        'Textfield_2',
        'Textarea_1',
        'Datetime_1',
      ]);
    });

    it('should move form field into a new row, below the last row', async function () {
      // given
      container.style.height = '2000px';

      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      const rowNodes = [...container.querySelectorAll('.fjs-layout-row')].filter(
        (rowNode) => !rowNode.parentElement.closest('.fjs-layout-row'),
      );
      const lastRowNode = rowNodes[rowNodes.length - 1];

      const rowBounds = lastRowNode.getBoundingClientRect();
      const fieldBounds = lastRowNode.querySelector('.fjs-element').getBoundingClientRect();

      // empty canvas below the last row, within the viewport
      const position = {
        clientX: rowBounds.left + rowBounds.width * 0.75,
        clientY: (rowBounds.bottom + window.innerHeight) / 2,
      };

      // assume
      // rows are not stretched to fill the canvas
      expect(rowBounds.height).to.be.below(fieldBounds.height + 50);
      expect(position.clientY).to.be.above(rowBounds.bottom + 50);

      // when
      drag(getFieldNode('Textfield_1'), position);

      // then
      const textfield = formFieldRegistry.get('Textfield_1');

      const rowIds = formEditor
        .getSchema()
        .components.filter((component) => component.id !== 'Textfield_1')
        .map((component) => component.layout.row);

      expect(rowIds).not.to.include(textfield.layout.row);
      expect(getComponentIds(formEditor).slice(-1)).to.eql(['Textfield_1']);
    });

    it('should move form field into group', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaGroup, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      // when
      drag(getFieldNode('Textfield_1'), below(getFieldNode('Textfield_2')));

      // then
      expect(formFieldRegistry.get('Textfield_1')._parent).to.equal('Group_1');
    });

    it('should NOT drop on a full row', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const initialIds = getComponentIds(formEditor);

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      const numberNode = getFieldNode('Number_1');
      const bounds = numberNode.getBoundingClientRect();

      const dragging = formEditor.get('dragging');

      // when
      const position = { clientX: bounds.right - 2, clientY: bounds.top + bounds.height / 2 };

      startDrag(getFieldNode('Datetime_1'));
      moveDrag(position);

      // then
      expect(dragging.getContext().data.result).to.include({ allowed: false });
      expect(container.querySelector('.fjs-editor-drag-hint').textContent).not.to.be.empty;
      expect(container.querySelector('.fjs-editor-drop-line-error')).to.exist;

      // when
      endDrag(position);

      // then
      expect(getComponentIds(formEditor)).to.eql(initialIds);
      expect(formFieldRegistry.get('Datetime_1').layout.row).to.equal('Row_4');
    });

    describe('selection', function () {
      function isOutlined(id) {
        const node = getFieldNode(id);
        const tag = node.querySelector(':scope > .fjs-editor-tag');

        return (
          getComputedStyle(node, '::before').boxShadow !== 'none' && !!tag && getComputedStyle(tag).display !== 'none'
        );
      }

      async function select(id) {
        formEditor.get('selection').set(formEditor.get('formFieldRegistry').get(id));

        await expectSelected(id);
      }

      it('should hide while dragging', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const dragging = formEditor.get('dragging');

        await select('Textfield_1');

        // assume
        expect(isOutlined('Textfield_1')).to.be.true;

        // when
        startDrag(container.querySelector('.fjs-palette-field[data-field-type="textfield"]'));

        // then
        expect(dragging.getContext().data.target).not.to.exist;
        expect(isOutlined('Textfield_1')).to.be.false;

        // when
        const position = below(getFieldNode('Datetime_1'));

        moveDrag(position);

        // then
        expect(dragging.getContext().data.target).to.exist;
        expect(isOutlined('Textfield_1')).to.be.false;

        // when
        endDrag(position);

        // then
        const selected = formEditor.get('selection').get();

        expect(selected).to.include({ type: 'textfield' });
        expect(selected.id).not.to.equal('Textfield_1');

        await expectSelected(selected.id);

        expect(isOutlined(selected.id)).to.be.true;
      });

      it('should show again on cancel', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        await select('Textfield_1');

        startDrag(container.querySelector('.fjs-palette-field[data-field-type="textfield"]'));
        moveDrag(below(getFieldNode('Datetime_1')));

        // assume
        expect(isOutlined('Textfield_1')).to.be.false;

        // when
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

        endDrag();

        // then
        expect(formEditor.get('selection').get().id).to.equal('Textfield_1');
        expect(isOutlined('Textfield_1')).to.be.true;
      });
    });

    it('should create form field from palette', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      const paletteEntry = container.querySelector('.fjs-palette-field[data-field-type="textfield"]');

      // when
      drag(paletteEntry, below(getFieldNode('Datetime_1')));

      // then
      expect(formFieldRegistry.getAll()).to.have.length(9);

      const selected = formEditor.get('selection').get();

      expect(selected).to.include({ type: 'textfield' });
      expect(getComponentIds(formEditor).indexOf(selected.id)).to.equal(
        getComponentIds(formEditor).indexOf('Datetime_1') + 1,
      );
    });

    describe('pages', function () {
      const singlePageSchema = {
        id: 'Form_1',
        type: 'default',
        components: [
          { id: 'Textfield_1', type: 'textfield', key: 'name', layout: { row: 'Row_1' } },
          { id: 'Textfield_2', type: 'textfield', key: 'email', layout: { row: 'Row_2' } },
          { id: 'Textfield_3', type: 'textfield', key: 'phone', layout: { row: 'Row_2' } },
        ],
      };

      const pagedSchema = {
        id: 'Form_1',
        type: 'default',
        components: [
          { id: 'Page_1', type: 'page', components: [{ id: 'Textfield_1', type: 'textfield', key: 'name' }] },
          { id: 'Page_2', type: 'page', components: [{ id: 'Textfield_2', type: 'textfield', key: 'email' }] },
        ],
      };

      const getPageEntry = () => container.querySelector('.fjs-palette-field[data-field-type="page"]');

      const round = ({ left, top, right, bottom }) => [left, top, right, bottom].map(Math.round);

      const getInputs = () =>
        ['Textfield_1', 'Textfield_2', 'Textfield_3'].map((id) =>
          round(getFieldNode(id).querySelector('input').getBoundingClientRect()),
        );

      /**
       * @param {Element} frame
       */
      function getLayout(frame) {
        const label = frame.querySelector(':scope > label');

        return {
          frame: round(frame.getBoundingClientRect()),
          label: { text: label.textContent, bounds: round(label.getBoundingClientRect()) },
          inputs: getInputs(),
        };
      }

      /**
       * @return the page the preview shows, if any
       */
      function getEnclosePreview() {
        return container.querySelector('.fjs-editor-enclosing-page > .fjs-form-field-grouplike');
      }

      function expectAccent(frame) {
        const accent = getComputedStyle(container.querySelector('.fjs-editor-container')).getPropertyValue(
          '--color-editor-drop-line',
        );

        const probe = document.createElement('div');
        probe.style.color = accent;
        container.appendChild(probe);

        const color = getComputedStyle(probe).color;

        probe.remove();

        expect(getComputedStyle(frame).outlineColor).to.equal(color);
      }

      it('should preview enclosing form content', async function () {
        // given
        await bootstrapFormEditor({ schema: singlePageSchema, container });

        // when
        startDrag(getPageEntry());
        await act(() => moveDrag(center(getFieldNode('Textfield_2'))));

        // then
        const preview = getEnclosePreview();

        expect(preview).to.exist;
        expectAccent(preview);

        // the form content, in the page
        expect(preview.querySelectorAll('.fjs-editor-field[data-id^="Textfield"]')).to.have.length(3);

        // enclosing in place of a line
        expect(container.querySelector('.fjs-editor-drop-line')).not.to.exist;
        expect(getComputedStyle(container.querySelector('.fjs-editor-ghost')).display).not.to.equal('none');

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      });

      it('should enclose form content as previewed', async function () {
        // given
        await bootstrapFormEditor({ schema: singlePageSchema, container });

        startDrag(getPageEntry());
        await act(() => moveDrag(center(getFieldNode('Textfield_2'))));

        const preview = getLayout(getEnclosePreview());

        // when
        await act(() => endDrag(center(getFieldNode('Textfield_2'))));

        // then
        const [page, ...rest] = formEditor.getSchema().components;

        expect(rest).to.be.empty;
        expect(page.type).to.equal('page');
        expect(page.components.map(({ id }) => id)).to.eql(['Textfield_1', 'Textfield_2', 'Textfield_3']);

        await waitFor(() => expect(getFieldNode(page.id)).to.exist);

        expect(getEnclosePreview()).not.to.exist;

        // preview shows the page as created
        expect(preview).to.eql(getLayout(getFieldNode(page.id).querySelector('.fjs-form-field-grouplike')));
      });

      it('should keep enclosed form content in place, partly scrolled out of view', async function () {
        // given
        await bootstrapFormEditor({ schema: singlePageSchema, container });

        const scrollContainer = container.querySelector('.fjs-form-container');

        startDrag(getPageEntry());
        await act(() => moveDrag(center(getFieldNode('Textfield_1'))));

        const { bottom } = getEnclosePreview().getBoundingClientRect();

        // cut off the bottom of the page
        container.style.height = `${container.clientHeight - (scrollContainer.getBoundingClientRect().bottom - bottom) - 20}px`;

        const preview = getLayout(getEnclosePreview());

        // assume
        expect(getEnclosePreview().getBoundingClientRect().bottom).to.be.above(
          scrollContainer.getBoundingClientRect().bottom,
        );

        // when
        await act(() => endDrag(center(getFieldNode('Textfield_1'))));

        // then
        const [page] = formEditor.getSchema().components;

        await waitFor(() => expect(getFieldNode(page.id)).to.exist);

        expect(formEditor.get('selection').get().id).to.equal(page.id);
        expect(scrollContainer.scrollTop).to.equal(0);
        expect(getLayout(getFieldNode(page.id).querySelector('.fjs-form-field-grouplike'))).to.eql(preview);
      });

      it('should keep selected form field, partly scrolled out of view, while previewing', async function () {
        // given
        await bootstrapFormEditor({ schema: singlePageSchema, container });

        const scrollContainer = container.querySelector('.fjs-form-container');

        await act(() => formEditor.get('selection').set(formEditor.get('formFieldRegistry').get('Textfield_3')));

        const field = getFieldNode('Textfield_3');

        // cut off the bottom of the selected form field
        container.style.height = `${container.clientHeight - (scrollContainer.getBoundingClientRect().bottom - field.getBoundingClientRect().bottom) - 20}px`;

        const scrollTop = scrollContainer.scrollTop;

        // assume
        expect(field.getBoundingClientRect().bottom).to.be.above(scrollContainer.getBoundingClientRect().bottom);
        expect(document.activeElement).to.equal(field);

        // when
        startDrag(getPageEntry());
        await act(() => moveDrag(center(getFieldNode('Textfield_1'))));

        // then
        expect(getEnclosePreview()).to.exist;
        expect(getFieldNode('Textfield_3')).to.equal(field);
        expect(document.activeElement).to.equal(field);
        expect(scrollContainer.scrollTop).to.equal(scrollTop);

        // when
        await act(() =>
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })),
        );

        endDrag();

        // then
        expect(getEnclosePreview()).not.to.exist;
        expect(getFieldNode('Textfield_3')).to.equal(field);
        expect(document.activeElement).to.equal(field);
        expect(scrollContainer.scrollTop).to.equal(scrollTop);
      });

      it('should cancel on <Escape>', async function () {
        // given
        await bootstrapFormEditor({ schema: singlePageSchema, container });

        startDrag(getPageEntry());
        await act(() => moveDrag(center(getFieldNode('Textfield_2'))));

        // when
        await act(() =>
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })),
        );

        endDrag();

        // then
        expect(getEnclosePreview()).not.to.exist;
        expect(formEditor.get('commandStack').canUndo()).to.be.false;
        expect(getComponentIds(formEditor)).to.eql(['Textfield_1', 'Textfield_2', 'Textfield_3']);
      });

      it('should cancel when dropped elsewhere', async function () {
        // given
        await bootstrapFormEditor({ schema: singlePageSchema, container });

        startDrag(getPageEntry());
        await act(() => moveDrag(center(getFieldNode('Textfield_2'))));

        // when
        await act(() => moveDrag(center(getPageEntry())));
        await act(() => endDrag(center(getPageEntry())));

        // then
        expect(getEnclosePreview()).not.to.exist;
        expect(formEditor.get('commandStack').canUndo()).to.be.false;
        expect(getComponentIds(formEditor)).to.eql(['Textfield_1', 'Textfield_2', 'Textfield_3']);
      });

      it('should place page before page, hovering its content', async function () {
        // given
        await bootstrapFormEditor({ schema: pagedSchema, container });

        const input = getFieldNode('Textfield_1').getBoundingClientRect();

        // when
        startDrag(getPageEntry());
        moveDrag({ clientX: input.left + 10, clientY: input.top + 10 });

        // then
        // not into the page, but next to it
        expect(getEnclosePreview()).not.to.exist;
        expect(container.querySelector('.fjs-editor-drop-line')).to.exist;
        expect(container.querySelector('.fjs-editor-drop-line-error')).not.to.exist;

        // when
        endDrag({ clientX: input.left + 10, clientY: input.top + 10 });

        // then

        const ids = getComponentIds(formEditor);

        expect(ids).to.have.length(3);
        expect(ids.slice(1)).to.eql(['Page_1', 'Page_2']);
      });

      it('should place page after page, hovering its content', async function () {
        // given
        await bootstrapFormEditor({ schema: pagedSchema, container });

        // when
        drag(getPageEntry(), below(getFieldNode('Textfield_2')));

        // then
        const ids = getComponentIds(formEditor);

        expect(ids).to.have.length(3);
        expect(ids.slice(0, 2)).to.eql(['Page_1', 'Page_2']);
      });

      it('should NOT add form field on palette keyboard activation', async function () {
        // given
        await bootstrapFormEditor({ schema: pagedSchema, container });

        const selection = formEditor.get('selection');

        selection.set(formEditor.get('formFieldRegistry').get('Textfield_1'));

        const paletteEntry = container.querySelector('.fjs-palette-field[data-field-type="textfield"]');

        // when
        // activated via <Enter> or <Space>
        dispatchMouseEvent(paletteEntry, 'click', { detail: 0 });

        // then
        // the end of a multi-page form only takes pages
        expect(formEditor.get('commandStack').canUndo()).to.be.false;
        expect(selection.get()).to.include({ id: 'Textfield_1' });
      });

      it('should add page on palette keyboard activation', async function () {
        // given
        await bootstrapFormEditor({ schema: pagedSchema, container });

        // when
        dispatchMouseEvent(getPageEntry(), 'click', { detail: 0 });

        // then
        const selected = formEditor.get('selection').get();

        expect(selected).to.include({ type: 'page' });
        expect(getComponentIds(formEditor).slice(0, 3)).to.eql(['Page_1', 'Page_2', selected.id]);
      });

      it('should NOT add form field below last page', async function () {
        // given
        await bootstrapFormEditor({ schema: pagedSchema, container });

        const lastPage = getFieldNode('Page_2').getBoundingClientRect();
        const position = { clientX: lastPage.left + lastPage.width / 2, clientY: lastPage.bottom + 20 };

        // when
        startDrag(container.querySelector('.fjs-palette-field[data-field-type="textfield"]'));
        moveDrag(position);

        // then
        expect(container.querySelector('.fjs-editor-drop-line-error')).to.exist;

        // when
        endDrag(position);

        // then
        expect(formEditor.get('commandStack').canUndo()).to.be.false;
      });

      it('should NOT add form field between pages', async function () {
        // given
        await bootstrapFormEditor({ schema: pagedSchema, container });

        const firstPage = getFieldNode('Page_1').getBoundingClientRect();

        // when
        drag(container.querySelector('.fjs-palette-field[data-field-type="textfield"]'), {
          clientX: firstPage.left + firstPage.width / 2,
          clientY: firstPage.bottom + 1,
        });

        // then
        expect(formEditor.get('commandStack').canUndo()).to.be.false;
      });

      describe('context pad', function () {
        async function openTypePicker(id, action) {
          const formFieldRegistry = formEditor.get('formFieldRegistry');

          await act(() => formEditor.get('selection').set(formFieldRegistry.get(id)));

          await act(() => fireEvent.click(container.querySelector(`.fjs-context-pad-item[data-action="${action}"]`)));
        }

        const getTypeEntry = (type) => container.querySelector(`.fjs-editor-type-picker [data-field-type="${type}"]`);

        it('should NOT offer page below form field', async function () {
          // given
          await bootstrapFormEditor({ schema: singlePageSchema, container });

          // when
          await openTypePicker('Textfield_1', 'add-below');

          // then
          expect(getTypeEntry('textfield')).to.exist;
          expect(getTypeEntry('page')).not.to.exist;
        });

        it('should offer page below page', async function () {
          // given
          await bootstrapFormEditor({ schema: pagedSchema, container });

          // when
          await openTypePicker('Page_1', 'add-below');

          // then
          expect(getTypeEntry('page')).to.exist;
        });
      });

      describe('form actions', function () {
        const actionsField = {
          id: 'Actions_1',
          type: 'actions',
          layout: { row: 'Row_actions' },
          components: [{ id: 'Button_1', type: 'button', action: 'submit', label: 'Submit' }],
        };

        // activated via <Enter> or <Space>
        const activatePaletteEntry = (type) => {
          dispatchMouseEvent(container.querySelector(`.fjs-palette-field[data-field-type="${type}"]`), 'click', {
            detail: 0,
          });
        };

        const getRootTypes = () => formEditor.getSchema().components.map(({ type }) => type);

        it('should keep form actions out of the enclosing preview', async function () {
          // given
          await bootstrapFormEditor({
            schema: { ...singlePageSchema, components: [...singlePageSchema.components, actionsField] },
            container,
          });

          // when
          startDrag(getPageEntry());
          await act(() => moveDrag(center(getFieldNode('Textfield_2'))));

          // then
          const preview = getEnclosePreview();

          expect(preview).to.exist;
          expect(preview.querySelectorAll('.fjs-editor-field[data-id^="Textfield"]')).to.have.length(3);
          expect(getFieldNode('Actions_1').getClientRects()).to.have.length(0);

          // when
          await act(() => endDrag(center(getFieldNode('Textfield_2'))));

          // then
          expect(getRootTypes()).to.eql(['page', 'actions']);

          await waitFor(() => expect(getFieldNode('Actions_1').getClientRects()).to.have.length(1));
        });

        it('should drop form actions at the pointer, last', async function () {
          // given
          await bootstrapFormEditor({ schema: singlePageSchema, container });

          const entry = container.querySelector('.fjs-palette-field[data-field-type="actions"]');

          // when
          startDrag(entry);
          await act(() => moveDrag(below(getFieldNode('Textfield_3'))));
          await act(() => endDrag(below(getFieldNode('Textfield_3'))));

          // then
          expect(getRootTypes()).to.eql(['textfield', 'textfield', 'textfield', 'actions']);
        });

        it('should NOT drop form actions between form fields', async function () {
          // given
          await bootstrapFormEditor({ schema: singlePageSchema, container });

          const entry = container.querySelector('.fjs-palette-field[data-field-type="actions"]');

          // when
          startDrag(entry);
          await act(() => moveDrag(below(getFieldNode('Textfield_1'))));
          await act(() => endDrag(below(getFieldNode('Textfield_1'))));

          // then
          expect(getRootTypes()).to.eql(['textfield', 'textfield', 'textfield']);
        });

        it('should add and select form actions on palette keyboard activation', async function () {
          // given
          await bootstrapFormEditor({ schema: pagedSchema, container });

          // when
          activatePaletteEntry('actions');

          // then
          const actions = formEditor.get('formFieldRegistry').getForm().components.at(-1);

          expect(getRootTypes()).to.eql(['page', 'page', 'actions']);
          expect(actions.components.map(({ action }) => action)).to.eql(['previous', 'next', 'submit']);
          expect(formEditor.get('selection').get()).to.equal(actions);
        });

        it('should NOT add second form actions on palette keyboard activation', async function () {
          // given
          await bootstrapFormEditor({
            schema: { ...singlePageSchema, components: [...singlePageSchema.components, actionsField] },
            container,
          });

          // when
          activatePaletteEntry('actions');

          // then
          expect(getRootTypes()).to.eql(['textfield', 'textfield', 'textfield', 'actions']);
        });

        it('should lay out buttons by their labels, wrapping', async function () {
          // given
          container.style.width = '1400px';

          const labels = ['Back', 'Save as draft for later', 'Discard all changes', 'Continue', 'Submit the form'];

          await bootstrapFormEditor({
            schema: {
              ...singlePageSchema,
              components: [
                ...singlePageSchema.components,
                {
                  ...actionsField,
                  components: labels.map((label, index) => ({
                    id: `Button_${index}`,
                    type: 'button',
                    action: 'submit',
                    label,
                    layout: { row: 'Row_buttons' },
                  })),
                },
              ],
            },
            container,
          });

          // then
          const actions = getFieldNode('Actions_1').querySelector('.fjs-form-field-actions').getBoundingClientRect();
          const rects = labels.map((_, index) =>
            getFieldNode(`Button_${index}`).querySelector('button').getBoundingClientRect(),
          );

          // natural widths, side by side
          expect(rects[1].left).to.be.above(rects[0].right);
          expect(rects[1].top).to.eql(rects[0].top);

          // wrapping, aligned to the start
          expect(rects.at(-1).top).to.be.above(rects[0].top);
          expect(Math.min(...rects.map(({ left }) => left))).to.eql(rects[0].left);

          // never beyond the container
          rects.forEach((rect) => expect(rect.right).to.be.at.most(actions.right));
        });
      });
    });

    describe('palette click', function () {
      function clickEntry(type) {
        const paletteEntry = container.querySelector(`.fjs-palette-field[data-field-type="${type}"]`);

        dispatchMouseEvent(paletteEntry, 'click', { detail: 1, ...center(paletteEntry) });
      }

      it('should place form field on next click', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const formFieldRegistry = formEditor.get('formFieldRegistry');

        const dragging = formEditor.get('dragging');

        const position = below(getFieldNode('Datetime_1'));

        // when
        clickEntry('textfield');
        moveDrag(position);

        // assume
        expect(dragging.isActive()).to.be.true;
        expect(container.querySelector('.fjs-editor-ghost')).to.exist;
        expect(container.querySelector('.fjs-editor-drop-line')).to.exist;

        // when
        dispatchMouseEvent(getFieldNode('Datetime_1'), 'click', { detail: 1, ...position });

        // then
        expect(dragging.isActive()).to.be.false;
        expect(container.querySelector('.fjs-editor-ghost')).not.to.exist;
        expect(formFieldRegistry.getAll()).to.have.length(9);

        const selected = formEditor.get('selection').get();

        expect(selected).to.include({ type: 'textfield' });
        expect(getComponentIds(formEditor).indexOf(selected.id)).to.equal(
          getComponentIds(formEditor).indexOf('Datetime_1') + 1,
        );
      });

      it('should place form field on tap', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const formFieldRegistry = formEditor.get('formFieldRegistry');

        const position = below(getFieldNode('Datetime_1'));

        // when
        clickEntry('textfield');

        // no pointer moves in between
        dispatchPointerEvent(getFieldNode('Datetime_1'), 'pointerdown', { pointerType: 'touch', ...position });
        dispatchMouseEvent(getFieldNode('Datetime_1'), 'click', { detail: 1, ...position });

        // then
        expect(formFieldRegistry.getAll()).to.have.length(9);

        const selected = formEditor.get('selection').get();

        expect(getComponentIds(formEditor).indexOf(selected.id)).to.equal(
          getComponentIds(formEditor).indexOf('Datetime_1') + 1,
        );
      });

      it('should cancel on <Escape>', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const initialIds = getComponentIds(formEditor);

        const dragging = formEditor.get('dragging');

        clickEntry('textfield');
        moveDrag(below(getFieldNode('Datetime_1')));

        // when
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

        // then
        expect(dragging.isActive()).to.be.false;
        expect(container.querySelector('.fjs-editor-ghost')).not.to.exist;
        expect(getComponentIds(formEditor)).to.eql(initialIds);
      });

      it('should cancel on rejected click', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const initialIds = getComponentIds(formEditor);

        const dragging = formEditor.get('dragging');

        const bounds = getFieldNode('Number_1').getBoundingClientRect();

        const position = { clientX: bounds.right - 2, clientY: bounds.top + bounds.height / 2 };

        clickEntry('textfield');
        moveDrag(position);

        // assume
        expect(dragging.getContext().data.result).to.include({ allowed: false });

        // when
        dispatchMouseEvent(getFieldNode('Number_1'), 'click', { detail: 1, ...position });

        // then
        expect(dragging.isActive()).to.be.false;
        expect(getComponentIds(formEditor)).to.eql(initialIds);
      });

      it('should cancel on outside click, without consuming it', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const initialIds = getComponentIds(formEditor);

        const dragging = formEditor.get('dragging');

        const outside = document.createElement('button');

        container.appendChild(outside);

        const clickSpy = spy();

        outside.addEventListener('click', clickSpy);

        clickEntry('textfield');
        moveDrag(below(getFieldNode('Datetime_1')));

        // when
        dispatchPointerEvent(outside, 'pointerdown', center(outside));
        dispatchMouseEvent(outside, 'click', { detail: 1, ...center(outside) });

        // then
        expect(dragging.isActive()).to.be.false;
        expect(container.querySelector('.fjs-editor-ghost')).not.to.exist;
        expect(clickSpy).to.have.been.calledOnce;
        expect(getComponentIds(formEditor)).to.eql(initialIds);
      });
    });

    it('should append form field on palette keyboard activation', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      formEditor.get('selection').set(formFieldRegistry.get('Number_1'));

      const paletteEntry = container.querySelector('.fjs-palette-field[data-field-type="textfield"]');

      // when
      paletteEntry.focus();

      // activated via <Enter> or <Space>
      dispatchMouseEvent(paletteEntry, 'click', { detail: 0 });

      // then
      const selected = formEditor.get('selection').get();

      expect(selected).to.include({ type: 'textfield' });
      expect(getComponentIds(formEditor).at(-1)).to.equal(selected.id);

      await waitFor(() => {
        expect(document.activeElement).to.equal(getFieldNode(selected.id));
      });
    });

    it('should NOT append form field on palette keyboard activation if disallowed', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const initialIds = getComponentIds(formEditor);

      // veto before form rules allow it
      formEditor.on('commandStack.formField.add.canExecute', 2000, () => false);

      const paletteEntry = container.querySelector('.fjs-palette-field[data-field-type="textfield"]');

      // when
      dispatchMouseEvent(paletteEntry, 'click', { detail: 0 });

      // then
      expect(getComponentIds(formEditor)).to.eql(initialIds);
      expect(formEditor.get('dragging').isActive()).to.be.false;
    });

    it('should cancel on <Escape>', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const initialIds = getComponentIds(formEditor);

      const dragging = formEditor.get('dragging');

      startDrag(getFieldNode('Radio_1'));
      moveDrag(below(getFieldNode('Checkbox_1')));

      // assume
      expect(dragging.isActive()).to.be.true;

      // when
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

      endDrag();

      // then
      expect(dragging.isActive()).to.be.false;
      expect(container.querySelector('.fjs-editor-ghost')).not.to.exist;
      expect(container.querySelector('.fjs-editor-drop-line')).not.to.exist;
      expect(getComponentIds(formEditor)).to.eql(initialIds);
    });

    it('should cancel on command', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const dragging = formEditor.get('dragging');
      const formFieldRegistry = formEditor.get('formFieldRegistry');

      startDrag(getFieldNode('Radio_1'));
      moveDrag(below(getFieldNode('Checkbox_1')));

      // when
      formEditor.get('modeling').removeFormField(formFieldRegistry.get('Radio_1'));

      // then
      expect(dragging.isActive()).to.be.false;
      expect(container.querySelector('.fjs-editor-ghost')).not.to.exist;

      // when
      const initialIds = getComponentIds(formEditor);

      endDrag(below(getFieldNode('Checkbox_1')));

      // then
      expect(getComponentIds(formEditor)).to.eql(initialIds);
    });

    it('should ignore other pointers', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const dragging = formEditor.get('dragging');

      const position = below(getFieldNode('Checkbox_1'));

      startDrag(getFieldNode('Radio_1'));
      moveDrag(position);

      // when
      dispatchPointerEvent(document, 'pointermove', { pointerId: 1, clientX: 0, clientY: 0 });
      dispatchPointerEvent(document, 'pointerup', { pointerId: 1 });
      dispatchPointerEvent(document, 'pointercancel', { pointerId: 1 });

      // then
      expect(dragging.isActive()).to.be.true;
      expect(dragging.getContext().pointer).to.eql({ x: position.clientX, y: position.clientY });

      endDrag(position);

      expect(dragging.isActive()).to.be.false;
    });

    it('should NOT start below threshold', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const dragging = formEditor.get('dragging');

      const node = getFieldNode('Radio_1');
      const { clientX, clientY } = center(node);

      // when
      dispatchPointerEvent(node, 'pointerdown', { clientX, clientY });
      dispatchPointerEvent(document, 'pointermove', { clientX: clientX + 2, clientY });

      // then
      expect(dragging.isActive()).to.be.false;

      endDrag();
    });

    it('should fire <drag.start> and <drag.end>', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const startSpy = spy(),
        endSpy = spy();

      formEditor.on('drag.start', startSpy);
      formEditor.on('drag.end', endSpy);

      // when
      drag(getFieldNode('Radio_1'), below(getFieldNode('Checkbox_1')));

      // then
      expect(startSpy).to.have.been.calledOnce;
      expect(endSpy).to.have.been.calledOnce;

      const { context } = startSpy.args[0][0];

      expect(context.data.formField.id).to.equal('Radio_1');
    });

    describe('lifecycle', function () {
      const TYPES = ['start', 'move', 'end', 'cancel', 'cleanup'];

      function recordEvents(prefix) {
        const events = [];

        TYPES.forEach((type) => {
          formEditor.on(`${prefix}.${type}`, ({ context }) => {
            if (events[events.length - 1] !== type) {
              events.push(type);
            }

            expect(context.prefix).to.equal(prefix);
          });
        });

        return events;
      }

      it('should fire <move.*> on completed move', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const events = recordEvents('move');

        // when
        drag(getFieldNode('Radio_1'), below(getFieldNode('Checkbox_1')));

        // then
        expect(events).to.eql(['start', 'move', 'end', 'cleanup']);
      });

      it('should fire <move.cancel> on <Escape>', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const events = recordEvents('move');

        startDrag(getFieldNode('Radio_1'));
        moveDrag(below(getFieldNode('Checkbox_1')));

        // when
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

        endDrag();

        // then
        expect(events).to.eql(['start', 'move', 'cancel', 'cleanup']);
      });

      it('should fire <create.*> on create', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const events = recordEvents('create');

        // when
        drag(
          container.querySelector('.fjs-palette-field[data-field-type="textfield"]'),
          below(getFieldNode('Checkbox_1')),
        );

        // then
        expect(events).to.eql(['start', 'move', 'end', 'cleanup']);
      });
    });
  });

  describe('placement preview', function () {
    let form, placementPreview;

    beforeEach(async function () {
      await bootstrapFormEditor({ schema: schemaRows, container });

      form = formEditor.get('formFieldRegistry').getForm();
      placementPreview = formEditor.get('placementPreview');
    });

    function getLines() {
      return Array.from(container.querySelectorAll('.fjs-editor-drop-line'));
    }

    it('should show most recent request', function () {
      // given
      placementPreview.show('a', { parent: form, position: { kind: 'row', index: 0 } });

      const top = getLines()[0].style.top;

      // when
      placementPreview.show('b', { parent: form, position: { kind: 'row', index: 2 } });

      // then
      expect(getLines()).to.have.length(1);
      expect(getLines()[0].style.top).not.to.equal(top);
    });

    it('should show new last row without index', function () {
      // given
      placementPreview.show('a', { parent: form, position: { kind: 'row', index: Infinity } });

      const top = getLines()[0].style.top;

      // when
      placementPreview.show('a', { parent: form, position: { kind: 'row' } });

      // then
      expect(getLines()).to.have.length(1);
      expect(getLines()[0].style.top).to.equal(top);
    });

    it('should restore previous request on clear', function () {
      // given
      placementPreview.show('a', { parent: form, position: { kind: 'row', index: 0 } });

      const top = getLines()[0].style.top;

      placementPreview.show('b', { parent: form, position: { kind: 'row', index: 2 } });

      // when
      placementPreview.clear('b');

      // then
      expect(getLines()).to.have.length(1);
      expect(getLines()[0].style.top).to.equal(top);

      // when
      placementPreview.clear('a');

      // then
      expect(getLines()).to.be.empty;
    });

    it('should keep other request on clear', function () {
      // given
      placementPreview.show('a', { parent: form, position: { kind: 'row', index: 0 } });

      const top = getLines()[0].style.top;

      placementPreview.show('b', { parent: form, position: { kind: 'row', index: 2 } });

      // when
      placementPreview.clear('a');

      // then
      expect(getLines()).to.have.length(1);
      expect(getLines()[0].style.top).not.to.equal(top);
    });

    it('should let listener show the outcome instead', function () {
      // given
      const formFields = [{ type: 'textfield' }];

      const spy = sinon.spy(() => false);

      formEditor.get('eventBus').on('placementPreview.update', 1500, spy);

      // when
      placementPreview.show('a', { parent: form, position: { kind: 'row', index: 0 } }, { formFields });

      // then
      expect(spy).to.have.been.calledOnce;
      expect(spy.firstCall.args[0].request.options.formFields).to.equal(formFields);
      expect(getLines()).to.be.empty;
    });
  });

  describe('selection tag', function () {
    function getTag(id) {
      return getFieldNode(id).querySelector(':scope > .fjs-editor-tag');
    }

    it('should show form field type', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      // when
      formEditor.get('selection').set(formEditor.get('formFieldRegistry').get('Textfield_1'));

      await expectSelected('Textfield_1');

      // then
      expect(getTag('Textfield_1').textContent).to.eql('Text field');
    });

    it('should NOT show selection for form', async function () {
      // when
      await bootstrapFormEditor({ schema: schemaRows, container });

      // assume
      expect(formEditor.get('selection').get()).not.to.exist;

      // then
      const root = container.querySelector('.fjs-editor-root');

      expect(root.classList.contains('fjs-editor-selected')).to.be.false;
      expect(root.querySelector(':scope > .fjs-editor-tag')).not.to.exist;
      expect(root.querySelector(':scope > .fjs-context-pad')).not.to.exist;
    });
  });

  describe('move row', function () {
    const schemaRowGroups = {
      type: 'default',
      id: 'Form_1',
      components: [
        { id: 'Textfield_1', type: 'textfield', key: 'a', layout: { row: 'Row_1' } },
        { id: 'Number_1', type: 'number', key: 'b', layout: { row: 'Row_1' } },
        {
          id: 'Group_1',
          type: 'group',
          layout: { row: 'Row_2' },
          components: [{ id: 'Textfield_2', type: 'textfield', key: 'c', layout: { row: 'Row_3' } }],
        },
        {
          id: 'Group_2',
          type: 'group',
          path: 'nested',
          layout: { row: 'Row_4' },
          components: [{ id: 'Textfield_3', type: 'textfield', key: 'a', layout: { row: 'Row_5' } }],
        },
      ],
    };

    async function select(id) {
      const selection = formEditor.get('selection');

      await act(() => selection.set(formEditor.get('formFieldRegistry').get(id)));
    }

    function getRowGrip(id) {
      return getFieldNode(id).querySelector(':scope > .fjs-context-pad [data-action="move-row"]');
    }

    it('should show as first context pad entry', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      // when
      await select('Textfield_1');

      // then
      const entries = getFieldNode('Textfield_1').querySelectorAll(':scope > .fjs-context-pad > *');

      expect(entries[0]).to.equal(getRowGrip('Textfield_1'));
      expect(entries[1].dataset.action).to.equal('move');
      expect(entries[2].classList.contains('fjs-context-pad-separator')).to.be.true;
    });

    it('should show context pad within the editor', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      // when
      await select('Textfield_1');

      // then
      // the scrolling canvas clips anything outside of it
      const canvasBounds = container.querySelector('.fjs-form-container').getBoundingClientRect();
      const padBounds = getFieldNode('Textfield_1').querySelector(':scope > .fjs-context-pad').getBoundingClientRect();

      expect(padBounds.width).to.be.above(0);
      expect(padBounds.left).to.be.at.least(canvasBounds.left);
      expect(padBounds.right).to.be.at.most(canvasBounds.right);
      expect(padBounds.top).to.be.at.least(canvasBounds.top);
    });

    it('should NOT show for a single form field row', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      // when
      await select('Checkbox_1');

      // then
      expect(getFieldNode('Checkbox_1').querySelector(':scope > .fjs-context-pad [data-action="move"]')).to.exist;
      expect(container.querySelector('[data-action="move-row"]')).not.to.exist;
    });

    it('should NOT show without selection', async function () {
      // when
      await bootstrapFormEditor({ schema: schemaRows, container });

      // then
      expect(formEditor.get('selection').get()).not.to.exist;
      expect(container.querySelector('[data-action="move-row"]')).not.to.exist;
    });

    it('should move row', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await select('Textfield_1');

      // when
      drag(getRowGrip('Textfield_1'), below(getRowParent(getFieldNode('Checkbox_1'))));

      // then
      expect(getComponentIds(formEditor)).to.eql([
        'Checkbox_1',
        'Textfield_1',
        'Number_1',
        'Textfield_2',
        'Textarea_1',
        'Datetime_1',
        'Radio_1',
      ]);

      const textfield = formFieldRegistry.get('Textfield_1');
      const number = formFieldRegistry.get('Number_1');

      expect(textfield.layout).to.include({ columns: 8 });
      expect(number.layout).to.include({ columns: 8, row: textfield.layout.row });
      expect(textfield.layout.row).not.to.equal('Row_1');

      expect(formEditor.get('selection').get()).to.equal(textfield);
    });

    it('should move row in a single step', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const initialIds = getComponentIds(formEditor);

      await select('Textfield_1');

      drag(getRowGrip('Textfield_1'), below(getRowParent(getFieldNode('Checkbox_1'))));

      // when
      formEditor.get('commandStack').undo();

      // then
      expect(getComponentIds(formEditor)).to.eql(initialIds);
      expect(formEditor.get('formFieldRegistry').get('Number_1').layout.row).to.equal('Row_1');
    });

    it('should move row into group', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRowGroups, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await select('Number_1');

      // when
      drag(getRowGrip('Number_1'), below(getRowParent(getFieldNode('Textfield_2'))));

      // then
      expect(formFieldRegistry.get('Group_1').components.map(({ id }) => id)).to.eql([
        'Textfield_2',
        'Textfield_1',
        'Number_1',
      ]);
    });

    it('should move row to column position', async function () {
      // given
      await bootstrapFormEditor({
        schema: {
          type: 'default',
          id: 'Form_1',
          components: [
            { id: 'Textfield_1', type: 'textfield', key: 'a', layout: { row: 'Row_1' } },
            { id: 'Number_1', type: 'number', key: 'b', layout: { row: 'Row_1' } },
            { id: 'Textfield_2', type: 'textfield', key: 'c', layout: { row: 'Row_2' } },
          ],
        },
        container,
      });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      formEditor.on('move.move', 900, ({ context }) => {
        context.data.target = {
          parent: formFieldRegistry.getForm(),
          position: { kind: 'column', rowIndex: 1, index: 0 },
        };
      });

      await select('Textfield_1');

      // when
      drag(getRowGrip('Textfield_1'), below(getRowParent(getFieldNode('Textfield_2'))));

      // then
      expect(getComponentIds(formEditor)).to.eql(['Textfield_1', 'Number_1', 'Textfield_2']);
      expect(formFieldRegistry.get('Textfield_1').layout.row).to.equal('Row_2');
      expect(formFieldRegistry.get('Number_1').layout.row).to.equal('Row_2');
    });

    it('should move nested row sharing an outer row ID', async function () {
      // given
      await bootstrapFormEditor({
        schema: {
          type: 'default',
          id: 'Form_1',
          components: [
            { id: 'Textfield_1', type: 'textfield', key: 'a', layout: { row: 'Row_1' } },
            {
              id: 'Group_1',
              type: 'group',
              layout: { row: 'Row_2' },
              components: [
                { id: 'Textfield_2', type: 'textfield', key: 'b', layout: { row: 'Row_1' } },
                { id: 'Number_1', type: 'number', key: 'c', layout: { row: 'Row_1' } },
              ],
            },
          ],
        },
        container,
      });

      const dragging = formEditor.get('dragging');

      await select('Textfield_2');

      // when
      startDrag(getRowGrip('Textfield_2'));

      // then
      expect(dragging.getContext().data.source).to.equal(getRowParent(getFieldNode('Textfield_2')));

      endDrag();
    });

    it('should NOT move row against the rules', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRowGroups, container });

      const initialIds = getComponentIds(formEditor);

      const dragging = formEditor.get('dragging');

      await select('Number_1');

      // when
      const position = below(getRowParent(getFieldNode('Textfield_3')));

      startDrag(getRowGrip('Number_1'));
      moveDrag(position);

      // then
      expect(dragging.getContext().data.result).to.include({ allowed: false });
      expect(container.querySelector('.fjs-editor-drag-hint').textContent).to.equal(
        'Binding "nested.a" is already in use',
      );
      expect(container.querySelector('.fjs-editor-drop-line-error')).to.exist;

      // when
      endDrag(position);

      // then
      expect(getComponentIds(formEditor)).to.eql(initialIds);
    });
  });

  describe('type picker', function () {
    function openTypePicker(target) {
      const eventBus = formEditor.get('eventBus');

      return act(() => {
        eventBus.fire('typePicker.open', {
          anchor: container.querySelector('.fjs-form'),
          label: 'Add',
          target,
        });
      });
    }

    it('should only offer allowed form field types', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const rules = formEditor.get('rules');

      const check = rules.check.bind(rules);

      sinon.stub(rules, 'check').callsFake((action, context) => {
        if (action === 'formField.add' && context.formField.type !== 'textfield') {
          return { allowed: false, reason: 'Not here' };
        }

        return check(action, context);
      });

      // when
      await openTypePicker({ parent: formEditor._getState().schema });

      // then
      const types = [...container.querySelectorAll('.fjs-editor-type-picker [data-field-type]')].map(
        (entry) => entry.dataset.fieldType,
      );

      expect(types).to.eql(['textfield']);
    });

    it('should add chosen form field type at target', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const { schema } = formEditor._getState();

      await openTypePicker({ parent: schema, position: { kind: 'row', index: 0 } });

      const entry = container.querySelector('.fjs-editor-type-picker [data-field-type="number"]');

      // when
      await act(() => fireEvent.click(entry));

      // then
      const [formField] = formEditor._getState().schema.components;

      expect(formField.type).to.eql('number');
      expect(container.querySelector('.fjs-editor-type-picker')).not.to.exist;

      // added form field is selected
      expect(formEditor.get('selection').get()).to.equal(formField);
    });

    it('should expose active entry to assistive technology', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      await openTypePicker({ parent: formEditor._getState().schema });

      const input = container.querySelector('.fjs-editor-type-picker .fjs-palette-search');

      // assume
      expect(input.getAttribute('role')).to.eql('combobox');
      expect(document.getElementById(input.getAttribute('aria-controls')).getAttribute('role')).to.eql('listbox');

      const initialActive = input.getAttribute('aria-activedescendant');

      // when
      await act(() => fireEvent.keyDown(input, { key: 'ArrowDown' }));

      // then
      const active = container.querySelector('.fjs-editor-type-picker [aria-selected="true"]');

      expect(input.getAttribute('aria-activedescendant')).to.eql(active.id);
      expect(active.id).not.to.eql(initialActive);
    });

    it('should close on scroll', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      await openTypePicker({ parent: formEditor._getState().schema });

      // when
      await act(() => container.querySelector('.fjs-form-container').dispatchEvent(new Event('scroll')));

      // then
      expect(container.querySelector('.fjs-editor-type-picker')).not.to.exist;
    });

    it('should NOT close on scroll within', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      await openTypePicker({ parent: formEditor._getState().schema });

      // when
      await act(() =>
        container.querySelector('.fjs-editor-type-picker .fjs-palette-entries').dispatchEvent(new Event('scroll')),
      );

      // then
      expect(container.querySelector('.fjs-editor-type-picker')).to.exist;
    });

    it('should close on command', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const modeling = formEditor.get('modeling');
      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await act(() => modeling.addFormField({ type: 'textfield' }, formFieldRegistry.getForm()));

      await openTypePicker({ parent: formFieldRegistry.getForm() });

      // when
      await act(() => formEditor.get('commandStack').undo());

      // then
      expect(container.querySelector('.fjs-editor-type-picker')).not.to.exist;
    });

    it('should NOT select on <Enter> confirming composition', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const initialIds = getComponentIds(formEditor);

      await openTypePicker({ parent: formEditor.get('formFieldRegistry').getForm() });

      const input = container.querySelector('.fjs-editor-type-picker .fjs-palette-search');

      // when
      await act(() => fireEvent.keyDown(input, { key: 'Enter', isComposing: true }));

      // then
      expect(container.querySelector('.fjs-editor-type-picker')).to.exist;
      expect(getComponentIds(formEditor)).to.eql(initialIds);
    });

    describe('placement preview', function () {
      function getAddEntry(id) {
        return container.querySelector(`.fjs-context-pad-item[data-action="${id}"]`);
      }

      function getLine() {
        const lines = container.querySelectorAll('.fjs-editor-drop-line');

        expect(lines.length).to.be.at.most(1);

        return lines[0] || null;
      }

      async function select(id) {
        const field = formEditor.get('formFieldRegistry').get(id);

        await act(() => formEditor.get('selection').set(field));

        return field;
      }

      it('should keep picker line after hovering add entry', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        await select('Radio_1');

        // assume
        expect(getAddEntry('add-right').disabled).to.be.false;

        await act(() => fireEvent.click(getAddEntry('add-right')));

        // assume
        expect(container.querySelector('.fjs-editor-type-picker')).to.exist;
        expect(getLine().classList.contains('fjs-editor-drop-line-vertical')).to.be.true;

        // when
        await act(() => fireEvent.mouseEnter(getAddEntry('add-below')));

        // then
        expect(getLine().classList.contains('fjs-editor-drop-line-horizontal')).to.be.true;

        // when
        await act(() => fireEvent.mouseLeave(getAddEntry('add-below')));

        // then
        expect(getLine().classList.contains('fjs-editor-drop-line-vertical')).to.be.true;
      });

      it('should focus opening entry on <Escape>', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        await select('Textfield_1');

        await act(() => fireEvent.click(getAddEntry('add-below')));

        const input = container.querySelector('.fjs-editor-type-picker .fjs-palette-search');

        // assume
        expect(document.activeElement).to.equal(input);

        // when
        await act(() => fireEvent.keyDown(input, { key: 'Escape' }));

        // then
        expect(container.querySelector('.fjs-editor-type-picker')).not.to.exist;
        expect(document.activeElement).to.equal(getAddEntry('add-below'));
      });

      it('should NOT close on <Escape> canceling composition', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        await select('Textfield_1');

        await act(() => fireEvent.click(getAddEntry('add-below')));

        const input = container.querySelector('.fjs-editor-type-picker .fjs-palette-search');

        // when
        await act(() => fireEvent.keyDown(input, { key: 'Escape', isComposing: true }));

        // then
        expect(container.querySelector('.fjs-editor-type-picker')).to.exist;
        expect(document.activeElement).to.equal(input);
      });

      it('should NOT leave line when removing hovered field', async function () {
        // given
        await bootstrapFormEditor({ schema: schemaRows, container });

        const field = await select('Textfield_1');

        await act(() => fireEvent.mouseEnter(getAddEntry('add-below')));

        // assume
        expect(getLine()).to.exist;

        // when
        await act(() => formEditor.get('modeling').removeFormField(field));

        // then
        expect(getLine()).not.to.exist;
      });
    });
  });

  describe('resize', function () {
    async function select(id) {
      const field = formEditor.get('formFieldRegistry').get(id);

      formEditor.get('selection').set(field);

      await expectSelected(id);

      return field;
    }

    function getHandle(id, position) {
      return getFieldNode(id).querySelector(`:scope > .fjs-field-resize-handle-${position}`);
    }

    function resize(handle, columns) {
      const rowBounds = getRowParent(handle).getBoundingClientRect();

      const clientX = rowBounds.left + (columns * rowBounds.width) / 16;
      const { clientY } = center(handle);

      dispatchPointerEvent(handle, 'pointerdown', center(handle));
      dispatchPointerEvent(document, 'pointermove', { clientX, clientY });
      dispatchPointerEvent(document, 'pointerup', { clientX, clientY });
    }

    it('should render handles', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      // when
      await select('Number_1');

      // then
      expect(getHandle('Number_1', 'left')).to.exist;
      expect(getHandle('Number_1', 'right')).to.exist;
      expect(getHandle('Number_1', 'bottom')).not.to.exist;
    });

    it('should NOT render left handle for first field in a row', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      // when
      await select('Textfield_1');

      // then
      expect(getHandle('Textfield_1', 'left')).not.to.exist;
      expect(getHandle('Textfield_1', 'right')).to.exist;
    });

    it('should resize right, shrinking neighbor', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await select('Textfield_2');

      // when
      resize(getHandle('Textfield_2', 'right'), 8);

      // then
      expect(formFieldRegistry.get('Textfield_2').layout.columns).to.equal(8);
      expect(formFieldRegistry.get('Textarea_1').layout.columns).to.equal(8);
    });

    it('should resize left, trading with neighbor', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await select('Number_1');

      // when
      resize(getHandle('Number_1', 'left'), 6);

      // then
      expect(formFieldRegistry.get('Textfield_1').layout.columns).to.equal(6);
      expect(formFieldRegistry.get('Number_1').layout.columns).to.equal(10);
    });

    it('should resize in a single step', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await select('Textfield_2');

      resize(getHandle('Textfield_2', 'right'), 8);

      // when
      formEditor.get('commandStack').undo();

      // then
      expect(formFieldRegistry.get('Textfield_2').layout.columns).to.equal(6);
      expect(formFieldRegistry.get('Textarea_1').layout.columns).to.equal(10);
    });

    describe('without change', function () {
      const schema = {
        type: 'default',
        components: [
          { type: 'textfield', id: 'Textfield_1', key: 'textfield1', layout: { row: 'Row_1' } },
          { type: 'textfield', id: 'Textfield_2', key: 'textfield2', layout: { row: 'Row_1' } },
          { type: 'textfield', id: 'Textfield_3', key: 'textfield3', layout: { row: 'Row_1' } },
        ],
      };

      function drag(handle, dx = 0) {
        const { clientX, clientY } = center(handle);

        dispatchPointerEvent(handle, 'pointerdown', { clientX, clientY });
        dispatchPointerEvent(document, 'pointermove', { clientX: clientX + dx, clientY });
        dispatchPointerEvent(document, 'pointerup', { clientX: clientX + dx, clientY });
      }

      function expectUnchanged() {
        const formFieldRegistry = formEditor.get('formFieldRegistry');

        expect(
          ['Textfield_1', 'Textfield_2', 'Textfield_3'].map((id) => formFieldRegistry.get(id).layout.columns),
        ).to.eql([undefined, undefined, undefined]);

        expect(formEditor.get('commandStack').canUndo()).to.be.false;
      }

      for (const position of ['left', 'right']) {
        it(`should NOT change on click (${position} handle)`, async function () {
          // given
          await bootstrapFormEditor({ schema, container });

          await select('Textfield_3');

          // when
          drag(getHandle('Textfield_3', position));

          // then
          expectUnchanged();
        });
      }

      it('should NOT change on small drag', async function () {
        // given
        await bootstrapFormEditor({ schema, container });

        await select('Textfield_3');

        // when
        drag(getHandle('Textfield_3', 'right'), 3);

        // then
        expectUnchanged();
      });
    });

    it('should reset to auto width on double click', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await select('Radio_1');

      const handle = getHandle('Radio_1', 'right');

      // when
      handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

      // then
      expect(formFieldRegistry.get('Radio_1').layout.columns).not.to.exist;
    });

    it('should cancel on <Escape>', async function () {
      // given
      await bootstrapFormEditor({ schema: schemaRows, container });

      const formFieldRegistry = formEditor.get('formFieldRegistry');

      await select('Textfield_2');

      const handle = getHandle('Textfield_2', 'right');
      const rowBounds = getRowParent(handle).getBoundingClientRect();

      dispatchPointerEvent(handle, 'pointerdown', center(handle));
      dispatchPointerEvent(document, 'pointermove', {
        clientX: rowBounds.left + rowBounds.width / 2,
        clientY: center(handle).clientY,
      });

      // when
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

      dispatchPointerEvent(document, 'pointerup', center(handle));

      // then
      expect(formEditor.get('dragging').isActive()).to.be.false;
      expect(formFieldRegistry.get('Textfield_2').layout.columns).to.equal(6);
    });
  });

  describe('a11y', function () {
    it('should have no violations', async function () {
      // given
      this.timeout(10000);

      await bootstrapFormEditor({
        schema,
        container,
      });

      // then
      await expectNoViolations(container);
    });
  });
});

// helpers //////////

function exportTagged(schema, exporter) {
  const exportDetails = exporter
    ? {
        exporter,
      }
    : {};

  const test = {
    ...schema,
    ...exportDetails,
    schemaVersion,
  };

  return test;
}

async function expectSelected(expectedId) {
  await waitFor(() => {
    const propertiesPanel = document.querySelector('.fjs-properties-panel');

    const selectedId = propertiesPanel.dataset.field;

    expect(selectedId).to.equal(expectedId);
  });
}

function dispatchPointerEvent(element, type, options = {}) {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    ...options,
  });

  element.dispatchEvent(event);
}

function dispatchMouseEvent(element, type, options = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    ...options,
  });

  element.dispatchEvent(event);
}

function getFieldNode(id) {
  return document.querySelector(`.fjs-element[data-id="${id}"]`);
}

function center(node) {
  const bounds = node.getBoundingClientRect();

  return {
    clientX: bounds.left + bounds.width / 2,
    clientY: bounds.top + bounds.height / 2,
  };
}

function below(node) {
  const bounds = node.getBoundingClientRect();

  return {
    clientX: bounds.left + bounds.width / 2,
    clientY: bounds.bottom - 4,
  };
}

function startDrag(node) {
  const position = center(node);

  dispatchPointerEvent(node, 'pointerdown', position);
  dispatchPointerEvent(document, 'pointermove', { clientX: position.clientX + 10, clientY: position.clientY + 10 });
}

function moveDrag(position) {
  dispatchPointerEvent(document, 'pointermove', position);
}

function endDrag(position = {}) {
  dispatchPointerEvent(document, 'pointerup', position);
}

function drag(node, position) {
  startDrag(node);
  moveDrag(position);
  endDrag(position);
}

function getComponentIds(formEditor) {
  return formEditor.getSchema().components.map((component) => component.id);
}

function getRowParent(node) {
  return node.closest('.fjs-layout-row');
}
