import { expect } from 'chai';
import { sanitizeHTML } from '../../../../src/render/components/Sanitizer';

describe('Sanitizer', function () {
  describe('#sanitizeHTML', function () {
    it('should sanitize HTML', function () {
      // given
      const html = '<script>alert("foo")</script>';

      // when
      const sanitized = sanitizeHTML(html);

      // then
      expect(sanitized).to.equal('');
    });

    it('should sanitize HTML with attributes', function () {
      // given
      const html = '<script type="text/javascript">alert("foo")</script><h1>test</h1>';

      // when
      const sanitized = sanitizeHTML(html);

      // then
      expect(sanitized).to.equal('<h1>test</h1>');
    });

    it('should not clear safe HTML', function () {
      // given
      const html = '<p>foo</p>';

      // when
      const sanitized = sanitizeHTML(html);

      // then
      expect(sanitized).to.equal('<p>foo</p>');
    });

    describe('DOM clobbering', function () {
      it('should remove <name> attribute clobbering form', function () {
        // given
        const html = '<a name="submit">foo</a>';

        // when
        const sanitized = sanitizeHTML(html);

        // then
        expect(sanitized).to.equal('<a>foo</a>');
      });

      it('should remove <id> attribute clobbering document', function () {
        // given
        const html = '<p id="cookie">foo</p>';

        // when
        const sanitized = sanitizeHTML(html);

        // then
        expect(sanitized).to.equal('<p>foo</p>');
      });

      it('should keep non-clobbering <id> and <name> attributes', function () {
        // given
        const html = '<p id="foo">foo</p><a name="bar">bar</a>';

        // when
        const sanitized = sanitizeHTML(html);

        // then
        expect(sanitized).to.equal(html);
      });
    });
  });
});
