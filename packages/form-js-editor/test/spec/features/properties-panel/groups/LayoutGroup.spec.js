import { expect } from 'chai';
import * as sinon from 'sinon';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact/pure';

import { LayoutGroup } from '../../../../../src/features/properties-panel/groups';

import { AUTO_OPTION_VALUE } from '../../../../../src/features/properties-panel/entries/ColumnsEntry';

import { TestPropertiesPanel, MockPropertiesPanelContext } from '../helper';
import { createMockInjector } from '../../../../helper/mocks';

describe('LayoutGroup', function () {
  afterEach(function () {
    return cleanup();
  });

  it('should NOT render for default', function () {
    // given
    const field = { type: 'default' };

    const injector = createMockInjector();
    const group = LayoutGroup(field, null, (type, strict) => injector.get(type, strict));

    // then
    expect(group).to.not.exist;
  });

  describe('columns', function () {
    it('should render for textfield', function () {
      // given
      const field = { type: 'textfield' };

      // when
      const { container } = renderLayoutGroup({ field });

      // then
      const columnsSelect = findSelect('columns', container);

      expect(columnsSelect).to.exist;
    });

    it('should read', function () {
      // given
      const field = {
        type: 'textfield',
        layout: {
          columns: 8,
        },
      };

      // when
      const { container } = renderLayoutGroup({ field });

      // then
      const columnsSelect = findSelect('columns', container);

      // then
      expect(columnsSelect).to.exist;
      expect(columnsSelect.value).to.equal('8');
    });

    it('should read - auto', function () {
      // given
      const field = {
        type: 'textfield',
      };

      // when
      const { container } = renderLayoutGroup({ field });

      // then
      const columnsSelect = findSelect('columns', container);

      // then
      expect(columnsSelect).to.exist;
      expect(columnsSelect.value).to.equal(AUTO_OPTION_VALUE);
    });

    it('should write', function () {
      // given
      const field = {
        type: 'textfield',
        layout: {
          columns: 8,
        },
      };

      const editFieldSpy = sinon.spy();

      const { container } = renderLayoutGroup({ field, editField: editFieldSpy });

      const columns = findSelect('columns', container);

      // when
      fireEvent.input(columns, { target: { value: '6' } });

      // then
      expect(editFieldSpy).to.have.been.calledWith(field, ['layout'], { columns: 6 });
      expect(field.layout.columns).to.equal(6);
    });

    it('should write - empty', function () {
      // given
      const field = {
        type: 'textfield',
        layout: {
          columns: 8,
        },
      };

      const editFieldSpy = sinon.spy();

      const { container } = renderLayoutGroup({ field, editField: editFieldSpy });

      const columns = findSelect('columns', container);

      // when
      fireEvent.input(columns, { target: { value: '' } });

      // then
      expect(editFieldSpy).to.have.been.calledWith(field, ['layout'], { columns: null });
      expect(field.layout.columns).to.equal(null);
    });

    it('should validate', function () {
      // given
      const field = {
        type: 'textfield',
        layout: {
          columns: 8,
        },
      };

      const editFieldSpy = sinon.spy();

      const check = (_, { columns }) => {
        if (columns === 6) {
          return { allowed: false, reason: '6 is not allowed' };
        }

        return { allowed: true };
      };

      const { container } = renderLayoutGroup({
        field,
        editField: editFieldSpy,
        services: {
          rules: {
            check,
          },
        },
      });

      const columns = findSelect('columns', container);

      // when
      fireEvent.input(columns, { target: { value: 6 } });

      // then
      expect(editFieldSpy).not.to.have.been.called;
      const error = screen.getByText('6 is not allowed');
      expect(error).to.exist;
    });

    it('should validate - without reason', function () {
      // given
      const field = {
        type: 'textfield',
        layout: {
          columns: 8,
        },
      };

      const editFieldSpy = sinon.spy();

      const check = (_, { columns }) => ({ allowed: columns !== 6 });

      const { container } = renderLayoutGroup({
        field,
        editField: editFieldSpy,
        services: {
          rules: {
            check,
          },
        },
      });

      const columns = findSelect('columns', container);

      // when
      fireEvent.input(columns, { target: { value: 6 } });

      // then
      expect(editFieldSpy).not.to.have.been.called;
      expect(screen.getByText('Not allowed')).to.exist;
    });
  });
});

// helper ///////////////

function renderLayoutGroup(options) {
  const { editField, field, services } = options;

  const injector = createMockInjector({}, options);

  const groups = [LayoutGroup(field, editField, (type, strict) => injector.get(type, strict))];

  return render(
    <MockPropertiesPanelContext services={services}>
      <TestPropertiesPanel field={field} groups={groups} />
    </MockPropertiesPanelContext>,
  );
}

function findSelect(id, container) {
  return container.querySelector(`select[name="${id}"]`);
}
