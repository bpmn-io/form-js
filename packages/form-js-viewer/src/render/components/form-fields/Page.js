import classNames from 'classnames';
import { useContext } from 'preact/hooks';
import { FormRenderContext } from '../../context';
import { formFieldClasses } from '../Util';
import { Label } from '../Label';
import { ChildrenRenderer, RowsRenderer } from './parts/ChildrenRenderer';

/**
 * A page of a multi-page form. Behaves like a group without a data path.
 *
 * In the viewer a page adds no box of its own, so its rows sit where the rows of a
 * single-page form sit. The label names the page for assistive technology.
 *
 * With `showLabel` set (editor) the page renders framed and labeled, like a group.
 */
export function Page(props) {
  const { field, domId, showLabel } = props;
  const { label, type } = field;
  const { Empty } = useContext(FormRenderContext);

  if (showLabel) {
    return (
      <div
        className={classNames(formFieldClasses(type), 'fjs-form-field-grouplike')}
        role="group"
        aria-labelledby={domId}>
        <Label id={domId} label={label} />
        <ChildrenRenderer {...props} Empty={Empty} />
      </div>
    );
  }

  return (
    <div class="fjs-form-field-page fjs-vertical-layout" role="group" tabIndex={-1} aria-label={label}>
      <RowsRenderer {...props} />
    </div>
  );
}

Page.config = {
  type: 'page',
  keyed: false,
  name: 'Page',
  group: 'container',
  escapeGridRender: true,
  create: (options = {}) => ({
    components: [],
    ...options,
  }),
};
