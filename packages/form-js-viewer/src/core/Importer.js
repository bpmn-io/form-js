import { clone } from '../util';

export class Importer {
  /**
   * @constructor
   * @param { import('./FormFieldRegistry').FormFieldRegistry } formFieldRegistry
   * @param { import('./PathRegistry').PathRegistry } pathRegistry
   * @param { import('./FieldFactory').FieldFactory } fieldFactory
   * @param { import('./FormLayouter').FormLayouter } formLayouter
   */
  constructor(formFieldRegistry, pathRegistry, fieldFactory, formLayouter) {
    this._formFieldRegistry = formFieldRegistry;
    this._pathRegistry = pathRegistry;
    this._fieldFactory = fieldFactory;
    this._formLayouter = formLayouter;
  }

  /**
   * Import schema creating rows, fields, attaching additional
   * information to each field and adding fields to the
   * field registry.
   *
   * Additional information attached:
   *
   *   * `id` (unless present)
   *   * `_parent`
   *   * `_path`
   *
   * @param {any} schema
   *
   * @typedef {{ warnings: Error[], schema: any }} ImportResult
   * @returns {ImportResult}
   */
  importSchema(schema) {
    // TODO: Add warnings
    const warnings = [];

    try {
      this._cleanup();
      const importedSchema = this.importFormField(clone(schema));
      this._formLayouter.calculateLayout(clone(importedSchema));

      return {
        schema: importedSchema,
        warnings,
      };
    } catch (err) {
      this._cleanup();
      err.warnings = warnings;
      throw err;
    }
  }

  _cleanup() {
    this._formLayouter.clear();
    this._formFieldRegistry.clear();
    this._pathRegistry.clear();
  }

  /**
   * @param {{[x: string]: any}} fieldAttrs
   * @param {String} [parentId]
   * @param {number} [index]
   *
   * @return {any} field
   */
  importFormField(fieldAttrs, parentId, index) {
    const { components } = fieldAttrs;

    let parent, path;

    if (parentId) {
      parent = this._formFieldRegistry.get(parentId);
    }

    // set form field path
    path = parent ? [...parent._path, 'components', index] : [];

    const field = this._fieldFactory.create(
      {
        ...fieldAttrs,
        _path: path,
        _parent: parentId,
      },
      false,
    );

    this._formFieldRegistry.add(field);

    if (components) {
      field.components = this.importFormFields(components, field.id);
    }

    return field;
  }

  /**
   * @param {Array<any>} components
   * @param {string} parentId
   *
   * @return {Array<any>} imported components
   */
  importFormFields(components, parentId) {
    validateActions(components, this._formFieldRegistry.get(parentId));

    return components.map((component, index) => {
      return this.importFormField(component, parentId, index);
    });
  }
}

Importer.$inject = ['formFieldRegistry', 'pathRegistry', 'fieldFactory', 'formLayouter'];

/**
 * Form actions go last at the root of a form, in a row of their own, and contain only buttons.
 *
 * @param {Array<any>} components
 * @param {any} parent
 */
function validateActions(components, parent) {
  const index = components.findIndex((component) => component.type === 'actions');

  if (index !== -1 && (parent._parent || index !== components.length - 1)) {
    throw new Error('form actions must be the last component at the root of a form');
  }

  const row = index !== -1 && components[index].layout && components[index].layout.row;

  if (row && components.some((component, i) => i !== index && component.layout && component.layout.row === row)) {
    throw new Error('form actions must have a row of their own');
  }

  if (parent.type === 'actions' && components.some((component) => component.type !== 'button')) {
    throw new Error('form actions can only contain buttons');
  }
}
