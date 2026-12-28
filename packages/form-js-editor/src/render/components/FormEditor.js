import { createContext } from 'preact';
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';

import {
  FormComponent,
  FormContext,
  FormRenderContext,
  getScrollContainer,
  isContainer,
} from '@bpmn-io/form-js-viewer';

import classNames from 'classnames';

import { EmptyFormIcon } from './icons';

import { useService } from '../hooks/useService';

import { ModularSection } from './ModularSection';
import { Palette } from '../../features/palette/components/Palette';
import { InjectedRendersRoot } from '../../features/render-injection/components/InjectedRendersRoot';
import { PropertiesPanel } from '../../features/properties-panel/PropertiesPanel';

import { Slot, SlotFillRoot } from '../../features/render-injection/slot-fill';

import { FieldResizer } from './FieldResizer';
import { ContextPad } from './ContextPad';
import { TypePicker } from './TypePicker';
import { EnclosingFrame } from './editor-form-fields/EditorPage';

/**
 * Elements of a form field that do not start a drag or select.
 */
const NO_INTERACTION_SELECTOR = '.fjs-context-pad, .fjs-field-resize-handle, .fjs-editor-no-interaction';

/**
 * Set while rendering the result of a pointer interaction (select, drop),
 * which must not scroll content under the pointer.
 *
 * @type {import('preact').Context<import('preact').RefObject<boolean>>}
 */
const PointerUpdateContext = createContext(null);

function EmptyGroup(props) {
  const { field } = props;

  const eventBus = useService('eventBus');
  const formFieldEntries = useService('formFieldEntries');
  const translate = useService('translate');

  const label = translate('Add inside “{name}”', { name: formFieldEntries.getLabel(field) });

  const onClick = (event) => {
    event.stopPropagation();

    eventBus.fire('typePicker.open', {
      anchor: event.currentTarget,
      label,
      target: { parent: field },
    });
  };

  return (
    <div class="fjs-empty-component">
      <span class="fjs-empty-component-text">
        {translate('Drop components here or')}{' '}
        <button
          type="button"
          class="fjs-empty-component-add fjs-editor-no-interaction"
          title={label}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onClick}>
          {translate('add one')}
        </button>
      </span>
    </div>
  );
}

function EmptyForm() {
  const translate = useService('translate');

  return (
    <div class="fjs-empty-editor">
      <div class="fjs-empty-editor-card">
        <EmptyFormIcon />
        <h2>{translate('Build your form')}</h2>
        <span>{translate('Drag and drop components here to start designing.')}</span>
        <span>{translate('Use the preview window to test your form.')}</span>
        <Slot name="editor-empty-state__footer" />
      </div>
    </div>
  );
}

function Empty(props) {
  const { field } = props;

  if (!field._parent) {
    return <EmptyForm />;
  }

  if (isContainer(field)) {
    return <EmptyGroup field={field} />;
  }

  return null;
}

function Tag(props) {
  const { field } = props;

  const formFieldEntries = useService('formFieldEntries');
  const translate = useService('translate');

  const entry = formFieldEntries.get(field.type);

  return <span class="fjs-editor-tag">{entry ? translate(entry.label) : field.type}</span>;
}

function Element(props) {
  const formFieldDragging = useService('formFieldDragging'),
    selection = useService('selection');

  const { field } = props;

  const { id, type, showOutline } = field;

  const isRoot = !field._parent;

  /** @type {import("preact").RefObject<HTMLDivElement>} */
  const ref = useRef();

  const isPointerUpdate = useContext(PointerUpdateContext);

  // nothing selected means the form is selected
  const isSelected = isRoot ? !selection.get() : selection.isSelected(field);

  const isMounted = useRef(false);

  useLayoutEffect(() => {
    const wasMounted = isMounted.current;

    isMounted.current = true;

    if (!isSelected) {
      return;
    }

    // the form is selected initially; do not steal focus on import
    if (isRoot) {
      return wasMounted && ref.current.focus({ preventScroll: true });
    }

    ref.current.focus({ preventScroll: true });

    if (isPointerUpdate.current) {
      return;
    }

    const scrollContainer = getScrollContainer(ref.current);

    if (!scrollContainer) {
      return;
    }

    const elementBounds = ref.current.getBoundingClientRect();
    const scrollContainerBounds = scrollContainer.getBoundingClientRect();
    const isElementLarger = elementBounds.height > scrollContainerBounds.height;
    const isNotFullyVisible =
      elementBounds.bottom > scrollContainerBounds.bottom || elementBounds.top < scrollContainerBounds.top;

    if (isNotFullyVisible && !isElementLarger) {
      ref.current.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }
  }, [isRoot, isSelected]);

  const isOwnEvent = (event) => {
    return event.target.closest('.fjs-element') === ref.current && !event.target.closest(NO_INTERACTION_SELECTOR);
  };

  const onPointerDown = (event) => {
    if (event.button !== 0 || !isOwnEvent(event)) {
      return;
    }

    if (!isSelected) {
      isPointerUpdate.current = true;
      selection.set(field);
    }

    // on touch, form fields scroll; the context pad offers to move them
    if (!isRoot && event.pointerType !== 'touch') {
      formFieldDragging.startMove(event, field);
    }
  };

  const onClick = (event) => {
    if (isOwnEvent(event)) {
      selection.set(field);
    }
  };

  const onKeyPress = (event) => {
    if (event.key === 'Enter' && isOwnEvent(event)) {
      event.stopPropagation();
      selection.set(field);
    }
  };

  const classString = classNames(props.class, {
    'fjs-editor-field': !isRoot,
    'fjs-editor-root': isRoot,
    'fjs-editor-selected': !isRoot && isSelected,
    'fjs-outlined': !isRoot && isContainer(field) && showOutline,
    'fjs-dashed-outlined': !isRoot && isContainer(field) && !showOutline,
  });

  return (
    <div
      class={classString}
      data-id={id}
      data-field-type={type}
      tabIndex={isRoot ? -1 : 0}
      onPointerDown={onPointerDown}
      onClick={onClick}
      onKeyPress={onKeyPress}
      onDragStart={preventDefault}
      ref={ref}>
      <DebugColumns field={field} />
      {props.children}
      {!isRoot && isSelected ? <Tag field={field} /> : null}
      {!isRoot && isSelected ? <ContextPad field={field} /> : null}
      {!isRoot ? <FieldResizer field={field} /> : null}
    </div>
  );
}

function DebugColumns(props) {
  const { field } = props;

  const debugColumnsConfig = useService('config.debugColumns');

  if (!debugColumnsConfig || !field._parent) {
    return null;
  }

  return (
    <div
      style="width: fit-content;
        padding: 2px 6px;
        height: 16px;
        background: var(--color-blue-205-100-95);
        display: flex;
        justify-content: center;
        align-items: center;
        position: absolute;
        bottom: -2px;
        z-index: 2;
        font-size: 10px;
        right: 3px;"
      class="fjs-debug-columns">
      {(field.layout || {}).columns || 'auto'}
    </div>
  );
}

function Children(props) {
  const { field } = props;

  const isRoot = !field._parent;

  const enclosing = useEnclosing(isRoot);

  const body = (
    <div class={classNames('fjs-children', props.class)} data-id={field.id}>
      {props.children}
    </div>
  );

  return isRoot ? (
    <EnclosingFrame field={field} enclosing={enclosing}>
      {body}
    </EnclosingFrame>
  ) : (
    body
  );
}

/**
 * @param {boolean} isRoot
 *
 * @return {boolean} whether the content of the form shows enclosed in a page, cf. `PagingPreview`
 */
function useEnclosing(isRoot) {
  const eventBus = useService('eventBus');
  const pagingPreview = useService('pagingPreview');

  const [enclosing, setEnclosing] = useState(isRoot && pagingPreview.isEnclosing());

  useEffect(() => {
    if (!isRoot) {
      return;
    }

    const onChanged = (event) => setEnclosing(event.enclosing);

    eventBus.on('pagingPreview.changed', onChanged);

    return () => eventBus.off('pagingPreview.changed', onChanged);
  }, [eventBus, isRoot]);

  return isRoot && enclosing;
}

function Row(props) {
  const { row } = props;

  return (
    <div class={props.class} style={props.style} data-row-id={row.id}>
      {props.children}
    </div>
  );
}

function Column(props) {
  const { field } = props;

  if (!field._parent) {
    return props.children;
  }

  const { columns } = field.layout || {};

  return (
    <div
      data-field-type={field.type}
      class={props.class}
      style={columns ? { '--fjs-editor-columns': columns } : undefined}>
      {props.children}
    </div>
  );
}

export function FormEditor() {
  const eventBus = useService('eventBus'),
    formEditor = useService('formEditor'),
    injector = useService('injector'),
    selection = useService('selection');

  const { schema, properties } = formEditor._getState();

  const { ariaLabel } = properties;

  const [, setSelection] = useState(schema);

  const [hasInitialized, setHasInitialized] = useState(false);

  const isPointerUpdate = useRef(false);

  // a drop is a pointer interaction, too
  useEffect(() => {
    let isDropping = false;

    const onDragEnd = () => {
      isDropping = true;
    };

    const onDragCleanup = () => {
      isDropping = false;
    };

    const onCommand = () => {
      if (isDropping) {
        isPointerUpdate.current = true;
      }
    };

    eventBus.on('drag.end', onDragEnd);
    eventBus.on('drag.cleanup', onDragCleanup);
    eventBus.on('commandStack.changed', onCommand);

    return () => {
      eventBus.off('drag.end', onDragEnd);
      eventBus.off('drag.cleanup', onDragCleanup);
      eventBus.off('commandStack.changed', onCommand);
    };
  }, [eventBus]);

  // runs after the layout effects of elements, which consume it
  useLayoutEffect(() => {
    isPointerUpdate.current = false;
  });

  useEffect(() => {
    function handleSelectionChanged(event) {
      setSelection(event.selection);
    }

    eventBus.on('selection.changed', handleSelectionChanged);

    return () => {
      eventBus.off('selection.changed', handleSelectionChanged);
    };
  }, [eventBus]);

  useEffect(() => {
    setSelection(selection.get() || schema);
  }, [selection, schema]);

  // fire event after render to notify interested parties
  useEffect(() => {
    if (hasInitialized) {
      return;
    }

    setHasInitialized(true);
    eventBus.fire('rendered');

    // keep deprecated event to ensure backward compatibility
    eventBus.fire('formEditor.rendered');
  }, [eventBus, hasInitialized]);

  const formRenderContext = useMemo(
    () => ({
      Children,
      Column,
      Element,
      Empty,
      Row,
      applyVisibilityConditions: false,
    }),
    [],
  );

  const formContext = useMemo(
    () => ({
      getService(type, strict = true) {
        // TODO(philippfromme): clean up
        if (type === 'form') {
          return {
            _getState() {
              return {
                data: {},
                errors: {},
                properties: {
                  ariaLabel,
                  disabled: true,
                },
                schema,
              };
            },
          };
        }

        return injector.get(type, strict);
      },
      formId: formEditor._id,
    }),
    [ariaLabel, formEditor, injector, schema],
  );

  const onSubmit = useCallback(() => {}, []);

  const onReset = useCallback(() => {}, []);

  // pointing at the canvas outside of the form selects the form
  const onCanvasPointerDown = (event) => {
    if (event.button === 0 && !event.target.closest('.fjs-element')) {
      selection.clear();
    }
  };

  return (
    <div class="fjs-form-editor">
      <SlotFillRoot>
        <ModularSection rootClass="fjs-palette-container" section="palette">
          <Palette />
        </ModularSection>
        <div class="fjs-form-container" onPointerDown={onCanvasPointerDown}>
          <FormContext.Provider value={formContext}>
            <FormRenderContext.Provider
              // @ts-ignore
              value={formRenderContext}>
              <PointerUpdateContext.Provider value={isPointerUpdate}>
                <FormComponent onSubmit={onSubmit} onReset={onReset} />
              </PointerUpdateContext.Provider>
            </FormRenderContext.Provider>
          </FormContext.Provider>
        </div>
        <ModularSection rootClass="fjs-properties-panel-container" section="propertiesPanel">
          <PropertiesPanel />
        </ModularSection>
        <ModularSection rootClass="fjs-render-injector-container" section="renderInjector">
          <InjectedRendersRoot />
        </ModularSection>
        <div class="fjs-editor-overlay" />
        <div class="fjs-editor-popups">
          <TypePicker />
        </div>
      </SlotFillRoot>
    </div>
  );
}

// helpers //////////

function preventDefault(event) {
  event.preventDefault();
}
