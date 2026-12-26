import { expect } from 'chai';
import { bootstrapFormEditor, getFormEditor, inject } from 'test/TestHelper';

import { AddTargetsModule } from 'src/features/add-targets';
import { ModelingModule } from 'src/features/modeling';

import schema from '../../form-rows.json';

describe('features/add-targets', function () {
  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [AddTargetsModule, ModelingModule],
    }),
  );

  afterEach(function () {
    getFormEditor().destroy();
  });

  describe('#getTargets', function () {
    it('should offer <below> and <right> for form field', inject(function (addTargets, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Radio_1');

      // when
      const targets = addTargets.getTargets(formField);

      // then
      expect(targets.map((target) => target.id)).to.eql(['below', 'right']);
      expect(targets.every((target) => target.allowed)).to.be.true;
    }));

    it('should offer <inside> for container', inject(function (addTargets, formFieldRegistry, modeling) {
      // given
      const group = modeling.addFormField({ type: 'group', components: [] }, formFieldRegistry.get('Form_1'));

      // when
      const targets = addTargets.getTargets(group);

      // then
      expect(targets.map((target) => target.id)).to.eql(['below', 'right', 'inside']);
      expect(targets.every((target) => target.allowed)).to.be.true;
    }));

    it('should reject <right> in a full row', inject(function (addTargets, formFieldRegistry) {
      // given
      const formField = formFieldRegistry.get('Textfield_1');

      // when
      const right = addTargets.getTargets(formField).find((target) => target.id === 'right');

      // then
      expect(right.allowed).to.be.false;
      expect(right.reason).to.exist;
    }));
  });
});
