import { isEditedFromDefaultFactory } from '../Util';

import { AutoFocusSelectEntry } from '../components';

import {
  getOptionsSource,
  OPTIONS_SOURCES,
  OPTIONS_SOURCES_DEFAULTS,
  OPTIONS_SOURCES_LABELS,
  OPTIONS_SOURCES_PATHS,
} from '@bpmn-io/form-js-viewer';

const isOptionsSourceEdited = isEditedFromDefaultFactory(OPTIONS_SOURCES.STATIC);

export function OptionsSourceSelectEntry(props) {
  const { editField, field, id, translate } = props;

  return [
    {
      id: id + '-select',
      component: ValuesSourceSelect,
      isEdited: isOptionsSourceEdited,
      editField,
      field,
      translate,
    },
  ];
}

function ValuesSourceSelect(props) {
  const { editField, field, id, translate } = props;

  const getValue = getOptionsSource;

  const setValue = (value) => {
    let newField = field;

    const newProperties = {};

    newProperties[OPTIONS_SOURCES_PATHS[value]] = getOptionsSourceDefault(value, translate);

    newField = editField(field, newProperties);
    return newField;
  };

  const getOptionsSourceOptions = () => {
    return Object.values(OPTIONS_SOURCES).map((valueSource) => ({
      label: translate(OPTIONS_SOURCES_LABELS[valueSource]),
      value: valueSource,
    }));
  };

  return AutoFocusSelectEntry({
    autoFocusEntry: getAutoFocusEntryId(field),
    label: translate('Type'),
    element: field,
    getOptions: getOptionsSourceOptions,
    getValue,
    id,
    setValue,
  });
}

// helpers //////////

function getOptionsSourceDefault(source, translate) {
  const defaultValue = OPTIONS_SOURCES_DEFAULTS[source];

  if (Array.isArray(defaultValue)) {
    return defaultValue.map((option) => ({ ...option, label: translate(option.label) }));
  }

  return defaultValue;
}

function getAutoFocusEntryId(field) {
  const valuesSource = getOptionsSource(field);

  if (valuesSource === OPTIONS_SOURCES.EXPRESSION) {
    return 'optionsExpression-expression';
  } else if (valuesSource === OPTIONS_SOURCES.INPUT) {
    return 'dynamicOptions-key';
  } else if (valuesSource === OPTIONS_SOURCES.STATIC) {
    return 'staticOptions-0-label';
  }

  return null;
}
