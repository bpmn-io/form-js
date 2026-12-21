import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';

import search from 'diagram-js/lib/features/search/search';

import { useService } from '../../../render/hooks';

import { CloseIcon, SearchIcon } from '../../../render/components/icons';

/**
 * @typedef { import('../../../core/FormFieldEntries').FormFieldEntry } FormFieldEntry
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

/**
 * A searchable list of form field types, grouped as in the palette.
 * Search results show ranked, best match first.
 *
 * With `onSelect`, the arrow keys move an active entry and enter selects it;
 * the search input then controls the list as a combobox.
 *
 * @param { {
 *   entries: Array<FormFieldEntry>,
 *   renderEntry: (entry: FormFieldEntry, state: { id: string, active: boolean, activate: () => void }) => any,
 *   onSelect?: (entry: FormFieldEntry) => void,
 *   inputRef?: import('preact').RefObject<HTMLInputElement>
 * } } props
 */
export function PaletteList(props) {
  const { entries, renderEntry, onSelect } = props;

  const translate = useService('translate');

  const [searchTerm, setSearchTerm] = useState('');
  const [active, setActive] = useState(0);

  const ownInputRef = useRef(null);
  const inputRef = props.inputRef || ownInputRef;

  const listRef = useRef(null);

  const listId = useId();

  const getOptionId = (entry) => `${listId}-${entry.type}`;

  const isSearching = !!searchTerm.trim();

  const groups = useMemo(() => {
    if (!isSearching) {
      return groupEntries(entries);
    }

    const results = searchEntries(entries, searchTerm, translate);

    return results.length ? [{ id: 'search-results', entries: results }] : [];
  }, [entries, isSearching, searchTerm, translate]);

  // in the order shown
  const shownEntries = groups.flatMap((group) => group.entries);

  useEffect(() => setActive(0), [searchTerm]);

  useLayoutEffect(() => {
    const element = onSelect && listRef.current.querySelector('[aria-selected="true"]');

    if (element && element.scrollIntoView) {
      element.scrollIntoView({ block: 'nearest' });
    }
  }, [active, onSelect]);

  const onKeyDown = (event) => {
    // confirms an input method candidate
    if (event.isComposing) {
      return;
    }

    if (!onSelect) {
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();

      const delta = event.key === 'ArrowDown' ? 1 : -1;

      setActive(Math.max(0, Math.min(shownEntries.length - 1, active + delta)));
    } else if (event.key === 'Enter') {
      event.preventDefault();

      if (shownEntries[active]) {
        onSelect(shownEntries[active]);
      }
    }
  };

  const clear = () => {
    setSearchTerm('');
    inputRef.current.focus();
  };

  return (
    <>
      <div class="fjs-palette-search-container">
        <span class="fjs-palette-search-icon">
          <SearchIcon></SearchIcon>
        </span>
        <input
          class="fjs-palette-search"
          ref={inputRef}
          type="text"
          placeholder={translate('Search components')}
          aria-label={translate('Search components')}
          value={searchTerm}
          onInput={(event) => setSearchTerm(/** @type {HTMLInputElement} */ (event.target).value)}
          onKeyDown={onKeyDown}
          {...(onSelect && {
            role: 'combobox',
            'aria-expanded': 'true',
            'aria-controls': listId,
            'aria-activedescendant': shownEntries[active] ? getOptionId(shownEntries[active]) : undefined,
            'aria-autocomplete': 'list',
          })}
        />
        {searchTerm && (
          <button type="button" title={translate('Clear content')} class="fjs-palette-search-clear" onClick={clear}>
            <CloseIcon></CloseIcon>
          </button>
        )}
      </div>
      <div
        class="fjs-palette-entries"
        ref={listRef}
        id={onSelect ? listId : undefined}
        role={onSelect ? 'listbox' : undefined}>
        {groups.map(({ label, entries, id }) => (
          <div class="fjs-palette-group" data-group-id={id} key={id}>
            {label && <span class="fjs-palette-group-title">{translate(label)}</span>}
            <div class="fjs-palette-fields">
              {entries.map((entry) => {
                const index = shownEntries.indexOf(entry);

                return renderEntry(entry, {
                  id: getOptionId(entry),
                  active: !!onSelect && index === active,
                  activate: () => setActive(index),
                });
              })}
            </div>
          </div>
        ))}
        {groups.length == 0 && <div class="fjs-palette-no-entries">{translate('No components found.')}</div>}
      </div>
    </>
  );
}

// helpers //////////

/**
 * Search entries by their (translated) label, type and search terms,
 * the way diagram-js does.
 *
 * @param {Array<FormFieldEntry>} entries
 * @param {string} searchTerm
 * @param {Function} translate
 *
 * @returns {Array<FormFieldEntry>} matching entries, best match first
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
