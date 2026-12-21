import { useMemo } from 'preact/hooks';

import { useService } from '../../../render/hooks';
import { sanitizeImageSource } from '@bpmn-io/form-js-viewer';

import { iconsByType } from '../../../render/components/icons';
import { Slot } from '../../render-injection/slot-fill';
import { PaletteEntry } from './PaletteEntry';
import { PaletteList } from './PaletteList';

export function Palette(props) {
  const formFieldEntries = useService('formFieldEntries');
  const translate = useService('translate');

  const entries = useMemo(() => formFieldEntries.getAll(), [formFieldEntries]);

  return (
    <div class="fjs-palette">
      <div class="fjs-palette-header" title={translate('Components')}>
        {translate('Components')}
      </div>
      <PaletteList
        entries={entries}
        renderEntry={(entry) => <PaletteEntry key={entry.type} getPaletteIcon={getPaletteIcon} {...entry} />}
      />
      <div class="fjs-palette-footer">
        <Slot name="editor-palette__footer" fillRoot={FillRoot} />
      </div>
    </div>
  );
}

const FillRoot = (fill) => <div className="fjs-palette-footer-fill">{fill.children}</div>;

// helpers ///////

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
