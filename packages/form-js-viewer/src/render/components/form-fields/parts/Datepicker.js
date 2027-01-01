import flatpickr from 'flatpickr';
import CalendarIcon from '../icons/Calendar.svg';

import { createEnterKeydownEvent, focusRelevantFlatpickerDay } from '../../util/dateTimeUtil';
import { getLocaleReadableDateFormat, getLocaleDateFlatpickrConfig, parseLocaleDate } from '../../util/localisationUtil';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { useDeepCompareMemoize } from '../../../hooks';

import { InputAdorner } from './InputAdorner';
import { Label } from '../../Label';

export function Datepicker(props) {
  const {
    label,
    domId,
    collapseLabelOnEmpty,
    onDateTimeBlur,
    onDateTimeFocus,
    required,
    disabled,
    disallowPassedDates,
    date: dateObject,
    readonly,
    setDate,
  } = props;

  /** @type {import("preact").RefObject<HTMLInputElement>} */
  const dateInputRef = useRef();

  /** @type {import("preact").RefObject<HTMLElement>} */
  const focusScopeRef = useRef();

  const [flatpickrInstance, setFlatpickrInstance] = useState(null);
  const [isInputDirty, setIsInputDirty] = useState(false);
  const [forceFocusCalendar, setForceFocusCalendar] = useState(false);

  // ensures we render based on date value instead of reference
  const date = useDeepCompareMemoize(dateObject);

  // shorts the date value back to the source
  useEffect(() => {
    if (!flatpickrInstance || !flatpickrInstance.config) return;

    flatpickrInstance.setDate(date, true);
    setIsInputDirty(false);
  }, [flatpickrInstance, date]);

  useEffect(() => {
    if (!forceFocusCalendar) return;

    focusRelevantFlatpickerDay(flatpickrInstance);
    setForceFocusCalendar(false);
  }, [flatpickrInstance, forceFocusCalendar]);

  // setup flatpickr instance
  useEffect(() => {
    let config = {
      allowInput: true,
      dateFormat: getLocaleDateFlatpickrConfig(),
      parseDate: (value) => parseLocaleDate(value),
      static: true,
      clickOpens: false,

      // TODO: support dates prior to 1900 (https://github.com/bpmn-io/form-js/issues/533)
      minDate: disallowPassedDates ? 'today' : '01/01/1900',
      errorHandler: () => {
        /* do nothing, we expect the values to sometimes be erronous and we don't want warnings polluting the console */
      },
    };

    const instance = flatpickr(dateInputRef.current, config);

    setFlatpickrInstance(instance);

    const onCalendarFocusOut = (e) => {
      if (!instance.calendarContainer.contains(e.relatedTarget) && e.relatedTarget != dateInputRef.current) {
        instance.close();
      }
    };

    // remove dirty tag to have mouse day selection prioritize input blur
    const onCalendarMouseDown = (e) => {
      if (e.target.classList.contains('flatpickr-day')) {
        setIsInputDirty(false);
      }
    };

    // when the dropdown of the datepickr opens, we register a few event handlers to re-implement some of the
    // flatpicker logic that was lost when setting allowInput to true
    instance.config.onOpen = [
      () => instance.calendarContainer.addEventListener('focusout', onCalendarFocusOut),
      () => instance.calendarContainer.addEventListener('mousedown', onCalendarMouseDown),
    ];

    instance.config.onClose = [
      () => instance.calendarContainer.removeEventListener('focusout', onCalendarFocusOut),
      () => instance.calendarContainer.removeEventListener('mousedown', onCalendarMouseDown),
    ];

    return () => {
      instance.destroy();
    };
  }, [disallowPassedDates]);

  // onChange is updated dynamically, so not to re-render the flatpicker every time it changes
  useEffect(() => {
    if (!flatpickrInstance || !flatpickrInstance.config) return;

    flatpickrInstance.config.onChange = [(date) => setDate(new Date(date)), () => setIsInputDirty(false)];
  }, [flatpickrInstance, setDate]);

  const onInputKeyDown = useCallback(
    (e) => {
      if (!flatpickrInstance) return;

      if (e.code === 'Escape') {
        flatpickrInstance.close();
      }

      if (e.code === 'ArrowDown') {
        if (isInputDirty) {
          // trigger an enter keypress to submit the new input, then focus calendar day on the next render cycle
          dateInputRef.current.dispatchEvent(createEnterKeydownEvent());
          setIsInputDirty(false);
          setForceFocusCalendar(true);
        } else {
          // focus calendar day immediately
          focusRelevantFlatpickerDay(flatpickrInstance);
        }

        e.preventDefault();
      }

      if (e.key === 'Enter') {
        setIsInputDirty(false);

        // the open calendar owns <Enter>: it commits the date, but does not submit the form
        if (flatpickrInstance.isOpen) {
          e.preventDefault();
        }
      }
    },
    [flatpickrInstance, isInputDirty],
  );

  const onInputFocus = useCallback(
    (e) => {
      if (!flatpickrInstance || focusScopeRef.current.contains(e.relatedTarget) || readonly) return;
      flatpickrInstance.open();
      onDateTimeFocus(e);
    },
    [flatpickrInstance, readonly, onDateTimeFocus],
  );

  // simulate an enter press on blur to make sure the date value is submitted in all scenarios
  const onInputBlur = useCallback(
    (e) => {
      const isFalseBlur = e.relatedTarget && e.relatedTarget.classList.contains('flatpickr-day');
      if (isFalseBlur) return;
      if (isInputDirty) {
        dateInputRef.current.dispatchEvent(createEnterKeydownEvent());
        setIsInputDirty(false);
      }

      onDateTimeBlur(e);
    },
    [isInputDirty, onDateTimeBlur],
  );

  return (
    <div class="fjs-datetime-subsection">
      <Label htmlFor={domId} label={label} collapseOnEmpty={collapseLabelOnEmpty} required={required} />
      <InputAdorner
        pre={<CalendarIcon />}
        disabled={disabled}
        readonly={readonly}
        rootRef={focusScopeRef}
        inputRef={dateInputRef}>
        <div class="fjs-datepicker" style={{ width: '100%' }}>
          <input
            ref={dateInputRef}
            type="text"
            id={domId}
            class="fjs-input"
            disabled={disabled}
            readOnly={readonly}
            placeholder={getLocaleReadableDateFormat()}
            autoComplete="off"
            onFocus={onInputFocus}
            onBlur={onInputBlur}
            onKeyDown={onInputKeyDown}
            onMouseDown={() => !flatpickrInstance.isOpen && !readonly && flatpickrInstance.open()}
            onInput={() => setIsInputDirty(true)}
            data-input
            aria-describedby={props['aria-describedby']}
          />
        </div>
      </InputAdorner>
    </div>
  );
}
