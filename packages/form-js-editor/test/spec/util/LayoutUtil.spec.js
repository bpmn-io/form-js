import { expect } from 'chai';

import { fitsRow, getRowFit, resizeColumns, resizeLeft, resizeRight } from 'src/util/LayoutUtil';

describe('util/LayoutUtil', function () {
  describe('fitsRow', function () {
    it('should fit fixed and auto fields', function () {
      expect(fitsRow([8, 6, null])).to.be.true;
    });

    it('should NOT fit if auto fields lack room', function () {
      expect(fitsRow([8, 8, null])).to.be.false;
    });
  });

  describe('getRowFit', function () {
    it('should fit', function () {
      expect(getRowFit([8, null], 6)).to.eql('fits');
    });

    it('should fit once auto sized', function () {
      expect(getRowFit([8, 4], 6)).to.eql('auto');
    });

    it('should overflow', function () {
      expect(getRowFit([8, 8], 6)).to.eql('overflow');
      expect(getRowFit([8, 8], null)).to.eql('overflow');
    });
  });

  describe('resizeColumns', function () {
    it('should resize field only', function () {
      expect(resizeColumns([8, 8], 0, 4)).to.eql([4, 8]);
    });

    it('should shrink right neighbor', function () {
      expect(resizeColumns([8, 8], 0, 10, 'right')).to.eql([10, 6]);
    });

    it('should trade with left neighbor', function () {
      expect(resizeColumns([8, 8], 1, 10, 'left')).to.eql([6, 10]);
    });

    it('should keep auto sized left neighbor', function () {
      expect(resizeColumns([null, null], 1, 10, 'left')).to.eql([null, 10]);
    });
  });

  describe('resizeRight', function () {
    it('should grow into free space', function () {
      // given
      const start = { index: 0, columns: [6], spans: [6] };

      // when
      const columns = resizeRight(start, 10);

      // then
      expect(columns).to.eql([10]);
    });

    it('should shrink fixed neighbor', function () {
      // given
      const start = { index: 0, columns: [6, 10], spans: [6, 10] };

      // when
      const columns = resizeRight(start, 8);

      // then
      expect(columns).to.eql([8, 8]);
    });

    it('should NOT grow fixed neighbors when shrinking', function () {
      // given
      const start = { index: 0, columns: [8, 8], spans: [8, 8] };

      // when
      const columns = resizeRight(start, 5);

      // then
      expect(columns).to.eql([5, 8]);
    });

    it('should grow into free space before shrinking fixed neighbors', function () {
      // given
      const start = { index: 0, columns: [5, 8], spans: [5, 8] };

      // when
      const columns = resizeRight(start, 8);

      // then
      expect(columns).to.eql([8, 8]);
    });

    it('should shrink fixed neighbor once free space is used up', function () {
      // given
      const start = { index: 0, columns: [5, 8], spans: [5, 8] };

      // when
      const columns = resizeRight(start, 10);

      // then
      expect(columns).to.eql([10, 6]);
    });

    it('should leave room for auto neighbors', function () {
      // given
      const start = { index: 0, columns: [6, null], spans: [6, 10] };

      // when
      const columns = resizeRight(start, 16);

      // then
      expect(columns).to.eql([14, null]);
    });

    it('should fix auto fields to the left', function () {
      // given
      const start = { index: 1, columns: [null, 4], spans: [12, 4] };

      // when
      const columns = resizeRight(start, 14);

      // then
      expect(columns).to.eql([12, 2]);
    });

    it('should fix auto field to the left when leaving free space', function () {
      // given
      const start = { index: 1, columns: [null, null], spans: [8, 8] };

      // when
      const columns = resizeRight(start, 13);

      // then
      expect(columns).to.eql([8, 5]);
    });

    it('should keep auto fields auto', function () {
      // given
      const start = { index: 1, columns: [null, 4, 6], spans: [6, 4, 6] };

      // when
      const columns = resizeRight(start, 12);

      // then
      expect(columns).to.eql([null, 6, 4]);
    });

    it('should respect minimum columns', function () {
      // given
      const start = { index: 0, columns: [6], spans: [6] };

      // when
      const columns = resizeRight(start, 0);

      // then
      expect(columns).to.eql([2]);
    });

    it('should NOT resize at own edge with rounded auto spans', function () {
      // given
      const start = { index: 2, columns: [null, null, 5], spans: [5.5, 5.5, 5] };

      // when
      const columns = resizeRight(start, 16);

      // then
      expect(columns).to.eql([null, null, 5]);
    });

    it('should NOT shrink last field when dragged beyond row', function () {
      // given
      const start = { index: 2, columns: [null, null, 5], spans: [5.5, 5.5, 5] };

      // when
      const columns = resizeRight(start, 17);

      // then
      expect(columns).to.eql([null, null, 5]);
    });
  });

  describe('resizeLeft', function () {
    it('should trade columns with left neighbor', function () {
      // given
      const start = { index: 1, columns: [8, 8], spans: [8, 8] };

      // when
      const columns = resizeLeft(start, 6);

      // then
      expect(columns).to.eql([6, 10]);
    });

    it('should fit row with rounded auto spans', function () {
      // given
      const start = { index: 2, columns: [null, null, 5], spans: [5.5, 5.5, 5] };

      // when
      const columns = resizeLeft(start, 10);

      // then
      expect(columns).to.eql([6, 4, 6]);
    });

    it('should NOT resize at own edge with rounded auto spans', function () {
      // given
      const start = { index: 3, columns: [null, null, null, 2], spans: [14 / 3, 14 / 3, 14 / 3, 2] };

      // when
      const columns = resizeLeft(start, 14);

      // then
      expect(columns).to.eql([null, null, null, 2]);
    });

    it('should move the edge shared with left neighbor', function () {
      // given
      const start = { index: 1, columns: [8, 8], spans: [8, 8] };

      // when
      const columns = resizeLeft(start, 11);

      // then
      expect(columns).to.eql([11, 5]);
    });

    it('should keep auto neighbor auto', function () {
      // given
      const start = { index: 1, columns: [null, null], spans: [8, 8] };

      // when
      const columns = resizeLeft(start, 5);

      // then
      expect(columns).to.eql([null, 11]);
    });

    it('should respect minimum columns', function () {
      // given
      const start = { index: 1, columns: [8, 8], spans: [8, 8] };

      // when
      const columns = resizeLeft(start, 15);

      // then
      expect(columns).to.eql([14, 2]);
    });

    it('should NOT resize first field', function () {
      // given
      const start = { index: 0, columns: [8, 8], spans: [8, 8] };

      // when
      const columns = resizeLeft(start, 6);

      // then
      expect(columns).to.eql([8, 8]);
    });
  });
});
