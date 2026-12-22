import { useCallback, useMemo, useRef, useState } from 'preact/hooks';

import search from 'diagram-js/lib/features/search/search';

import { useService } from '../../../render/hooks';
import { sanitizeImageSource } from '@bpmn-io/form-js-viewer';

import { CloseIcon, SearchIcon, iconsByType } from '../../../render/components/icons';
import { Slot } from '../../render-injection/slot-fill';
import { PaletteEntry } from './PaletteEntry';

/**
 * @typedef { import('@bpmn-io/form-js-viewer').FormFields } FormFields
 *
 * @typedef { {
 *  label: string,
 *  type: string,
 *  group: ('basic-input'|'selection'|'presentation'|'action'),
 *  search?: string[],
 *  icon: preact.FunctionalComponent,
 *  iconUrl: string
 * } } PaletteEntry
 */

export const PALETTE_GROUPS = [
  {
    label: 'Input',
    id: 'basic-input',
  },
  {
    label: 'Selection',
    id: 'selection',
  },
  {
    label: 'Presentation',
    id: 'presentation',
  },
  {
    label: 'Containers',
    id: 'container',
  },
  {
    label: 'Action',
    id: 'action',
  },
];

export function Palette(props) {
  const formFields = useService('formFields');
  const translate = useService('translate');

  const paletteEntries = useRef(collectPaletteEntries(formFields)).current;

  const [searchTerm, setSearchTerm] = useState('');

  /** @type {import("preact").RefObject<HTMLInputElement>} */
  const inputRef = useRef();

  const groups = useMemo(() => {
    if (!searchTerm.trim()) {
      return groupEntries(paletteEntries);
    }

    const entries = searchEntries(paletteEntries, searchTerm, translate);

    return entries.length ? [{ id: 'search-results', entries }] : [];
  }, [paletteEntries, searchTerm, translate]);

  const handleInput = useCallback(
    (event) => {
      setSearchTerm(() => event.target.value);
    },
    [setSearchTerm],
  );

  const handleClear = useCallback(
    (event) => {
      setSearchTerm('');
      inputRef.current.focus();
    },
    [inputRef, setSearchTerm],
  );

  return (
    <div class="fjs-palette">
      <div class="fjs-palette-header" title={translate('Components')}>
        {translate('Components')}
      </div>
      <div class="fjs-palette-search-container">
        <span class="fjs-palette-search-icon">
          <SearchIcon></SearchIcon>
        </span>
        <input
          class="fjs-palette-search"
          ref={inputRef}
          type="text"
          placeholder={translate('Search components')}
          value={searchTerm}
          onInput={handleInput}
        />
        {searchTerm && (
          <button
            type="button"
            title={translate('Clear content')}
            class="fjs-palette-search-clear"
            onClick={handleClear}>
            <CloseIcon></CloseIcon>
          </button>
        )}
      </div>
      <div class="fjs-palette-entries">
        {groups.map(({ label, entries, id }) => (
          <div class="fjs-palette-group" data-group-id={id} key={id}>
            {label && <span class="fjs-palette-group-title">{translate(label)}</span>}
            <div class="fjs-palette-fields fjs-drag-container fjs-no-drop">
              {entries.map((entry) => {
                return <PaletteEntry key={entry.type} getPaletteIcon={getPaletteIcon} {...entry} />;
              })}
            </div>
          </div>
        ))}
        {groups.length == 0 && <div class="fjs-palette-no-entries">{translate('No components found.')}</div>}
      </div>
      <div class="fjs-palette-footer">
        <Slot name="editor-palette__footer" fillRoot={FillRoot} />
      </div>
    </div>
  );
}

const FillRoot = (fill) => <div className="fjs-palette-footer-fill">{fill.children}</div>;

// helpers ///////

/**
 * Search entries by their (translated) label, type and search terms,
 * the way diagram-js does.
 *
 * @param {Array<PaletteEntry>} entries
 * @param {string} searchTerm
 * @param {Function} translate
 *
 * @returns {Array<PaletteEntry>} matching entries, best match first
 */
function searchEntries(entries, searchTerm, translate) {
  const items = entries.map((entry) => ({
    type: entry.type,
    label: translate(entry.label),
    search: [entry.type, ...(entry.search || [])],
  }));

  return search(items, searchTerm, { keys: ['label', 'search'] }).map(({ item }) =>
    entries.find((entry) => entry.type === item.type),
  );
}

function groupEntries(entries) {
  const groups = PALETTE_GROUPS.map((group) => {
    return {
      ...group,
      entries: [],
    };
  });

  const getGroup = (id) => groups.find((group) => id === group.id);

  entries.forEach((entry) => {
    const { group } = entry;
    getGroup(group).entries.push(entry);
  });

  return groups.filter((g) => g.entries.length);
}

/**
 * Returns a list of palette entries.
 *
 * @param {FormFields} formFields
 * @returns {Array<PaletteEntry>}
 */
export function collectPaletteEntries(formFields) {
  return Object.entries(formFields._formFields)
    .map(([type, formField]) => {
      const { config: fieldConfig } = formField;

      return {
        // fieldConfig.label is used to maintain backwards compatibility with custom form fields
        label: fieldConfig.name || fieldConfig.label,
        type: type,
        group: fieldConfig.group,
        search: fieldConfig.search,
        icon: fieldConfig.icon,
        iconUrl: fieldConfig.iconUrl,
      };
    })
    .filter(({ type }) => type !== 'default');
}

/**
 * There are various options to specify an icon for a palette entry.
 *
 * a) via `iconUrl` property in a form field config
 * b) via `icon` property in a form field config
 * c) via statically defined iconsByType (fallback)
 */
export function getPaletteIcon(entry) {
  const { icon, iconUrl, type, label } = entry;

  let Icon;

  if (iconUrl) {
    Icon = function Icon() {
      return (
        <img
          class="fjs-field-icon-image"
          width={36}
          style={{ margin: 'auto' }}
          alt={label}
          src={sanitizeImageSource(iconUrl)}
        />
      );
    };
  } else {
    Icon = icon || iconsByType(type);
  }

  return Icon;
}
