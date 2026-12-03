import { expect } from 'chai';

import { createDragger } from '../../../../src/render/components/Util';

describe('render/components/Util', function () {
  describe('createDragger', function () {
    afterEach(function () {
      // clean up document listeners
      document.dispatchEvent(new Event('dragend'));
    });

    it('should hide drag preview image', function () {
      // given
      const dragImages = [];

      const event = {
        clientX: 0,
        clientY: 0,
        dataTransfer: {
          setDragImage: (image) => dragImages.push(image),
        },
      };

      // when
      createDragger(() => {})(event);
      createDragger(() => {})(event);

      // then
      const [dragImage, otherDragImage] = dragImages;

      expect(dragImage).to.be.instanceOf(HTMLImageElement);

      // image is loaded upfront and shared across drags,
      // otherwise browsers show the default drag preview
      expect(dragImage.complete).to.be.true;
      expect(dragImage.naturalWidth).to.equal(1);
      expect(otherDragImage).to.equal(dragImage);
    });
  });
});
