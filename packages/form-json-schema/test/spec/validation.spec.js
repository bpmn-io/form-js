const { expect } = require('chai');

const util = require('util');

const schema = require('../../resources/schema.json');

const errorMessages = require('../../resources/error-messages.json');

const { createValidator } = require('../helpers');

const validator = createValidator(schema, errorMessages);

describe('validation', function () {
  function validateForm(template) {
    const valid = validator(template);

    const errors = validator.errors;

    return {
      valid,
      errors,
    };
  }

  function testForm(name, file, only = false) {
    if (!file) {
      file = `../fixtures/${name}.js`;
    }

    (only ? it.only : it)('should validate form - ' + name, async function () {
      // given
      const testDefinition = await import(file);

      const { errors: expectedErrors, form } = testDefinition;

      // when
      const { errors } = validateForm(form);

      if (only) {
        printNested(errors);
      }

      // then
      expect(errors).to.eql(expectedErrors);
    });
  }

  // eslint-disable-next-line no-unused-vars
  function testOnly(name, file) {
    return testForm(name, file, true);
  }

  testForm('simple');

  testForm('complex');

  testForm('groups');

  testForm('pages');

  it('accepts a form controls container at the root alongside pages or fields', function () {
    const controls = { type: 'formcontrols', components: [{ type: 'button', action: 'next' }] };

    expect(validateForm({ type: 'default', components: [{ type: 'page', components: [] }, controls] }).valid).to.be
      .true;
    expect(validateForm({ type: 'default', components: [{ type: 'textfield', key: 'name' }, controls] }).valid).to.be
      .true;
  });

  it('rejects nested form controls and non-button children', function () {
    expect(
      validateForm({
        type: 'default',
        components: [{ type: 'group', components: [{ type: 'formcontrols', components: [] }] }],
      }).valid,
    ).to.be.false;
    expect(
      validateForm({
        type: 'default',
        components: [{ type: 'formcontrols', components: [{ type: 'textfield', key: 'name' }] }],
      }).valid,
    ).to.be.false;
  });

  testForm('page-mixed-not-allowed');

  testForm('page-nested-not-allowed');

  testForm('page-path-not-allowed');

  testForm('schemaVersion-not-supported');

  testForm('expression-properties');

  testForm('increment');

  testForm('no-action');

  testForm('no-subtype');

  testForm('no-values-property');

  testForm('dynamiclists');

  testForm('verticalAlignment');

  testForm('verticalAlignment-invalid');

  testForm('validate-validationType');

  testForm('layout-empty-row');

  testForm('iframe');

  testForm('signal');

  describe('rules - required properties', function () {
    testForm('no-key');

    testForm('signal-name-required');
  });

  describe('rules - allowed properties', function () {
    testForm('text-not-allowed');

    testForm('content-not-allowed');

    testForm('label-not-allowed');

    testForm('description-not-allowed');

    testForm('key-not-allowed');

    testForm('disabled-not-allowed');

    testForm('expression-field-expression-required');

    testForm('action-not-allowed');

    testForm('signal-not-allowed');

    testForm('source-not-allowed');

    testForm('alt-not-allowed');

    testForm('subtype-not-allowed');

    testForm('dateLabel-not-allowed');

    testForm('disallowPassedDates-not-allowed');

    testForm('timeLabel-not-allowed');

    testForm('timeInterval-not-allowed');

    testForm('use24h-not-allowed');

    testForm('timeSerializingFormat-not-allowed');

    testForm('increment-not-allowed');

    testForm('decimalDigits-not-allowed');

    testForm('serializeToString-not-allowed');

    testForm('searchable-not-allowed');

    testForm('validate-not-allowed');

    testForm('values-not-allowed');

    testForm('valuesKey-not-allowed');

    testForm('valuesExpression-not-allowed');

    testForm('validate-max-not-allowed');

    testForm('validate-min-not-allowed');

    testForm('validate-pattern-not-allowed');

    testForm('validate-patternErrorMessage-not-allowed');

    testForm('validate-patternErrorMessage-without-pattern');

    testForm('validate-validationType-not-allowed');

    testForm('validate-maxLength-not-allowed');

    testForm('validate-minLength-not-allowed');

    testForm('appearance-prefixAdorner-not-allowed');

    testForm('appearance-suffixAdorner-not-allowed');

    testForm('defaultValue-not-allowed');

    testForm('height-not-allowed');

    testForm('showOutline-not-allowed');

    testForm('path-not-allowed');

    testForm('readonly-not-allowed');

    testForm('verticalAlignment-not-allowed');

    testForm('components-not-allowed');

    testForm('columns-not-allowed');

    testForm('columnsExpression-not-allowed');

    testForm('rowCount-not-allowed');

    testForm('dataSource-not-allowed');

    testForm('columns-columnsExpression-exclusive');

    testForm('filepicker');

    testForm('accept-not-allowed');

    testForm('multiple-not-allowed');

    testForm('documentPreview');

    testForm('maxHeight-not-allowed');
  });

  describe('rules - default', function () {
    testForm('layout-not-allowed');

    testForm('properties-not-allowed');

    testForm('conditional-not-allowed');
  });

  describe('rules - defaultValue type', function () {
    testForm('defaultValue-no-boolean');

    testForm('defaultValue-no-string');

    testForm('defaultValue-no-string-or-number');

    testForm('defaultValue-no-array');

    testForm('rowCount-no-number');

    testForm('dynamic-list-properties');

    testForm('dynamic-list-properties-not-allowed');
  });

  describe('format', function () {
    testForm('key-invalid');

    testForm('path-invalid');

    testForm('valuesKey-invalid');
  });
});

// helpers /////////////////

function printNested(object) {
  console.log(
    util.inspect(object, {
      showHidden: false,
      depth: null,
      colors: true,
    }),
  );
}
