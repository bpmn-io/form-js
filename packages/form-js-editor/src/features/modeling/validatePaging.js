import { isPagedForm } from '@bpmn-io/form-js-viewer';

/**
 * Validate placement of pages and form controls. Paging conversion temporarily
 * mixes pages and ordinary fields, but must still leave form controls at root.
 */
export function validatePaging(form, types, targetParent, intoRow, converting = false, placement = {}) {
  const isRoot = targetParent === form;
  const isPaged = isPagedForm(form);
  const last = isRoot && form.components.at(-1);
  const footer = last?.type === 'formcontrols' ? last : null;

  for (const type of types) {
    if (type === 'formcontrols') {
      if (!isRoot || intoRow || types.length > 1 || placement.before || (footer && !placement.moving)) {
        return 'Form controls must appear at most once, last at the root of a form';
      }

      continue;
    }

    if (footer && (intoRow ? placement.row?.components.includes(footer.id) : placement.before === false)) {
      return 'Content must be placed above Form controls';
    }

    if (targetParent?.type === 'formcontrols' && type !== 'button') {
      return 'Form controls can only contain buttons';
    }

    if (type === 'page' && (!isRoot || (!isPaged && !converting) || intoRow || types.length > 1)) {
      return 'Pages can only be placed at the root of a multi-page form';
    }

    if (type !== 'page' && isRoot && isPaged && !converting) {
      return 'Multi-page forms can only contain pages and form controls at the root';
    }
  }
}
