import { expect } from 'chai';
import { bootstrapFormEditor, getFormEditor, inject } from 'test/TestHelper';

import { ContextPadModule } from 'src/features/context-pad';
import { ModelingModule } from 'src/features/modeling';
import { SelectionModule } from 'src/features/selection';

import schema from '../../form.json';

describe('features/context-pad', function () {
  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [ContextPadModule, ModelingModule, SelectionModule],
    }),
  );

  afterEach(function () {
    getFormEditor().destroy();
  });

  describe('FormFieldContextActions', function () {
    it('should be available', inject(function (formFieldContextActions) {
      expect(formFieldContextActions).to.exist;
    }));

    it('should register a provider', inject(function (formFieldContextActions) {
      // given
      const provider = {
        getContextPadEntries: function () {
          return { foo: { action: () => {}, title: 'Foo' } };
        },
      };

      // when
      formFieldContextActions.registerProvider(provider);

      // then
      const entries = formFieldContextActions.getEntries({ type: 'textfield' });

      expect(entries.foo).to.exist;
    }));

    it('should register a provider with priority', inject(function (formFieldContextActions) {
      // given - higher priority fires first, lower priority fires later (has last say)
      const highPriorityProvider = {
        getContextPadEntries: function () {
          return { foo: { action: () => {}, title: 'High' } };
        },
      };

      const lowPriorityProvider = {
        getContextPadEntries: function () {
          return { foo: { action: () => {}, title: 'Low' } };
        },
      };

      // when - register low priority (fires last) after high priority (fires first)
      formFieldContextActions.registerProvider(1500, highPriorityProvider);
      formFieldContextActions.registerProvider(500, lowPriorityProvider);

      // then - low priority provider fires last, so its entry wins
      const entries = formFieldContextActions.getEntries({ type: 'textfield' });

      expect(entries.foo).to.exist;
      expect(entries.foo.title).to.equal('Low');
    }));

    it('should support updater function from provider', inject(function (formFieldContextActions) {
      // given
      const plainProvider = {
        getContextPadEntries: function () {
          return { entryA: { action: () => {}, title: 'A' } };
        },
      };

      const updatingProvider = {
        getContextPadEntries: function () {
          return function (entries) {
            return { ...entries, entryB: { action: () => {}, title: 'B' } };
          };
        },
      };

      formFieldContextActions.registerProvider(plainProvider);
      formFieldContextActions.registerProvider(updatingProvider);

      // when
      const entries = formFieldContextActions.getEntries({ type: 'textfield' });

      // then
      expect(entries.entryA).to.exist;
      expect(entries.entryB).to.exist;
    }));
  });

  describe('AddActionProvider', function () {
    it('should provide add below and right for form fields', inject(function (
      formFieldContextActions,
      formFieldRegistry,
    ) {
      // given
      const textfield = formFieldRegistry.get('Textfield_1');

      // when
      const entries = formFieldContextActions.getEntries(textfield);

      // then
      expect(entries['add-below']).to.exist;
      expect(entries['add-right']).to.exist;
      expect(entries['add-inside']).not.to.exist;
    }));

    it('should provide add inside for containers', inject(function (formFieldContextActions, formFieldRegistry) {
      // given
      const group = formFieldRegistry.get('Group_1');

      // when
      const entries = formFieldContextActions.getEntries(group);

      // then
      expect(entries['add-below']).to.exist;
      expect(entries['add-right']).to.exist;
      expect(entries['add-inside']).to.exist;
    }));

    it('should open type picker on action', inject(function (formFieldContextActions, formFieldRegistry, eventBus) {
      // given
      const textfield = formFieldRegistry.get('Textfield_1');
      const entries = formFieldContextActions.getEntries(textfield);

      let opened;

      eventBus.on('typePicker.open', (event) => {
        opened = event;
      });

      const anchor = document.createElement('button');

      // when
      entries['add-below'].action({ stopPropagation() {}, currentTarget: anchor });

      // then
      expect(opened).to.exist;
      expect(opened.anchor).to.equal(anchor);
      expect(opened.target).to.eql(entries['add-below'].target);
      expect(opened.target.parent).to.equal(formFieldRegistry.get(textfield._parent));
      expect(opened.target.position).to.include({ kind: 'row' });
    }));
  });

  describe('DeleteActionProvider', function () {
    it('should provide delete entry for form fields', inject(function (formFieldContextActions, formFieldRegistry) {
      // given
      const textfield = formFieldRegistry.get('Textfield_1');

      // when
      const entries = formFieldContextActions.getEntries(textfield);

      // then
      expect(entries.delete).to.exist;
      expect(entries.delete.title).to.match(/Remove/);
      expect(entries.delete.action).to.be.a('function');
    }));

    it('should NOT provide delete entry for default form field', inject(function (
      formFieldContextActions,
      formFieldRegistry,
    ) {
      // given
      const root = formFieldRegistry.get('Form_1');

      // when
      const entries = formFieldContextActions.getEntries(root);

      // then
      expect(entries.delete).not.to.exist;
    }));

    it('should fall back to a generic remove title', inject(function (formFieldContextActions) {
      // given
      // a type without a palette entry, e.g. a component this editor does not know
      const formField = { type: 'unknown', id: 'Unknown_1' };

      // when
      const entries = formFieldContextActions.getEntries(formField);

      // then
      expect(entries.delete.title).to.eql('Remove form field');
    }));

    it('should remove field on action', inject(function (formFieldContextActions, formFieldRegistry, selection) {
      // given
      const textfield = formFieldRegistry.get('Textfield_1');

      selection.set(textfield);

      const entries = formFieldContextActions.getEntries(textfield);

      const mockEvent = { stopPropagation: () => {} };

      // when
      entries.delete.action(mockEvent);

      // then
      expect(formFieldRegistry.get('Textfield_1')).not.to.exist;
    }));

    it('should select next form field on action', inject(function (
      formFieldContextActions,
      formFieldRegistry,
      selection,
    ) {
      // given
      const textfield = formFieldRegistry.get('Textfield_1');

      selection.set(textfield);

      const entries = formFieldContextActions.getEntries(textfield);

      // when
      entries.delete.action({ stopPropagation: () => {} });

      // then
      expect(selection.get()).to.equal(formFieldRegistry.get('Textfield_2'));
    }));

    it('should interpolate the field label into the title', inject(function (
      formFieldContextActions,
      formFieldRegistry,
    ) {
      // given
      const textfield = formFieldRegistry.get('Textfield_1');

      // when
      const entries = formFieldContextActions.getEntries(textfield);

      // then
      expect(entries.delete.title).to.eql('Remove Text field');
    }));
  });
});

describe('features/context-pad - custom translate', function () {
  const dictionary = {
    'Remove {label}': '{label} entfernen',
    'Text field': 'Textfeld',
  };

  const translate = (template, replacements = {}) =>
    (dictionary[template] || template).replace(/{([^}]+)}/g, (_, key) => replacements[key] || '{' + key + '}');

  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [ContextPadModule, ModelingModule, SelectionModule],
      additionalModules: [{ translate: ['value', translate] }],
    }),
  );

  afterEach(function () {
    getFormEditor().destroy();
  });

  describe('DeleteActionProvider', function () {
    it('should translate the title through a static key', inject(function (formFieldContextActions, formFieldRegistry) {
      // given
      const textfield = formFieldRegistry.get('Textfield_1');

      // when
      const entries = formFieldContextActions.getEntries(textfield);

      // then
      expect(entries.delete.title).to.eql('Textfeld entfernen');
    }));
  });
});
