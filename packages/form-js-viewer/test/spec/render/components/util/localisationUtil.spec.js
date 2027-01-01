import { expect } from 'chai';
import {
  getLocaleDateFormat,
  getLocaleReadableDateFormat,
  getLocaleDateFlatpickrConfig,
  parseLocaleDate
} from '../../../../../src/render/components/util/localisationUtil.js';

import { pinLocaleForTests } from '../../../../TestHelper';

describe('localisationUtil', function () {
  let restoreLocale;

  before(function () {
    restoreLocale = pinLocaleForTests();
  });

  after(function () {
    restoreLocale();
  });

  describe('#getLocaleDateFormat', function () {
    it('should return the correct date format for a given locale', function () {
      // given
      const locale = 'de-DE';

      // when
      const dateFormat = getLocaleDateFormat(locale);

      // then
      expect(dateFormat).to.equal('d.M.yyyy');
    });

    it('should return the default date format for an unknown locale', function () {
      // given
      const locale = 'unknown';

      // when
      const dateFormat = getLocaleDateFormat(locale);

      // then
      expect(dateFormat).to.equal('M/d/yyyy');
    });

    it('should return a resonable format the country is missing', function () {
      // given
      const locale = 'de';

      // when
      const dateFormat = getLocaleDateFormat(locale);

      // then
      expect(dateFormat).to.equal('d.M.yyyy');
    });
  });

  describe('parseLocaleDate', function () {

    it('should parse digits without separators', function () {
      expect(parseLocaleDate('02152005', 'en-US').getTime()).to.equal(new Date(2005, 1, 15).getTime());
    });

    it('should reject an impossible date', function () {
      expect(parseLocaleDate('31091987', 'en-US')).not.to.exist;
    });

  });

  describe('#getLocaleDateFlatpickrConfig', function () {
    it('should return the correct date format for a given locale', function () {
      // given
      const locale = 'de-DE';

      // when
      const dateFormat = getLocaleDateFlatpickrConfig(locale);

      // then
      expect(dateFormat).to.equal('j.n.Y');
    });

    it('should return the default date format for an unknown locale', function () {
      // given
      const locale = 'unknown';

      // when
      const dateFormat = getLocaleDateFlatpickrConfig(locale);

      // then
      expect(dateFormat).to.equal('n/j/Y');
    });

    it('should return a resonable format the country is missing', function () {
      // given
      const locale = 'de';

      // when
      const dateFormat = getLocaleDateFlatpickrConfig(locale);

      // then
      expect(dateFormat).to.equal('j.n.Y');
    });
  });

  describe('#getLocaleReadableDateFormat', function () {
    it('should return the correct date format for a given locale', function () {
      // given
      const locale = 'de-DE';

      // when
      const dateFormat = getLocaleReadableDateFormat(locale);

      // then
      expect(dateFormat).to.equal('dd.mm.yyyy');
    });

    it('should always return two digits for day and month', function () {
      // given
      const locale = 'am-et';

      // when
      const dateFormat = getLocaleReadableDateFormat(locale);

      // then
      expect(dateFormat).to.equal('dd/mm/yyyy');
    });

    it('should return the default date format for an unknown locale', function () {
      // given
      const locale = 'unknown';

      // when
      const dateFormat = getLocaleReadableDateFormat(locale);

      // then
      expect(dateFormat).to.equal('mm/dd/yyyy');
    });

    it('should return a resonable format the country is missing', function () {
      // given
      const locale = 'de';

      // when
      const dateFormat = getLocaleReadableDateFormat(locale);

      // then
      expect(dateFormat).to.equal('dd.mm.yyyy');
    });
  });
});
