import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';

import { useService } from '../hooks/useService';

import { getPaletteIcon } from '../../features/palette/components/Palette';
import { PaletteList } from '../../features/palette/components/PaletteList';
import { toLocal } from '../DomUtil';

const MARGIN = 8;

/**
 * Lets the user pick the type of form field to add at a place,
 * opened via `typePicker.open`. Offers the types the rules allow there.
 */
export function TypePicker() {
  const eventBus = useService('eventBus');
  const formFieldEntries = useService('formFieldEntries');
  const modeling = useService('modeling');
  const placementPreview = useService('placementPreview');
  const rules = useService('rules');
  const selection = useService('selection');
  const translate = useService('translate');

  const [state, setState] = useState(null);

  const ref = useRef(null);
  const inputRef = useRef(null);

  const close = useCallback(() => {
    setState(null);
    placementPreview.clear('typePicker');
  }, [placementPreview]);

  useEffect(() => {
    const open = (event) => {
      setState({ anchor: event.anchor, label: event.label, target: event.target });

      placementPreview.show('typePicker', event.target);
    };

    eventBus.on('typePicker.open', open);
    eventBus.on(['commandStack.changed', 'drag.start', 'form.clear', 'detach'], close);

    return () => {
      eventBus.off('typePicker.open', open);
      eventBus.off(['commandStack.changed', 'drag.start', 'form.clear', 'detach'], close);
    };
  }, [close, eventBus, placementPreview]);

  // close on interaction elsewhere
  useEffect(() => {
    if (!state) {
      return;
    }

    const onInteraction = (event) => {
      if (!ref.current.contains(event.target)) {
        close();
      }
    };

    // the picker does not follow its anchor
    document.addEventListener('pointerdown', onInteraction, true);
    document.addEventListener('scroll', onInteraction, true);
    window.addEventListener('resize', close);

    return () => {
      document.removeEventListener('pointerdown', onInteraction, true);
      document.removeEventListener('scroll', onInteraction, true);
      window.removeEventListener('resize', close);
    };
  }, [close, state]);

  const entries = useMemo(() => {
    if (!state) {
      return [];
    }

    const { target } = state;

    return formFieldEntries
      .getAll()
      .filter(
        ({ type }) =>
          rules.check('formField.add', { formField: { type }, target: target.parent, position: target.position })
            .allowed,
      );
  }, [formFieldEntries, rules, state]);

  // position next to the anchor, above it if there is no room below
  useLayoutEffect(() => {
    if (!state) {
      return;
    }

    const element = ref.current;

    const anchor = state.anchor.getBoundingClientRect();

    const { offsetWidth: width, offsetHeight: height } = element;

    const x = Math.max(MARGIN, Math.min(anchor.left, window.innerWidth - width - MARGIN));
    const y = Math.max(
      MARGIN,
      Math.min(
        anchor.bottom + 4 + height > window.innerHeight ? anchor.top - height - 4 : anchor.bottom + 4,
        window.innerHeight - height - MARGIN,
      ),
    );

    const position = toLocal(element.offsetParent || document.body, { x, y });

    element.style.left = `${position.x}px`;
    element.style.top = `${position.y}px`;

    inputRef.current.focus();
  }, [state]);

  if (!state) {
    return null;
  }

  const choose = ({ type }) => {
    const { target } = state;

    close();

    const formField = modeling.addFormField({ type }, target.parent, target.position);

    selection.set(formField);
  };

  const onKeyDown = (event) => {
    event.stopPropagation();

    // cancels an input method candidate
    if (event.isComposing) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();

      close();

      // give focus back to where the picker was opened
      if (state.anchor.isConnected) {
        state.anchor.focus();
      }
    }
  };

  return (
    <div ref={ref} class="fjs-editor-type-picker" role="dialog" aria-label={state.label} onKeyDown={onKeyDown}>
      <div class="fjs-editor-type-picker-title">{state.label}</div>
      <PaletteList
        entries={entries}
        inputRef={inputRef}
        onSelect={choose}
        renderEntry={(entry, { id, active, activate }) => {
          const Icon = getPaletteIcon(entry);

          return (
            <button
              key={entry.type}
              id={id}
              type="button"
              role="option"
              aria-selected={active}
              class={'fjs-palette-field' + (active ? ' fjs-palette-field-active' : '')}
              data-field-type={entry.type}
              tabIndex={-1}
              onMouseEnter={activate}
              onClick={() => choose(entry)}>
              {Icon ? <Icon class="fjs-palette-field-icon" width="20" height="20" viewBox="0 0 54 54" /> : null}
              <span class="fjs-palette-field-text">{translate(entry.label)}</span>
            </button>
          );
        }}
      />
    </div>
  );
}
