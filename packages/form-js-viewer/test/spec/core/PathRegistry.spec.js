import { expect } from 'chai';
import * as sinon from 'sinon';
import { bootstrapForm, getForm, inject } from 'test/TestHelper';

describe('PathRegistry', function () {
  let localPathRegistry, localFormFieldRegistry;

  beforeEach(bootstrapForm());

  beforeEach(inject(function (pathRegistry, formFieldRegistry) {
    localPathRegistry = pathRegistry;
    localFormFieldRegistry = formFieldRegistry;
  }));

  afterEach(function () {
    getForm().destroy();
  });

  describe('#canClaimPath', function () {
    it('should claim path when available', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      const canClaim = localPathRegistry.canClaimPath(path);

      // then
      expect(canClaim).to.be.true;
    });

    it('should NOT allow path claim when unavailable (closed over open)', function () {
      // given
      const path = ['foo', 'bar'];
      localPathRegistry.claimPath(path);

      // when
      const canClaim = localPathRegistry.canClaimPath(path, { isClosed: true });

      // then
      expect(canClaim).to.be.false;
    });

    it('should NOT allow path claim when unavailable (closed over closed)', function () {
      // given
      const path = ['foo', 'bar'];
      localPathRegistry.claimPath(path, { isClosed: true });

      // when
      const canClaim = localPathRegistry.canClaimPath(path, { isClosed: true });

      // then
      expect(canClaim).to.be.false;
    });

    it('should NOT allow path claim when unavailable (open over closed)', function () {
      // given
      const path = ['foo', 'bar'];
      localPathRegistry.claimPath(path, { isClosed: true });

      // when
      const canClaim = localPathRegistry.canClaimPath(path);

      // then
      expect(canClaim).to.be.false;
    });

    it('should NOT allow path claim when unavailable (repeatable over open)', function () {
      // given
      const path = ['foo', 'bar'];
      localPathRegistry.claimPath(path);

      // when
      const canClaim = localPathRegistry.canClaimPath(path, { isRepeatable: true });

      // then
      expect(canClaim).to.be.false;
    });

    it('should NOT allow path claim when unavailable (repeatable over closed)', function () {
      // given
      const path = ['foo', 'bar'];
      localPathRegistry.claimPath(path, { isClosed: true });

      // when
      const canClaim = localPathRegistry.canClaimPath(path, { isRepeatable: true });

      // then
      expect(canClaim).to.be.false;
    });
  });

  describe('#getClaimConflict', function () {
    it('should return null when available', function () {
      // when
      const conflict = localPathRegistry.getClaimConflict(['foo', 'bar'], { isClosed: true });

      // then
      expect(conflict).to.be.null;
    });

    it('should report claimed prefix', function () {
      // given
      localPathRegistry.claimPath(['foo'], { isClosed: true });

      // when
      const conflict = localPathRegistry.getClaimConflict(['foo', 'bar'], { isClosed: true });

      // then
      expect(conflict).to.eql({ type: 'claimed', path: ['foo'] });
    });

    it('should report claimed path (closed over open)', function () {
      // given
      localPathRegistry.claimPath(['foo', 'bar']);

      // when
      const conflict = localPathRegistry.getClaimConflict(['foo', 'bar'], { isClosed: true });

      // then
      expect(conflict).to.eql({ type: 'claimed', path: ['foo', 'bar'] });
    });

    it('should report repeater crossing', function () {
      // given
      localPathRegistry.claimPath(['list'], { isRepeatable: true, claimerId: 'List_1' });

      // when
      const conflict = localPathRegistry.getClaimConflict(['list', 'bar'], {
        isClosed: true,
        knownAncestorIds: ['Form_1'],
      });

      // then
      expect(conflict).to.eql({ type: 'repeater', path: ['list'], repeaterId: 'List_1' });
    });
  });

  describe('#claimPath', function () {
    it('should NOT throw error when two same open paths are claimed', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path);

      // then
      expect(() => localPathRegistry.claimPath(path)).to.not.throw();
    });

    it('should throw error when two same closed paths are claimed', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path, { isClosed: true });

      // then
      expect(() => localPathRegistry.claimPath(path, { isClosed: true })).to.throw("cannot claim path 'foo.bar'");
    });

    it('should throw error if a closed path is opened on an open path', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path);

      // then
      expect(() => localPathRegistry.claimPath(path, { isClosed: true })).to.throw("cannot claim path 'foo.bar'");
    });

    it('should throw error if an open path is opened on a closed path', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path, { isClosed: true });

      // then
      expect(() => localPathRegistry.claimPath(path)).to.throw("cannot claim path 'foo.bar'");
    });

    it('should NOT throw an error if a closed subpath is opened on an open path', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path);

      // then
      expect(() => localPathRegistry.claimPath(['foo', 'bar', 'baz'], { isClosed: true })).to.not.throw();
    });

    it('should throw an error if a closed subpath is opened on a closed path', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path, { isClosed: true });

      // then
      expect(() => localPathRegistry.claimPath(['foo', 'bar', 'baz'], { isClosed: true })).to.throw(
        "cannot claim path 'foo.bar.baz'",
      );
    });

    it('should throw an error if a closed subpath is opened on a repeatable path (not an ancestor)', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path, { isRepeatable: true });

      // then
      expect(() =>
        localPathRegistry.claimPath(['foo', 'bar', 'baz'], { isClosed: true, claimerId: 'id_foo' }),
      ).to.throw("cannot claim path 'foo.bar.baz'");
    });

    it('should not throw an error if a closed subpath is opened on a repeatable path (ancestor)', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path, { isRepeatable: true, claimerId: 'foo' });

      // then
      expect(() =>
        localPathRegistry.claimPath(['foo', 'bar', 'baz'], { isClosed: true, knownAncestorIds: ['foo'] }),
      ).to.not.throw();
    });

    it('should claim, unclaim and claim again without issue (open)', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path);
      localPathRegistry.unclaimPath(path);

      // then
      expect(() => localPathRegistry.claimPath(path)).to.not.throw();
    });

    it('should claim, unclaim and claim again without issue (closed)', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path, { isClosed: true });
      localPathRegistry.unclaimPath(path);

      // then
      expect(() => localPathRegistry.claimPath(path, { isClosed: true })).to.not.throw();
    });

    it('should claim, unclaim and claim again without issue (repeatable)', function () {
      // given
      const path = ['foo', 'bar'];

      // when
      localPathRegistry.claimPath(path, { isRepeatable: true });
      localPathRegistry.unclaimPath(path);

      // then
      expect(() => localPathRegistry.claimPath(path, { isRepeatable: true })).to.not.throw();
    });
  });

  describe('#unclaimPath', function () {
    it('should throw error when no path found', function () {
      // given
      const path = ['foo', 'bar'];

      // then
      expect(() => localPathRegistry.unclaimPath(path)).to.throw("no open path found for 'foo.bar'");
    });
  });

  describe('#executeRecursivelyOnFields', function () {
    it('should execute function recursively', function () {
      // given
      const field = {
        type: 'group',
        components: [{ type: 'textfield' }, { type: 'textfield' }, { type: 'image' }],
      };

      const spyFn = sinon.spy();

      // when
      localPathRegistry.executeRecursivelyOnFields(field, spyFn);

      // then
      expect(spyFn).to.have.been.calledThrice;
    });

    it('should not execute at all for non-bound fields', function () {
      // given
      const field = {
        type: 'default',
        components: [{ type: 'image' }, { type: 'image' }, { type: 'image' }],
      };

      const spyFn = sinon.spy();

      // when
      localPathRegistry.executeRecursivelyOnFields(field, spyFn);

      // then
      expect(spyFn).to.not.have.been.called;
    });

    it('should pass context down recursively', function () {
      // given
      const field = {
        type: 'group',
        components: [{ type: 'textfield' }, { type: 'textfield' }, { type: 'image' }],
      };

      const spyFn = sinon.spy();

      // when
      localPathRegistry.executeRecursivelyOnFields(field, spyFn, { foo: 'bar' });

      // then
      expect(spyFn).to.have.been.calledThrice;
      expect(spyFn.firstCall.args[0].context).to.eql({ foo: 'bar' });
      expect(spyFn.secondCall.args[0].context).to.eql({ foo: 'bar' });
    });

    it('should pass isClosed state to function', function () {
      // given
      const field = {
        type: 'group',
        components: [{ type: 'textfield' }, { type: 'textfield' }, { type: 'image' }],
      };

      const spyFn = sinon.spy();

      // when
      localPathRegistry.executeRecursivelyOnFields(field, spyFn);

      // then
      expect(spyFn).to.have.been.calledThrice;
      expect(spyFn.firstCall.args[0].isClosed).to.be.false;
      expect(spyFn.secondCall.args[0].isClosed).to.be.true;
    });

    it('should execute function on nested containers without a path', inject(function (formFields) {
      // given
      const Container = () => null;

      Container.config = { type: 'container', keyed: false, create: () => ({ components: [] }) };

      formFields.register('container', Container);

      const field = {
        type: 'default',
        components: [{ type: 'container', _parent: 'Form_1', components: [{ type: 'textfield' }] }],
      };

      const spyFn = sinon.spy();

      // when
      localPathRegistry.executeRecursivelyOnFields(field, spyFn);

      // then
      // e.g. to cascade the hide condition of the container
      expect(spyFn).to.have.been.calledTwice;
      expect(spyFn.firstCall.args[0].field).to.equal(field.components[0]);
      expect(spyFn.firstCall.args[0].isClosed).to.be.false;
    }));
  });

  describe('#getValuePath', function () {
    it('should get simple value path', function () {
      // given
      const field = {
        id: 'FooID',
        type: 'textfield',
        key: 'foo',
      };

      // when
      const result = localPathRegistry.getValuePath(field);

      // then
      expect(result).to.eql(['foo']);
    });

    it('should get value path with replacement', function () {
      // given
      const field = {
        id: 'FooID',
        type: 'textfield',
        key: 'foo',
      };

      const options = { replacements: { FooID: 'bar' } };

      // when
      const result = localPathRegistry.getValuePath(field, options);

      // then
      expect(result).to.eql(['bar']);
    });

    it('should get value path with parent', function () {
      // given
      const parent = {
        id: 'BarID',
        type: 'group',
        path: 'bar',
      };

      const child = {
        id: 'FooID',
        type: 'textfield',
        key: 'foo',
        _parent: 'BarID',
      };

      localFormFieldRegistry.add(parent);

      // when
      const result = localPathRegistry.getValuePath(child);

      // then
      expect(result).to.eql(['bar', 'foo']);
    });

    it('should get value path with empty parent', function () {
      // given
      const parent = {
        id: 'BarID',
        type: 'group',
        path: '',
      };

      const child = {
        id: 'FooID',
        type: 'textfield',
        key: 'foo',
        _parent: 'BarID',
      };

      localFormFieldRegistry.add(parent);

      // when
      const result = localPathRegistry.getValuePath(child);

      // then
      expect(result).to.eql(['foo']);
    });

    it('should get value path with parent and replacement', function () {
      // given
      const parent = {
        id: 'BarID',
        type: 'group',
        path: 'bar',
      };

      const child = {
        id: 'FooID',
        type: 'textfield',
        key: 'foo',
        _parent: 'BarID',
      };

      localFormFieldRegistry.add(parent);
      const options = { replacements: { BarID: 'baz' } };

      // when
      const result = localPathRegistry.getValuePath(child, options);

      // then
      expect(result).to.eql(['baz', 'foo']);
    });

    it('should get value path with multiple levels of parents', function () {
      // given
      const grandparent = {
        id: 'GrandparentID',
        type: 'group',
        path: 'grandparent',
      };

      const parent = {
        id: 'ParentID',
        type: 'group',
        path: 'parent',
        _parent: 'GrandparentID',
      };

      const child = {
        id: 'ChildID',
        type: 'textfield',
        key: 'child',
        _parent: 'ParentID',
      };

      localFormFieldRegistry.add(grandparent);
      localFormFieldRegistry.add(parent);

      // when
      const result = localPathRegistry.getValuePath(child);

      // then
      expect(result).to.eql(['grandparent', 'parent', 'child']);
    });

    it('should get value path with multiple levels of parents with dot accessed paths', function () {
      // given
      const grandparent = {
        id: 'GrandparentID',
        type: 'group',
        path: 'grandparent.a',
      };

      const parent = {
        id: 'ParentID',
        type: 'group',
        path: 'parent.b',
        _parent: 'GrandparentID',
      };

      const child = {
        id: 'ChildID',
        type: 'textfield',
        key: 'child.c',
        _parent: 'ParentID',
      };

      localFormFieldRegistry.add(grandparent);
      localFormFieldRegistry.add(parent);

      // when
      const result = localPathRegistry.getValuePath(child);

      // then
      expect(result).to.eql(['grandparent', 'a', 'parent', 'b', 'child', 'c']);
    });
  });

  describe('#clear', function () {
    it('should clear all paths', function () {
      // given
      localPathRegistry.claimPath(['foo', 'bar'], false);
      localPathRegistry.claimPath(['foo', 'bar', 'baz'], true);
      localPathRegistry.claimPath(['foo', 'bar', 'qux'], true);

      // when
      localPathRegistry.clear();

      // then
      expect(localPathRegistry._dataPaths).to.be.empty;
    });
  });
});
