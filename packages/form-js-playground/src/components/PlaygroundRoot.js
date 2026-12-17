import { useRef, useEffect, useState, useCallback } from 'preact/hooks';
import { isFunction } from 'min-dash';
import download from 'downloadjs';

import classNames from 'classnames';

import { Form, getSchemaVariables } from '@bpmn-io/form-js-viewer';

import { FormEditor } from '@bpmn-io/form-js-editor';

import { EmbedModal } from './EmbedModal';
import { JSONEditor } from './JSONEditor';
import { Section } from './Section';

import './FileDrop.css';
import './PlaygroundRoot.css';

export function PlaygroundRoot(config) {
  const {
    additionalModules, // goes into both editor + viewer
    actions: actionsConfig,
    emit,
    exporter: exporterConfig,
    viewerProperties,
    editorProperties,
    viewerAdditionalModules,
    editorAdditionalModules,
    editorSlots,
    propertiesPanel: propertiesPanelConfig,
    apiLinkTarget,
    onInit,
  } = config;

  const { display: displayActions = true } = actionsConfig || {};

  const editorContainerRef = useRef();
  const paletteContainerRef = useRef();
  const propertiesPanelContainerRef = useRef();
  const viewerContainerRef = useRef();
  const inputDataContainerRef = useRef();
  const outputDataContainerRef = useRef();

  const formEditorRef = useRef();
  const formViewerRef = useRef();
  const inputDataRef = useRef();
  const outputDataRef = useRef();
  const previewModeRef = useRef('editable');
  const previewOptionsRef = useRef({ formControls: { render: true }, paging: {} });
  const updatePreviewRef = useRef();

  const [showEmbed, setShowEmbed] = useState(false);
  const [schema, setSchema] = useState();
  const [data, setData] = useState();

  const load = useCallback((schema, data) => {
    formEditorRef.current.importSchema(schema, data);
    inputDataRef.current.setValue(toString(data));
    setData(data);
  }, []);

  // initialize and link the editors
  useEffect(() => {
    const inputDataEditor = (inputDataRef.current = new JSONEditor({
      contentAttributes: { 'aria-label': 'Form Input', tabIndex: 0 },
      placeholder: createDataEditorPlaceholder(),
    }));

    const outputDataEditor = (outputDataRef.current = new JSONEditor({
      readonly: true,
      contentAttributes: { 'aria-label': 'Form Output', tabIndex: 0 },
    }));

    const createPreview = (properties = viewerProperties) => {
      const viewer = (formViewerRef.current = new Form({
        container: viewerContainerRef.current,
        additionalModules: [...(additionalModules || []), ...(viewerAdditionalModules || [])],
        ...previewOptionsRef.current,
        properties: {
          ...getPreviewModeProperties(previewModeRef.current),
          ...properties,
          ariaLabel: 'Form Preview',
        },
      }));

      const updateOutput = () => outputDataEditor.setValue(toString(viewer._getSubmitData()));
      viewer.on('changed', updateOutput);
      viewer.on('formFieldInstance.added', updateOutput);
      viewer.on('formFieldInstance.removed', updateOutput);
      return viewer;
    };

    createPreview();

    // re-create the preview with changed viewer options, keeping data, mode and page
    updatePreviewRef.current = (options) => {
      previewOptionsRef.current = { ...previewOptionsRef.current, ...options };

      const viewer = formViewerRef.current;
      const { schema, data, properties } = viewer._getState();
      const page = viewer.get('paging', false)?.getCurrentPage()?.id;
      viewer.destroy();
      const preview = createPreview(properties);
      if (schema) {
        preview.importSchema(schema, data);
        // Restore the page without navigating or validating again.
        if (page) {
          preview.get('paging')._setCurrentPage(page);
        }
      }
    };

    const formEditor = (formEditorRef.current = new FormEditor({
      container: editorContainerRef.current,
      renderer: {
        compact: true,
      },
      palette: {
        parent: paletteContainerRef.current,
      },
      propertiesPanel: {
        parent: propertiesPanelContainerRef.current,
        ...(propertiesPanelConfig || {}),
      },
      exporter: exporterConfig,
      properties: {
        ...(editorProperties || {}),
        ariaLabel: 'Form Definition',
      },
      additionalModules: [...(additionalModules || []), ...(editorAdditionalModules || [])],
      ...(editorSlots ? { slots: editorSlots } : {}),
    }));

    formEditor.on('formField.add', ({ formField }) => {
      const formFields = formEditor.get('formFields');
      const { config } = formFields.get(formField.type);
      const { generateInitialDemoData } = config;
      const { id } = formField;

      if (!isFunction(generateInitialDemoData)) {
        return;
      }

      const initialDemoData = generateInitialDemoData(formField);

      if ([initialDemoData, id].includes(undefined)) {
        return;
      }

      setData((currentData) => {
        const newData = {
          ...currentData,
          [id]: initialDemoData,
        };

        inputDataRef.current.setValue(toString(newData));

        return newData;
      });
    });

    formEditor.on('changed', () => {
      setSchema(formEditor.getSchema());
    });

    formEditor.on('formEditor.rendered', () => {
      // notify interested parties after render
      emit('formPlayground.rendered');
    });

    inputDataEditor.on('changed', (event) => {
      try {
        setData(JSON.parse(event.value));
      } catch (error) {
        // notify interested about input data error
        emit('formPlayground.inputDataError', error);
      }
    });

    inputDataEditor.attachTo(inputDataContainerRef.current);
    outputDataEditor.attachTo(outputDataContainerRef.current);

    return () => {
      inputDataEditor.destroy();
      outputDataEditor.destroy();
      formViewerRef.current.destroy();
      formEditor.destroy();
    };
  }, [
    additionalModules,
    editorAdditionalModules,
    editorProperties,
    editorSlots,
    emit,
    exporterConfig,
    propertiesPanelConfig,
    viewerAdditionalModules,
    viewerProperties,
  ]);

  // initialize data through props
  useEffect(() => {
    if (!config.initialSchema) {
      return;
    }

    load(config.initialSchema, config.initialData || {});
  }, [config.initialSchema, config.initialData, load]);

  useEffect(() => {
    schema && formViewerRef.current.importSchema(schema, data);
  }, [schema, data]);

  useEffect(() => {
    if (schema && inputDataContainerRef.current) {
      const variables = getSchemaVariables(schema);
      inputDataRef.current.setVariables(variables);
    }
  }, [schema]);

  // exposes api to parent
  useEffect(() => {
    if (!apiLinkTarget) {
      return;
    }

    apiLinkTarget.api = {
      attachDataContainer: (node) => inputDataRef.current.attachTo(node),
      attachResultContainer: (node) => outputDataRef.current.attachTo(node),
      attachFormContainer: (node) => formViewerRef.current.attachTo(node),
      attachEditorContainer: (node) => formEditorRef.current.attachTo(node),
      attachPaletteContainer: (node) => formEditorRef.current.get('palette').attachTo(node),
      attachPropertiesPanelContainer: (node) => formEditorRef.current.get('propertiesPanel').attachTo(node),
      get: (name, strict) => formEditorRef.current.get(name, strict),
      getDataEditor: () => inputDataRef.current,
      getEditor: () => formEditorRef.current,
      getForm: () => formViewerRef.current,
      getResultView: () => outputDataRef.current,
      getSchema: () => formEditorRef.current.getSchema(),
      saveSchema: () => formEditorRef.current.saveSchema(),
      setSchema: (newSchema) => {
        return formEditorRef.current.importSchema(newSchema);
      },
      setData: setData,
    };

    onInit();
  }, [apiLinkTarget, onInit]);

  // separate effect for state to avoid re-creating the api object every time
  useEffect(() => {
    if (!apiLinkTarget) {
      return;
    }

    apiLinkTarget.api.getState = () => ({ schema, data });
    apiLinkTarget.api.load = load;
  }, [apiLinkTarget, schema, data, load]);

  const handleDownload = useCallback(() => {
    download(JSON.stringify(schema, null, '  '), 'form.json', 'text/json');
  }, [schema]);

  const handlePreviewModeChange = useCallback((event) => {
    const { readOnly, disabled } = getPreviewModeProperties((previewModeRef.current = event.currentTarget.value));

    formViewerRef.current.setProperty('readOnly', readOnly);
    formViewerRef.current.setProperty('disabled', disabled);
  }, []);

  const hideEmbedModal = useCallback(() => {
    setShowEmbed(false);
  }, []);

  const showEmbedModal = useCallback(() => {
    setShowEmbed(true);
  }, []);

  return (
    <div class={classNames('fjs-container', 'fjs-pgl-root', 'bio-theme-parent')}>
      <div class="fjs-pgl-modals">
        {showEmbed ? <EmbedModal schema={schema} data={data} onClose={hideEmbedModal} /> : null}
      </div>
      <div class="fjs-pgl-palette-container" ref={paletteContainerRef} />
      <div class="fjs-pgl-main">
        <Section name="Form Definition">
          {displayActions && (
            <Section.HeaderItem>
              <button type="button" class="fjs-pgl-button" title="Download form definition" onClick={handleDownload}>
                Download
              </button>
            </Section.HeaderItem>
          )}

          {displayActions && (
            <Section.HeaderItem>
              <button type="button" class="fjs-pgl-button" onClick={showEmbedModal}>
                Embed
              </button>
            </Section.HeaderItem>
          )}

          <div ref={editorContainerRef} class="fjs-pgl-form-container"></div>
        </Section>
        <Section name="Form Preview">
          <Section.HeaderItem>
            <select
              class="fjs-pgl-select"
              aria-label="Preview mode"
              title="Preview mode"
              onChange={handlePreviewModeChange}>
              <option value="editable">Editable</option>
              <option value="readOnly">Read-only</option>
              <option value="disabled">Disabled</option>
            </select>
          </Section.HeaderItem>
          <Section.HeaderItem>
            <select
              class="fjs-pgl-select"
              aria-label="Form controls"
              title="Form controls"
              onChange={(event) =>
                updatePreviewRef.current({ formControls: { render: event.currentTarget.value === 'render' } })
              }>
              <option value="render">Controls</option>
              <option value="hide">No controls</option>
            </select>
          </Section.HeaderItem>
          <Section.HeaderItem>
            <select
              class="fjs-pgl-select"
              aria-label="Page header"
              title="Page header"
              onChange={(event) => {
                const { value } = event.currentTarget;

                updatePreviewRef.current({ paging: value === 'none' ? {} : { header: value } });
              }}>
              <option value="none">No header</option>
              <option value="progress">Progress</option>
              <option value="steps">Steps</option>
            </select>
          </Section.HeaderItem>
          <div ref={viewerContainerRef} class="fjs-pgl-form-container"></div>
        </Section>
        <Section name="Form Input">
          <div ref={inputDataContainerRef} class="fjs-pgl-text-container"></div>
        </Section>
        <Section name="Form Output">
          <div ref={outputDataContainerRef} class="fjs-pgl-text-container"></div>
        </Section>
      </div>
      <div class="fjs-pgl-properties-container" ref={propertiesPanelContainerRef} />
    </div>
  );
}

// helpers ///////////////

function toString(obj) {
  return JSON.stringify(obj, null, '  ');
}

function getPreviewModeProperties(mode) {
  return { readOnly: mode === 'readOnly', disabled: mode === 'disabled' };
}

function createDataEditorPlaceholder() {
  const element = document.createElement('p');

  element.innerHTML =
    'Use this panel to simulate the form input, such as process variables.\nThis helps to test the form by populating the preview.\n\n' +
    'Follow the JSON format like this:\n\n' +
    '{\n  "variable": "value"\n}';

  return element;
}
