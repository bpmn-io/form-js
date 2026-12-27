import { AutoWidthBehavior } from './AutoWidthBehavior';
import { FormActionsBehavior } from './FormActionsBehavior';
import { IdBehavior } from './IdBehavior';
import { KeyBehavior } from './KeyBehavior';
import { PagingBehavior } from './PagingBehavior';
import { PathBehavior } from './PathBehavior';
import { ValidateBehavior } from './ValidateBehavior';
import { OptionsSourceBehavior } from './OptionsSourceBehavior';
import { ColumnsSourceBehavior } from './ColumnsSourceBehavior';
import { TableDataSourceBehavior } from './TableDataSourceBehavior';

export const BehaviorModule = {
  __init__: [
    'autoWidthBehavior',
    'formActionsBehavior',
    'idBehavior',
    'keyBehavior',
    'pagingBehavior',
    'pathBehavior',
    'validateBehavior',
    'optionsSourceBehavior',
    'columnsSourceBehavior',
    'tableDataSourceBehavior',
  ],
  autoWidthBehavior: ['type', AutoWidthBehavior],
  formActionsBehavior: ['type', FormActionsBehavior],
  idBehavior: ['type', IdBehavior],
  keyBehavior: ['type', KeyBehavior],
  pagingBehavior: ['type', PagingBehavior],
  pathBehavior: ['type', PathBehavior],
  validateBehavior: ['type', ValidateBehavior],
  optionsSourceBehavior: ['type', OptionsSourceBehavior],
  columnsSourceBehavior: ['type', ColumnsSourceBehavior],
  tableDataSourceBehavior: ['type', TableDataSourceBehavior],
};
